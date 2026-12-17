"""Upload pipeline: validate with Pillow, keep alpha, write WebP at several widths."""

import base64
import re
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

from .config import get_settings

ALLOWED_FORMATS = {"PNG": "PNG", "WEBP": "WebP", "JPEG": "JPEG"}
Image.MAX_IMAGE_PIXELS = 60_000_000  # refuse decompression bombs
_NAME = re.compile(r"^/uploads/([0-9a-f]{32})-\d+\.webp$")


@dataclass
class StoredImage:
    url: str
    width: int
    height: int
    has_alpha: bool
    blur_data_url: str


def _fail(code: int, message: str) -> HTTPException:
    return HTTPException(code, message)


def _has_alpha(im: Image.Image) -> bool:
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        alpha = im.convert("RGBA").getchannel("A")
        return alpha.getextrema()[0] < 255
    return False


def _process(data: bytes) -> StoredImage:
    s = get_settings()
    try:
        probe = Image.open(BytesIO(data))
        fmt = probe.format
        probe.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError):
        raise _fail(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "This file is not a valid image.")
    if fmt not in ALLOWED_FORMATS:
        raise _fail(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            f"Only PNG, WebP and JPEG images are accepted (this file is {fmt or 'unknown'}).",
        )

    im = ImageOps.exif_transpose(Image.open(BytesIO(data)))
    alpha = _has_alpha(im)
    im = im.convert("RGBA" if alpha else "RGB")

    s.upload_dir.mkdir(parents=True, exist_ok=True)
    uid = uuid4().hex
    largest = max(s.image_widths)
    out_w, out_h = im.size
    for w in s.image_widths:
        target = min(w, im.width)  # never upscale; small images reuse their own size
        frame = im if target == im.width else im.resize((target, round(im.height * target / im.width)), Image.LANCZOS)
        frame.save(s.upload_dir / f"{uid}-{w}.webp", "WEBP", quality=84, method=5, exact=alpha)
        if w == largest:
            out_w, out_h = frame.size

    thumb = im.copy()
    thumb.thumbnail((16, 16))
    buf = BytesIO()
    thumb.save(buf, "WEBP", quality=40)
    blur = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()

    return StoredImage(f"/uploads/{uid}-{largest}.webp", out_w, out_h, alpha, blur)


async def store_upload(file: UploadFile) -> StoredImage:
    limit = get_settings().max_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise _fail(
            413, f"Image is larger than {get_settings().max_upload_mb} MB."
        )
    if not data:
        raise _fail(422, "The uploaded file is empty.")
    return await run_in_threadpool(_process, data)


async def store_bytes(data: bytes) -> StoredImage:
    return await run_in_threadpool(_process, data)


def delete_files(url: str | None) -> None:
    """Remove every size variant of an uploaded image. Ignores external URLs."""
    if not url:
        return
    m = _NAME.match(url)
    if not m:
        return
    s = get_settings()
    for w in s.image_widths:
        path: Path = s.upload_dir / f"{m.group(1)}-{w}.webp"
        path.unlink(missing_ok=True)

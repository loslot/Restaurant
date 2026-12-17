import logging
import mimetypes

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi.errors import RateLimitExceeded
from starlette.exceptions import HTTPException as StarletteHTTPException

from .config import get_settings
from .limiter import limiter
from .routers import admin_content, admin_dishes, admin_reservations, admin_settings, auth, public

mimetypes.add_type("image/webp", ".webp")  # not in older mime tables
log = logging.getLogger("api")
settings = get_settings()

app = FastAPI(title="MhobKhmer API", version="1.0.0")
app.state.limiter = limiter

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.frontend_origin.split(",")],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


# ---------------------------------------------------------------- error format
def error(status: int, code: str, message: str, details=None, headers=None) -> JSONResponse:
    body = {"error": {"code": code, "message": message}}
    if details is not None:
        body["error"]["details"] = details
    return JSONResponse(body, status_code=status, headers=headers)


CODES = {400: "bad_request", 401: "unauthorized", 403: "forbidden", 404: "not_found", 409: "conflict",
         413: "file_too_large", 415: "unsupported_media_type", 422: "validation_error", 429: "rate_limited"}


@app.exception_handler(StarletteHTTPException)
async def http_error(_: Request, exc: StarletteHTTPException):
    return error(exc.status_code, CODES.get(exc.status_code, "error"), str(exc.detail), headers=exc.headers)


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError):
    details = [
        {"field": ".".join(str(p) for p in e["loc"][1:]) or e["loc"][0], "message": e["msg"].removeprefix("Value error, ")}
        for e in exc.errors()
    ]
    return error(422, "validation_error", "Some fields are invalid.", details)


@app.exception_handler(RateLimitExceeded)
async def rate_limited(_: Request, exc: RateLimitExceeded):
    return error(429, "rate_limited", "Too many requests — please wait a minute and try again.")


@app.exception_handler(Exception)
async def unhandled(_: Request, exc: Exception):
    log.exception("Unhandled error", exc_info=exc)
    return error(500, "server_error", "Something went wrong on our side.")


# ------------------------------------------------------------------- uploads
class CachedStatic(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if response.status_code == 200:
            # File names are uuids, so the content behind a URL never changes.
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response


settings.upload_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", CachedStatic(directory=settings.upload_dir, check_dir=False), name="uploads")

for r in (public, auth, admin_dishes, admin_content, admin_settings, admin_reservations):
    app.include_router(r.router)


@app.get("/api/health", include_in_schema=False)
async def health():
    return {"ok": True}

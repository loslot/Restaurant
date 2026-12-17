from io import BytesIO

from PIL import Image

from .conftest import files_for, image_bytes


async def upload(client, auth, dish_id, name, data, kind="hero_plate"):
    return await client.post(f"/api/admin/dishes/{dish_id}/images", headers=auth, data={"kind": kind, "alt": "Plate"},
                             files={"file": (name, data, "application/octet-stream")})


async def test_png_with_alpha_becomes_three_webp_sizes(client, auth, dish):
    r = await upload(client, auth, dish["id"], "plate.png", image_bytes(size=(2000, 1000)))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["url"].endswith("-1600.webp") and (body["width"], body["height"]) == (1600, 800)
    assert body["has_alpha"] is True and body["blur_data_url"].startswith("data:image/webp;base64,")
    paths = files_for(body["url"])
    assert [p.name.split("-")[1] for p in paths] == ["1600.webp", "480.webp", "960.webp"]
    with Image.open(paths[1]) as im:
        assert im.format == "WEBP" and im.width == 480 and im.mode == "RGBA"


async def test_jpeg_and_webp_are_accepted_without_upscaling(client, auth, dish):
    jpg = await upload(client, auth, dish["id"], "a.jpg", image_bytes("JPEG", mode="RGB"))
    assert jpg.status_code == 201 and jpg.json()["has_alpha"] is False and jpg.json()["width"] == 64
    webp = await upload(client, auth, dish["id"], "a.webp", image_bytes("WEBP"))
    assert webp.status_code == 201


async def test_wrong_real_type_is_rejected_even_with_image_extension(client, auth, dish):
    gif = BytesIO()
    Image.new("RGB", (10, 10)).save(gif, "GIF")
    r = await upload(client, auth, dish["id"], "sneaky.png", gif.getvalue())
    assert r.status_code == 415
    assert "Only PNG, WebP and JPEG" in r.json()["error"]["message"]

    r = await upload(client, auth, dish["id"], "notes.png", b"definitely not an image")
    assert r.status_code == 415 and r.json()["error"]["code"] == "unsupported_media_type"


async def test_files_over_8mb_are_rejected(client, auth, dish):
    r = await upload(client, auth, dish["id"], "big.png", b"\x89PNG" + b"0" * (8 * 1024 * 1024))
    assert r.status_code == 413
    assert r.json()["error"]["message"] == "Image is larger than 8 MB."


async def test_invalid_kind_is_a_validation_error(client, auth, dish):
    r = await upload(client, auth, dish["id"], "p.png", image_bytes(), kind="poster")
    assert r.status_code == 422


async def test_update_replace_reorder_and_delete(client, auth, dish):
    first = (await upload(client, auth, dish["id"], "1.png", image_bytes())).json()
    second = (await upload(client, auth, dish["id"], "2.png", image_bytes())).json()
    assert second["sort_order"] == 1

    r = await client.patch(f"/api/admin/images/{first['id']}", headers=auth, json={"alt": "New alt"})
    assert r.json()["alt"] == "New alt"

    r = await client.patch("/api/admin/images/reorder", headers=auth, json={"ids": [second["id"], first["id"]]})
    assert r.status_code == 204

    r = await client.post(f"/api/admin/images/{first['id']}/replace", headers=auth,
                          files={"file": ("n.png", image_bytes(size=(100, 100)), "image/png")})
    assert r.status_code == 200 and r.json()["url"] != first["url"]
    assert files_for(first["url"]) == [] and len(files_for(r.json()["url"])) == 3

    assert (await client.delete(f"/api/admin/images/{second['id']}", headers=auth)).status_code == 204
    assert files_for(second["url"]) == []
    images = (await client.get(f"/api/admin/dishes/{dish['id']}", headers=auth)).json()["images"]
    assert [i["id"] for i in images] == [first["id"]]


async def test_uploads_are_served_with_long_cache(client, auth):
    body = (await client.post("/api/admin/uploads", headers=auth,
                              files={"file": ("i.png", image_bytes(), "image/png")})).json()
    r = await client.get(body["url"])
    assert r.status_code == 200 and r.headers["content-type"] == "image/webp"
    assert "max-age=31536000" in r.headers["cache-control"]

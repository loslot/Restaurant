from .conftest import DISH, files_for, image_bytes


async def test_create_and_list_public(client, auth, dish, clean_db):
    assert dish["slug"] == "pomodoro" and dish["price"] == 16.0
    assert ("dishes",) in clean_db  # the frontend was asked to revalidate
    r = await client.get("/api/dishes")
    assert r.status_code == 200 and [d["slug"] for d in r.json()] == ["pomodoro"]
    assert (await client.get("/api/dishes/pomodoro")).json()["name"] == "POMODORO"
    assert (await client.get("/api/dishes/missing")).status_code == 404


async def test_inactive_dishes_are_hidden_publicly(client, auth, dish):
    await client.patch(f"/api/admin/dishes/{dish['id']}", json={"is_active": False}, headers=auth)
    assert (await client.get("/api/dishes")).json() == []
    assert (await client.get("/api/dishes/pomodoro")).status_code == 404
    assert len((await client.get("/api/admin/dishes", headers=auth)).json()) == 1


async def test_validation_errors_are_detailed(client, auth):
    bad = {**DISH, "slug": "Bad Slug", "bg_color": "red", "price": -1}
    r = await client.post("/api/admin/dishes", json=bad, headers=auth)
    assert r.status_code == 422
    fields = {d["field"] for d in r.json()["error"]["details"]}
    assert {"slug", "bg_color", "price"} <= fields


async def test_duplicate_slug_conflicts(client, auth, dish):
    r = await client.post("/api/admin/dishes", json=DISH, headers=auth)
    assert r.status_code == 409


async def test_update_and_reorder(client, auth, dish):
    second = (await client.post("/api/admin/dishes", json={**DISH, "slug": "nero", "name": "NERO", "number": "02"},
                                 headers=auth)).json()
    r = await client.put(f"/api/admin/dishes/{dish['id']}", json={"price": 18.5, "tags": ["A", "B"]}, headers=auth)
    assert r.status_code == 200 and r.json()["price"] == 18.5 and r.json()["tags"] == ["A", "B"]

    r = await client.patch("/api/admin/dishes/reorder", json={"ids": [second["id"], dish["id"]]}, headers=auth)
    assert r.status_code == 204
    assert [d["slug"] for d in (await client.get("/api/dishes")).json()] == ["nero", "pomodoro"]
    r = await client.patch("/api/admin/dishes/reorder", json={"ids": [999]}, headers=auth)
    assert r.status_code == 404


async def test_delete_dish_removes_all_files(client, auth, dish):
    img = (await client.post(f"/api/admin/dishes/{dish['id']}/images", headers=auth,
                             data={"kind": "hero_plate"}, files={"file": ("p.png", image_bytes(), "image/png")})).json()
    icon = (await client.post("/api/admin/uploads", headers=auth,
                              files={"file": ("i.png", image_bytes(), "image/png")})).json()
    await client.post("/api/admin/ingredients", headers=auth,
                      json={"dish_id": dish["id"], "name": "Basil", "icon_url": icon["url"]})
    flo = (await client.post("/api/admin/uploads", headers=auth,
                             files={"file": ("f.png", image_bytes(), "image/png")})).json()
    await client.post("/api/admin/floating-items", headers=auth, json={"dish_id": dish["id"], "image_url": flo["url"]})
    assert all(len(files_for(u)) == 3 for u in (img["url"], icon["url"], flo["url"]))

    assert (await client.delete(f"/api/admin/dishes/{dish['id']}", headers=auth)).status_code == 204
    assert all(files_for(u) == [] for u in (img["url"], icon["url"], flo["url"]))
    assert (await client.get(f"/api/admin/dishes/{dish['id']}", headers=auth)).status_code == 404


async def test_ingredients_and_floating_crud(client, auth, dish):
    a = (await client.post("/api/admin/ingredients", headers=auth, json={"dish_id": dish["id"], "name": "A"})).json()
    b = (await client.post("/api/admin/ingredients", headers=auth, json={"dish_id": dish["id"], "name": "B"})).json()
    assert (await client.patch("/api/admin/ingredients/reorder", headers=auth, json={"ids": [b["id"], a["id"]]})).status_code == 204
    names = [i["name"] for i in (await client.get(f"/api/admin/ingredients?dish_id={dish['id']}", headers=auth)).json()]
    assert names == ["B", "A"]
    r = await client.patch(f"/api/admin/ingredients/{a['id']}", headers=auth, json={"name": "Basil"})
    assert r.json()["name"] == "Basil"
    assert (await client.delete(f"/api/admin/ingredients/{b['id']}", headers=auth)).status_code == 204

    f = (await client.post("/api/admin/floating-items", headers=auth, json={"dish_id": None, "x_pct": 10})).json()
    assert f["dish_id"] is None
    r = await client.patch(f"/api/admin/floating-items/{f['id']}", headers=auth, json={"depth": 2})
    assert r.status_code == 422
    r = await client.patch(f"/api/admin/floating-items/{f['id']}", headers=auth, json={"depth": 0.9, "blur_px": 4})
    assert r.json()["depth"] == 0.9
    site = (await client.get("/api/site")).json()
    assert [g["id"] for g in site["global_floating_items"]] == [f["id"]]


async def test_settings_roundtrip(client, auth):
    current = (await client.get("/api/admin/settings", headers=auth)).json()
    current.pop("updated_at")
    current["stats"] = [{"value": "7am", "label": "First sheet"}]
    current["sections"] = {"intro": {"line_1": "SIX PLATES."}}
    r = await client.put("/api/admin/settings", headers=auth, json=current)
    assert r.status_code == 200, r.text
    public = (await client.get("/api/site")).json()
    assert public["stats"][0]["value"] == "7am" and public["sections"]["intro"]["line_1"] == "SIX PLATES."

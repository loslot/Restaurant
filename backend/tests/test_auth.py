async def test_login_sets_refresh_cookie_and_returns_access_token(client):
    r = await client.post("/api/auth/login", json={"email": "CHEF@test.dev", "password": "s3cret-pass"})
    assert r.status_code == 200
    body = r.json()
    assert body["token_type"] == "bearer" and body["expires_in"] == 15 * 60
    cookie = r.headers["set-cookie"]
    assert "mk_refresh=" in cookie and "HttpOnly" in cookie and "SameSite=lax" in cookie


async def test_wrong_password_uses_error_shape(client):
    r = await client.post("/api/auth/login", json={"email": "chef@test.dev", "password": "nope"})
    assert r.status_code == 401
    assert r.json() == {"error": {"code": "unauthorized", "message": "Incorrect email or password."}}


async def test_me_requires_token_and_hides_hash(client, auth):
    assert (await client.get("/api/auth/me")).status_code == 401
    r = await client.get("/api/auth/me", headers=auth)
    assert r.status_code == 200
    assert r.json()["email"] == "chef@test.dev"
    assert "password_hash" not in r.json()


async def test_refresh_rotates_with_cookie_and_logout_clears_it(client):
    await client.post("/api/auth/login", json={"email": "chef@test.dev", "password": "s3cret-pass"})
    r = await client.post("/api/auth/refresh")
    assert r.status_code == 200 and r.json()["access_token"]
    r = await client.post("/api/auth/logout")
    assert r.status_code == 204
    client.cookies.clear()
    assert (await client.post("/api/auth/refresh")).status_code == 401


async def test_refresh_token_cannot_be_used_as_access_token(client):
    from app.security import create_token

    refresh = create_token(1, "refresh")
    r = await client.get("/api/admin/dishes", headers={"Authorization": f"Bearer {refresh}"})
    assert r.status_code == 401


async def test_admin_routes_are_protected(client):
    for method, url in [("get", "/api/admin/dishes"), ("get", "/api/admin/settings"),
                        ("get", "/api/admin/reservations"), ("post", "/api/admin/uploads")]:
        assert (await getattr(client, method)(url)).status_code == 401, url

from datetime import date, timedelta

TOMORROW = (date.today() + timedelta(days=1)).isoformat()
GOOD = {"name": "Sophea Lim", "phone": "+855 12 345 678", "email": "sophea@example.com",
        "date": TOMORROW, "time": "19:30", "guests": 4, "note": "Window, please"}


async def test_create_reservation(client):
    r = await client.post("/api/reservations", json=GOOD)
    assert r.status_code == 201, r.text
    assert r.json()["status"] == "pending" and r.json()["time"] == "19:30:00"


async def test_reservation_validation(client):
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    cases = {
        "date": {**GOOD, "date": yesterday},
        "time": {**GOOD, "time": "23:00"},
        "guests": {**GOOD, "guests": 13},
        "email": {**GOOD, "email": "nope"},
        "phone": {**GOOD, "phone": "12"},
    }
    for field, payload in cases.items():
        r = await client.post("/api/reservations", json=payload)
        assert r.status_code == 422, field
        assert field in {d["field"] for d in r.json()["error"]["details"]}, field
    r = await client.post("/api/reservations", json={**GOOD, "time": "11:45"})
    assert r.status_code == 422


async def test_rate_limited_to_5_per_minute_per_ip(client):
    headers = {"X-Forwarded-For": "203.0.113.9"}
    codes = [(await client.post("/api/reservations", json=GOOD, headers=headers)).status_code for _ in range(6)]
    assert codes == [201] * 5 + [429]
    other = await client.post("/api/reservations", json=GOOD, headers={"X-Forwarded-For": "203.0.113.10"})
    assert other.status_code == 201


async def test_admin_filters_status_csv_and_dashboard(client, auth):
    later = (date.today() + timedelta(days=10)).isoformat()
    a = (await client.post("/api/reservations", json=GOOD, headers={"X-Forwarded-For": "1.1.1.1"})).json()
    await client.post("/api/reservations", json={**GOOD, "date": later, "name": "=HYPERLINK()"},
                      headers={"X-Forwarded-For": "1.1.1.2"})

    r = await client.get("/api/admin/reservations", headers=auth, params={"date_to": TOMORROW})
    assert r.json()["total"] == 1 and r.json()["items"][0]["id"] == a["id"]

    r = await client.patch(f"/api/admin/reservations/{a['id']}", headers=auth, json={"status": "confirmed"})
    assert r.json()["status"] == "confirmed"
    r = await client.get("/api/admin/reservations", headers=auth, params={"status": "pending"})
    assert r.json()["total"] == 1

    csv = await client.get("/api/admin/reservations/export.csv", headers=auth)
    assert csv.headers["content-type"].startswith("text/csv")
    lines = csv.text.strip().splitlines()
    assert lines[0].startswith("id,date,time") and len(lines) == 3
    assert "'=HYPERLINK()" in csv.text  # formula injection neutralised

    dash = (await client.get("/api/admin/dashboard", headers=auth)).json()
    assert dash["pending_reservations"] == 1 and len(dash["latest"]) == 2

    assert (await client.delete(f"/api/admin/reservations/{a['id']}", headers=auth)).status_code == 204
    assert (await client.get("/api/admin/reservations", headers=auth)).json()["total"] == 1

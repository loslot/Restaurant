import os
import tempfile
from io import BytesIO
from pathlib import Path

# Point the app at the test database and a temp upload dir *before* importing it.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+asyncpg://mhobkhmer:mhobkhmer@localhost:5432/mhobkhmer_test"
)
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp(prefix="mk-uploads-")
os.environ["ADMIN_EMAIL"] = "chef@test.dev"
os.environ["ADMIN_PASSWORD"] = "s3cret-pass"
os.environ["JWT_SECRET"] = "test-secret"

import pytest  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from PIL import Image  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app import revalidate as revalidate_module  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.limiter import limiter  # noqa: E402
from app.main import app  # noqa: E402
from app.models import AdminUser, SiteSettings  # noqa: E402
from app.security import hash_password  # noqa: E402

UPLOAD_DIR = Path(os.environ["UPLOAD_DIR"])


@pytest.fixture(scope="session", autouse=True)
async def schema():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


@pytest.fixture(autouse=True)
async def clean_db(monkeypatch):
    async with engine.begin() as conn:
        tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
        await conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    async with SessionLocal() as s:
        s.add(AdminUser(email="chef@test.dev", password_hash=hash_password("s3cret-pass")))
        s.add(SiteSettings(id=1, restaurant_name="Test", sections={"intro": {"line_1": "SIX"}}))
        await s.commit()
    limiter.reset()
    calls: list[tuple[str, ...]] = []

    async def fake_revalidate(*tags):
        calls.append(tags)

    for mod in ("admin_dishes", "admin_content", "admin_settings"):
        monkeypatch.setattr(f"app.routers.{mod}.revalidate", fake_revalidate)
    monkeypatch.setattr(revalidate_module, "revalidate", fake_revalidate)
    yield calls


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


@pytest.fixture
async def auth(client) -> dict[str, str]:
    r = await client.post("/api/auth/login", json={"email": "chef@test.dev", "password": "s3cret-pass"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


DISH = {
    "slug": "pomodoro",
    "number": "01",
    "name": "POMODORO",
    "subtitle": "Spaghetti al Pomodoro",
    "headline": "Sunday sauce, every day.",
    "tags": ["BRONZE-CUT"],
    "price": 16,
    "bg_color": "#D9431E",
    "deep_color": "#9E2A10",
    "accent_color": "#F2A65A",
}


@pytest.fixture
async def dish(client, auth) -> dict:
    r = await client.post("/api/admin/dishes", json=DISH, headers=auth)
    assert r.status_code == 201, r.text
    return r.json()


def image_bytes(fmt: str = "PNG", size=(64, 48), mode="RGBA", color=(200, 40, 20, 128)) -> bytes:
    buf = BytesIO()
    Image.new(mode, size, color if mode == "RGBA" else color[:3]).save(buf, fmt)
    return buf.getvalue()


def files_for(url: str) -> list[Path]:
    uid = url.rsplit("/", 1)[1].split("-")[0]
    return sorted(UPLOAD_DIR.glob(f"{uid}-*.webp"))

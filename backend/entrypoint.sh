#!/bin/sh
set -e
# Wait for Postgres, apply migrations, seed (idempotent), then start the server.
python - <<'PY'
import asyncio, sys
import asyncpg
from app.config import get_settings
url = get_settings().database_url.replace("postgresql+asyncpg", "postgresql")
async def wait():
    for _ in range(60):
        try:
            await (await asyncpg.connect(url)).close(); return
        except Exception:
            await asyncio.sleep(1)
    sys.exit("database not reachable")
asyncio.run(wait())
PY
if [ "${SKIP_MIGRATIONS:-false}" != "true" ]; then
  alembic upgrade head
  python -m app.seed
fi
exec "$@"

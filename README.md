# MhobKhmer — pasta restaurant website + admin

A full-stack monorepo:

| Folder      | What                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------- |
| `frontend/` | Next.js 16 (App Router, TypeScript, Tailwind v4, GSAP, Lenis). Public site at `/`, admin at `/admin`. |
| `backend/`  | FastAPI + async SQLAlchemy 2 + Alembic + PostgreSQL. Image pipeline (Pillow → WebP), JWT auth. |
| `docker/`   | Postgres init script (creates the test database).                                             |

Every word, price, colour, image and opening hour on the public site comes from the database and can be changed in the admin panel. Changes appear on the site within a few seconds (the API calls a revalidation webhook on the frontend).

---

## Quick start (Docker)

```bash
cp .env.example .env
# Edit .env: set JWT_SECRET, REVALIDATE_SECRET (openssl rand -hex 32) and ADMIN_PASSWORD
docker compose up --build
```

- Website: http://localhost:3000
- Admin: http://localhost:3000/admin (log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`)
- API docs: http://localhost:8000/docs

On start, the backend waits for Postgres, runs `alembic upgrade head`, then runs the seed. The seed is idempotent: it creates the site settings, the six dishes and the first admin only if they don't exist yet.

If ports 3000 or 8000 are taken on your machine, change `FRONTEND_PORT` / `API_PORT` in `.env` (and `FRONTEND_ORIGIN` to match).

## Environment variables

| Variable                                          | Used by          | Notes                                                                                              |
| ------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | db, backend  | Database credentials.                                                                              |
| `JWT_SECRET`                                      | backend          | Signs access (15 min) and refresh (7 days) tokens. Long random string.                             |
| `REVALIDATE_SECRET`                               | backend, frontend | Shared secret for `POST /api/revalidate` on the frontend. Must match on both.                     |
| `COOKIE_SECURE`                                   | backend          | `true` in production (HTTPS). Marks the refresh cookie `Secure`.                                   |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD`                  | backend seed     | First admin, created if it doesn't exist. Changing it later does **not** change an existing admin. |
| `FRONTEND_ORIGIN`                                 | backend          | Public URL of the site, for CORS.                                                                  |
| `FRONTEND_PORT` / `API_PORT`                      | compose          | Host ports.                                                                                        |

Inside compose these are set for you: `DATABASE_URL`, `FRONTEND_INTERNAL_URL=http://frontend:3000` (where the API sends revalidation calls), `API_INTERNAL_URL=http://backend:8000` (where Next proxies `/api/*` and `/uploads/*`), `UPLOAD_DIR=/uploads` (a named volume).

The browser only ever talks to the frontend origin. Next proxies `/api/*` and `/uploads/*` to the API, so the refresh cookie is first-party and no API URL is baked into the client bundle.

## Local development (without Docker for the apps)

```bash
# Database only
docker compose up -d db

# Backend
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
export DATABASE_URL=postgresql+asyncpg://mhobkhmer:mhobkhmer@localhost:5432/mhobkhmer   # expose 5432 or use the container IP
export JWT_SECRET=dev REVALIDATE_SECRET=dev UPLOAD_DIR=./uploads FRONTEND_INTERNAL_URL=http://localhost:3000
alembic upgrade head && python -m app.seed
uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend
printf 'API_INTERNAL_URL=http://localhost:8000\nREVALIDATE_SECRET=dev\n' > .env.local
npm install && npm run dev
```

`npm run dev` always fetches fresh data from the API. Production builds cache API responses until the API's revalidation webhook (`FRONTEND_INTERNAL_URL`) invalidates them, so a production build that isn't the webhook's target will show stale content.

## Seeding

```bash
docker compose exec backend python -m app.seed          # safe to re-run; only adds what's missing
docker compose exec backend python -m app.seed --reset  # wipes dishes + settings (and their image files), then re-seeds
```

`--reset` keeps reservations and admin accounts.

The seed images in `backend/seed_assets/` are flat illustrated placeholders. They go through the real upload pipeline, so they behave exactly like images uploaded in the admin. To regenerate them (after editing `frontend/scripts/generate-placeholders.mjs`), render the SVGs and convert them to PNG with `rsvg-convert`:

```bash
cd frontend && node scripts/generate-placeholders.mjs     # writes public/images/{plates,ingredients}/*.svg
for f in public/images/plates/*.svg;      do rsvg-convert -w 1600 "$f" -o ../backend/seed_assets/plate-$(basename "$f" .svg).png; done
for f in public/images/ingredients/*.svg; do rsvg-convert -w 600  "$f" -o ../backend/seed_assets/ing-$(basename "$f" .svg).png; done
rm -r public/images/plates public/images/ingredients      # only decor/ is served by the site
```

## Adding an admin

```bash
docker compose exec backend python -m app.admin_cli chef@example.com          # prompts for a password (min 10 chars)
docker compose exec backend python -m app.admin_cli chef@example.com          # same command again = reset password
docker compose exec backend python -m app.admin_cli chef@example.com --deactivate
```

## Image guidelines

The site looks best when plates and ingredients are **cut-outs** that float over the coloured backgrounds:

- **Format**: PNG or WebP with a **transparent background** (JPEG is accepted but shows as a rectangle; the admin warns you when an image has no transparency). Max 8 MB.
- **Angle**: plates as a **top view** (straight down) for the board and panels; a 3/4 view also works for the hero plate. Keep the plate centred with a little padding.
- **Light**: keep the **light direction consistent** across all dishes (e.g. soft light from the top-left) so the plates look like they belong to one table.
- **Size**: at least 1600 px wide. The server makes 480 / 960 / 1600 px WebP versions automatically and never upscales.
- **Alt text**: describe the food ("Spaghetti al pomodoro with basil and parmesan"), not the photo.

Image kinds per dish: `hero_plate` (centre of the hero board), `top_view` (small plates, marquee, La Tavola), `panel_plate` (the dish's scrolling panel), `floating` (extra cut-outs). If an image is missing, the site shows a placeholder of the same size, so the layout never jumps.

Uploaded files are served from `/uploads/` with `Cache-Control: public, max-age=31536000, immutable`. Every upload gets a new file name, and files are deleted when their image, ingredient icon or dish is deleted.

## Tests

```bash
# Backend (pytest, uses the mhobkhmer_test database)
docker compose run --rm -e SKIP_MIGRATIONS=true backend pytest -q

# Frontend: type check + build
cd frontend && npm run lint && npm run build

# End-to-end smoke tests (Playwright), against a running stack
cd frontend
npx playwright install chromium        # once (or set CHROME_PATH to a local Chrome)
ADMIN_EMAIL=... ADMIN_PASSWORD=... BASE_URL=http://localhost:3000 npm run test:e2e
```

The e2e suite checks that the home page loads with API data and no console errors, the dish switcher (tabs, arrows, keyboard), reservation validation and submission, admin login (wrong password first) and create/delete of a dish, confirming and deleting a reservation, and that there is no horizontal overflow at 390 px. It creates and then deletes its own test data.

## API overview

Public: `GET /api/site`, `GET /api/dishes`, `GET /api/dishes/{slug}`, `POST /api/reservations` (5/min per IP).

Auth: `POST /api/auth/login` (10/min per IP), `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`.

Admin (Bearer token): dishes CRUD + `PATCH /api/admin/dishes/reorder`, `POST /api/admin/dishes/{id}/images`, images (`PATCH`, `DELETE`, `POST …/replace`, `PATCH /api/admin/images/reorder`), ingredients and floating items CRUD, `POST /api/admin/uploads`, `GET/PUT /api/admin/settings`, reservations list/filter/`PATCH`/`DELETE` + `GET /api/admin/reservations/export.csv`, `GET /api/admin/dashboard`.

All errors look like `{"error": {"code": "...", "message": "...", "details": [{"field": "...", "message": "..."}]}}`. Full schema at `/docs`.

## Production notes

- Put the site behind HTTPS and set `COOKIE_SECURE=true`.
- If there's a reverse proxy in front of Next, make sure it sets `X-Forwarded-For`. Reservation and login requests forward it to the API for per-IP rate limits.
- Back up the `pgdata` and `uploads` volumes.


# Restaurant

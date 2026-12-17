"""Seed the database: site settings, 6 dishes (with images run through the upload pipeline) and one admin.

    python -m app.seed            # idempotent: only fills an empty database
    python -m app.seed --reset    # wipes dishes/settings first (keeps reservations and admins)
"""

import asyncio
import sys
from pathlib import Path

from sqlalchemy import delete, func, select

from .config import get_settings
from .db import SessionLocal
from .images import delete_files, store_bytes
from .models import AdminUser, Dish, DishImage, FloatingItem, ImageKind, Ingredient, SiteSettings
from .security import hash_password

ASSETS = Path(__file__).resolve().parent.parent / "seed_assets"

# Floating slots on the hero: (x%, y%, depth, blur px, size vw, rotation)
SLOTS = [
    (13, 31, 0.5, 0, 7, -14),
    (79, 25, 0.35, 0, 5, 22),
    (33, 46, 0.65, 0, 6, 8),
    (67, 50, 0.55, 0, 5.4, -20),
    (56, 17, 0.15, 2, 2.8, 30),
    (-2, 20, 1.0, 9, 11, -30),
    (88, 10, 0.95, 11, 12, 18),
]

DISHES = [
    dict(
        slug="pomodoro", number="01", name="POMODORO", subtitle="Spaghetti al Pomodoro", origin_label="San Marzano",
        world_label="IL MONDO · SIGNATURE WORLD", headline="Sunday sauce, every day.",
        short_description="Bronze-cut spaghetti, six-hour San Marzano sauce, torn basil.",
        long_description="Bronze-cut spaghetti pulled through San Marzano tomatoes we cook down for six hours with sweet "
        "garlic, then finish with torn Genovese basil, peppery olive oil and a soft snow of 24-month Parmigiano.",
        tags=["BRONZE-CUT", "6-HOUR SAUCE", "VEGETARIAN"], price=16, bg_color="#D9431E", deep_color="#9E2A10",
        accent_color="#F2A65A",
        ingredients=[("San Marzano tomato", "tomato"), ("Genovese basil", "basil"),
                     ("Parmigiano 24 mesi", "parmigiano"), ("Sweet garlic", "garlic")],
        floating=["tomato", "basil", "tomato-half", "garlic", "parmigiano", "basil", "tomato"],
    ),
    dict(
        slug="basilico", number="02", name="BASILICO", subtitle="Trofie al Pesto", origin_label="Liguria",
        world_label="IL GIARDINO · GARDEN WORLD", headline="Green, loud and handmade.",
        short_description="Hand-rolled trofie, mortar-pounded Ligurian pesto, pine nuts.",
        long_description="Hand-rolled trofie coated in pesto we pound to order in a marble mortar: young Genovese basil, "
        "toasted Pisan pine nuts, a whisper of garlic, aged Parmigiano and the greenest Ligurian oil we can find.",
        tags=["HAND-ROLLED", "MORTAR PESTO", "VEGETARIAN"], price=17, bg_color="#2F5D3A", deep_color="#1C3B24",
        accent_color="#9CC46B",
        ingredients=[("Genovese basil", "basil"), ("Pisan pine nuts", "pinenuts"), ("Sweet garlic", "garlic"),
                     ("Parmigiano 24 mesi", "parmigiano")],
        floating=["basil", "pinenuts", "basil", "garlic", "parmigiano", "basil", "pinenuts"],
    ),
    dict(
        slug="limone", number="03", name="LIMONE", subtitle="Tagliolini al Limone", origin_label="Amalfi",
        world_label="LA COSTA · COAST WORLD", headline="Bright as an Amalfi noon.",
        short_description="Egg tagliolini, Amalfi lemon, cultured butter, cracked pepper.",
        long_description="Silky egg tagliolini swirled through cultured butter, the zest and juice of sun-heavy Amalfi "
        "lemons and a veil of Parmigiano, finished with cracked Tellicherry pepper. It tastes like a long lunch by the sea.",
        tags=["EGG PASTA", "AMALFI LEMON", "VEGETARIAN"], price=18, bg_color="#E9C23B", deep_color="#B38D14",
        accent_color="#FFF1A8", title_color="#FFF4E2",
        ingredients=[("Amalfi lemon", "lemon"), ("Lemon zest & juice", "lemon-half"),
                     ("Tellicherry pepper", "peppercorns"), ("Parmigiano 24 mesi", "parmigiano")],
        floating=["lemon", "lemon-half", "basil", "peppercorns", "parmigiano", "lemon-half", "lemon"],
    ),
    dict(
        slug="tartufo", number="04", name="TARTUFO", subtitle="Tagliatelle al Tartufo", origin_label="Norcia",
        world_label="IL BOSCO · FOREST WORLD", headline="Earth, butter and a little luck.",
        short_description="Hand-cut tagliatelle, wild porcini, black Norcia truffle shaved tableside.",
        long_description="Hand-cut tagliatelle tossed in brown butter with wild porcini, then buried under black Norcia "
        "truffle shaved at your table until you say stop. Earthy, nutty, glossy — the forest floor after autumn rain.",
        tags=["HAND-CUT", "NORCIA TRUFFLE", "TABLESIDE"], price=29, bg_color="#5A4030", deep_color="#36261C",
        accent_color="#D8B98A",
        ingredients=[("Black Norcia truffle", "truffle"), ("Wild porcini", "mushroom"),
                     ("Truffle carpaccio", "truffle-slice"), ("Parmigiano 36 mesi", "parmigiano")],
        floating=["truffle", "mushroom", "walnut", "parmigiano", "truffle-slice", "mushroom", "truffle"],
    ),
    dict(
        slug="nero", number="05", name="NERO", subtitle="Spaghetti al Nero di Seppia", origin_label="Venezia",
        world_label="IL MARE · SEA WORLD", headline="Darkness never tasted brighter.",
        short_description="Squid-ink spaghetti, seared calamari, Calabrian chili, lemon.",
        long_description="Squid-ink spaghetti, glossy as a midnight lagoon, with just-seared calamari, Calabrian chili and "
        "garlic, lifted by lemon and a fistful of flat-leaf parsley. Briny, bright and a little bit dangerous.",
        tags=["SQUID INK", "CALAMARI", "PESCATARIAN"], price=26, bg_color="#1B2540", deep_color="#0E1424",
        accent_color="#7FA3D9",
        ingredients=[("Calabrian chili", "chili"), ("Sweet garlic", "garlic"), ("Flat-leaf parsley", "parsley"),
                     ("Amalfi lemon", "lemon-half")],
        floating=["chili", "parsley", "lemon-half", "garlic", "chili", "parsley", "lemon-half"],
    ),
    dict(
        slug="carbonara", number="06", name="CARBONARA", subtitle="Rigatoni alla Carbonara", origin_label="Roma",
        world_label="LA CITTÀ · ROMAN WORLD", headline="Rome, the way nonna argued it.",
        short_description="Rigatoni, crisp guanciale, free-range yolks, Pecorino Romano, pepper.",
        long_description="Rigatoni with crackling guanciale, free-range yolks and Pecorino Romano whipped into a glossy "
        "sauce by the heat of the pasta alone, then showered with black pepper. No cream, no arguments, no leftovers.",
        tags=["RIGATONI", "NO CREAM", "GUANCIALE"], price=19, bg_color="#E8A93A", deep_color="#A9701A",
        accent_color="#FFE1A3",
        ingredients=[("Free-range yolk", "egg"), ("Guanciale", "guanciale"), ("Pecorino Romano", "pecorino"),
                     ("Tellicherry pepper", "peppercorns")],
        floating=["egg", "guanciale", "peppercorns", "pecorino", "guanciale", "egg", "peppercorns"],
    ),
]

SECTIONS = {
    "hero": {
        "book_label": "BOOK A TABLE",
        "see_label": "SEE THE PLATE",
        "hint": "DRAG TO TURN THE BOARD",
    },
    "intro": {
        "label": "02 —— IL MENU",
        "line_1": "SIX PLATES.",
        "line_2": "SIX WORLDS.",
        "body": "Every sheet is rolled the morning it is eaten. Turn the board above or scroll the plates below; each "
        "one keeps its own colour, its own story and its own little storm of ingredients.",
    },
    "panels": {"reserve_label": "RESERVE THIS PLATE", "turn_label": "TURN TO IT"},
    "tavola": {
        "label": "—— LA TAVOLA · THE EXPERIENCE",
        "headline": "ORDER FOR THE TABLE.",
        "subtitle": "Everything turns.",
        "body": "Choose four plates or all six. They arrive together on our olive-wood board and the board goes round "
        "until the last strand is gone.",
        "sun_word": "LA TAVOLA",
    },
    "visit": {
        "label": "—— VISIT · FIND US",
        "headline": "Good pasta,",
        "headline_italic": "long tables.",
        "body": "Walk in for the bar, book for the long table. We keep a few seats for whoever is hungry.",
        "tomato_image": "",
        "float_image_1": "",
        "float_image_2": "",
        "float_image_3": "",
        "float_image_4": "",
    },
    "reservation": {
        "label": "—— PRENOTA · RESERVE",
        "headline": "PULL UP A CHAIR.",
        "body": "Tell us when you are coming and how hungry you are. We confirm every table by phone within the hour.",
        "success_title": "Grazie! The table is yours.",
        "success_body": "We have your request and will call to confirm shortly.",
    },
}

SITE = dict(
    restaurant_name="MhobKhmer",
    tagline="Pasta fatta a mano — six plates, six worlds.",
    address="12 Street 240, Daun Penh, Phnom Penh",
    phone="+855 12 345 678",
    email="tavola@mhobkhmer.com",
    opening_hours=[
        {"days": "Tue – Fri", "hours": "11:30 – 15:00 · 18:00 – 22:30"},
        {"days": "Sat – Sun", "hours": "11:30 – 22:30"},
        {"days": "Mon", "hours": "Closed — the sauce rests"},
    ],
    stats=[
        {"value": "7am", "label": "The first sheet is rolled"},
        {"value": "42kg", "label": "Of pasta made by hand each day"},
        {"value": "6", "label": "Worlds on one turning board"},
        {"value": "0", "label": "Jars, tins or shortcuts"},
    ],
    social_links=[
        {"label": "Instagram", "url": "https://instagram.com/"},
        {"label": "Facebook", "url": "https://facebook.com/"},
        {"label": "TikTok", "url": "https://tiktok.com/"},
    ],
    currency_symbol="€",
)


async def _upload(name: str):
    return await store_bytes((ASSETS / f"{name}.png").read_bytes())


async def seed_admin(session) -> None:
    s = get_settings()
    exists = (
        await session.execute(select(AdminUser).where(func.lower(AdminUser.email) == s.admin_email.lower()))
    ).scalar_one_or_none()
    if exists:
        print(f"admin {s.admin_email} already exists")
        return
    session.add(AdminUser(email=s.admin_email.lower(), password_hash=hash_password(s.admin_password)))
    await session.commit()
    print(f"created admin {s.admin_email}")


async def seed_content(session, reset: bool) -> None:
    if reset:
        old = (await session.execute(select(DishImage.url))).scalars().all()
        old += (await session.execute(select(Ingredient.icon_url))).scalars().all()
        old += (await session.execute(select(FloatingItem.image_url))).scalars().all()
        site = await session.get(SiteSettings, 1)
        if site:
            old.append(site.logo_url)
            old += [v for v in (site.sections or {}).get("visit", {}).values() if str(v).startswith("/uploads/")]
        await session.execute(delete(FloatingItem))
        await session.execute(delete(Dish))
        await session.execute(delete(SiteSettings))
        await session.commit()
        for url in old:
            delete_files(url)

    if (await session.execute(select(func.count()).select_from(Dish))).scalar_one():
        print("dishes already seeded — use --reset to start over")
        return

    sections = {k: dict(v) for k, v in SECTIONS.items()}
    visit = sections["visit"]
    visit["tomato_image"] = (await _upload("ing-tomato-cluster")).url
    for i, name in enumerate(["chili", "basil", "parmigiano", "lemon-half"], start=1):
        visit[f"float_image_{i}"] = (await _upload(f"ing-{name}")).url
    session.add(SiteSettings(id=1, sections=sections, **SITE))

    for order, spec in enumerate(DISHES):
        spec = dict(spec)
        ingredients = spec.pop("ingredients")
        floating = spec.pop("floating")
        dish = Dish(sort_order=order, **spec)
        session.add(dish)
        await session.flush()

        for kind in (ImageKind.hero_plate, ImageKind.top_view, ImageKind.panel_plate):
            img = await _upload(f"plate-{dish.slug}")
            session.add(DishImage(
                dish_id=dish.id, kind=kind, url=img.url, width=img.width, height=img.height,
                alt=f"{dish.subtitle}, seen from above on a blue-rimmed ceramic plate",
                has_alpha=img.has_alpha, blur_data_url=img.blur_data_url,
            ))
        for i, (label, asset) in enumerate(ingredients):
            icon = await _upload(f"ing-{asset}")
            session.add(Ingredient(dish_id=dish.id, name=label, icon_url=icon.url, sort_order=i))
        for asset, (x, y, depth, blur, size, rot) in zip(floating, SLOTS):
            img = await _upload(f"ing-{asset}")
            session.add(FloatingItem(dish_id=dish.id, image_url=img.url, x_pct=x, y_pct=y, depth=depth,
                                     blur_px=blur, size_vw=size, rotation=rot))
        await session.commit()
        print(f"seeded {dish.number} {dish.name}")


async def main(reset: bool) -> None:
    async with SessionLocal() as session:
        await seed_content(session, reset)
        await seed_admin(session)


if __name__ == "__main__":
    asyncio.run(main("--reset" in sys.argv))

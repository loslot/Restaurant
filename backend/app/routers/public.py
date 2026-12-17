from fastapi import APIRouter, HTTPException, Request, Response
from sqlalchemy import select

from ..crud import DISH_LOAD, get_site
from ..deps import Session
from ..limiter import limiter
from ..config import get_settings
from ..models import Dish, FloatingItem, Reservation
from ..schemas import DishOut, FloatingOut, ReservationIn, ReservationOut, SiteSettingsOut

router = APIRouter(prefix="/api", tags=["public"])
CACHE = "public, max-age=30, stale-while-revalidate=300"


class SitePublic(SiteSettingsOut):
    global_floating_items: list[FloatingOut]


@router.get("/site", response_model=SitePublic)
async def site(session: Session, response: Response):
    s = await get_site(session)
    floating = (await session.execute(select(FloatingItem).where(FloatingItem.dish_id.is_(None)))).scalars().all()
    response.headers["Cache-Control"] = CACHE
    return SitePublic(
        **SiteSettingsOut.model_validate(s).model_dump(),
        global_floating_items=[FloatingOut.model_validate(f) for f in floating],
    )


@router.get("/dishes", response_model=list[DishOut])
async def dishes(session: Session, response: Response):
    rows = await session.execute(
        select(Dish).where(Dish.is_active.is_(True)).order_by(Dish.sort_order, Dish.id).options(*DISH_LOAD)
    )
    response.headers["Cache-Control"] = CACHE
    return rows.scalars().all()


@router.get("/dishes/{slug}", response_model=DishOut)
async def dish(slug: str, session: Session, response: Response):
    row = await session.execute(
        select(Dish).where(Dish.slug == slug, Dish.is_active.is_(True)).options(*DISH_LOAD)
    )
    found = row.scalar_one_or_none()
    if found is None:
        raise HTTPException(404, "Dish not found.")
    response.headers["Cache-Control"] = CACHE
    return found


@router.post("/reservations", response_model=ReservationOut, status_code=201)
@limiter.limit(lambda: get_settings().rate_limit_reservations)
async def create_reservation(request: Request, body: ReservationIn, session: Session):
    reservation = Reservation(**body.model_dump())
    session.add(reservation)
    await session.commit()
    await session.refresh(reservation)
    return reservation

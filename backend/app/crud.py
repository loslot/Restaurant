from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from .models import Dish, SiteSettings

DISH_LOAD = (selectinload(Dish.images), selectinload(Dish.ingredients), selectinload(Dish.floating_items))


async def load_dish(session: AsyncSession, dish_id: int) -> Dish:
    dish = (
        await session.execute(
            select(Dish).where(Dish.id == dish_id).options(*DISH_LOAD).execution_options(populate_existing=True)
        )
    ).scalar_one_or_none()
    if dish is None:
        raise HTTPException(404, "Dish not found.")
    return dish


async def get_site(session: AsyncSession) -> SiteSettings:
    site = await session.get(SiteSettings, 1)
    if site is None:
        raise HTTPException(404, "Site settings have not been created yet — run the seed.")
    return site


def apply(obj, data: dict) -> None:
    for key, value in data.items():
        setattr(obj, key, value)

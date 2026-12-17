"""Images, generic uploads, ingredients and floating items."""

from fastapi import APIRouter, BackgroundTasks, File, HTTPException, UploadFile
from sqlalchemy import select

from ..crud import apply
from ..deps import Admin, Session
from ..images import delete_files, store_upload
from ..models import Dish, DishImage, FloatingItem, Ingredient
from ..revalidate import revalidate
from ..schemas import (
    FloatingIn,
    FloatingOut,
    FloatingUpdate,
    ImageOut,
    ImageUpdate,
    IngredientIn,
    IngredientOut,
    IngredientUpdate,
    ReorderIn,
    UploadOut,
)

router = APIRouter(prefix="/api/admin", tags=["admin: content"])


async def _get(session: Session, model, obj_id: int, label: str):
    obj = await session.get(model, obj_id)
    if obj is None:
        raise HTTPException(404, f"{label} not found.")
    return obj


async def _ensure_dish(session: Session, dish_id: int | None) -> None:
    if dish_id is not None and await session.get(Dish, dish_id) is None:
        raise HTTPException(404, "Dish not found.")


# --------------------------------------------------------------------- uploads
@router.post("/uploads", response_model=UploadOut, status_code=201)
async def upload(_: Admin, file: UploadFile = File(...)):
    """Store an image (ingredient icon, logo, floating item) and return its URL."""
    stored = await store_upload(file)
    return UploadOut(**stored.__dict__)


# ---------------------------------------------------------------------- images
@router.patch("/images/reorder", status_code=204)
async def reorder_images(body: ReorderIn, _: Admin, session: Session, tasks: BackgroundTasks):
    rows = {i.id: i for i in (await session.execute(select(DishImage).where(DishImage.id.in_(body.ids)))).scalars()}
    if len(rows) != len(set(body.ids)):
        raise HTTPException(404, "One or more images do not exist.")
    for index, image_id in enumerate(body.ids):
        rows[image_id].sort_order = index
    await session.commit()
    tasks.add_task(revalidate, "dishes")


@router.patch("/images/{image_id}", response_model=ImageOut)
async def update_image(image_id: int, body: ImageUpdate, _: Admin, session: Session, tasks: BackgroundTasks):
    image = await _get(session, DishImage, image_id, "Image")
    apply(image, body.model_dump(exclude_unset=True, exclude_none=True))
    await session.commit()
    tasks.add_task(revalidate, "dishes")
    return image


@router.post("/images/{image_id}/replace", response_model=ImageOut)
async def replace_image(
    image_id: int, _: Admin, session: Session, tasks: BackgroundTasks, file: UploadFile = File(...)
):
    image = await _get(session, DishImage, image_id, "Image")
    stored = await store_upload(file)
    old = image.url
    image.url, image.width, image.height = stored.url, stored.width, stored.height
    image.has_alpha, image.blur_data_url = stored.has_alpha, stored.blur_data_url
    await session.commit()
    delete_files(old)
    tasks.add_task(revalidate, "dishes")
    return image


@router.delete("/images/{image_id}", status_code=204)
async def delete_image(image_id: int, _: Admin, session: Session, tasks: BackgroundTasks):
    image = await _get(session, DishImage, image_id, "Image")
    url = image.url
    await session.delete(image)
    await session.commit()
    delete_files(url)
    tasks.add_task(revalidate, "dishes")


# ----------------------------------------------------------------- ingredients
@router.get("/ingredients", response_model=list[IngredientOut])
async def list_ingredients(_: Admin, session: Session, dish_id: int | None = None):
    stmt = select(Ingredient).order_by(Ingredient.dish_id, Ingredient.sort_order, Ingredient.id)
    if dish_id is not None:
        stmt = stmt.where(Ingredient.dish_id == dish_id)
    return (await session.execute(stmt)).scalars().all()


@router.post("/ingredients", response_model=IngredientOut, status_code=201)
async def create_ingredient(body: IngredientIn, _: Admin, session: Session, tasks: BackgroundTasks):
    await _ensure_dish(session, body.dish_id)
    item = Ingredient(**body.model_dump())
    session.add(item)
    await session.commit()
    tasks.add_task(revalidate, "dishes")
    return item


@router.patch("/ingredients/reorder", status_code=204)
async def reorder_ingredients(body: ReorderIn, _: Admin, session: Session, tasks: BackgroundTasks):
    rows = {i.id: i for i in (await session.execute(select(Ingredient).where(Ingredient.id.in_(body.ids)))).scalars()}
    if len(rows) != len(set(body.ids)):
        raise HTTPException(404, "One or more ingredients do not exist.")
    for index, item_id in enumerate(body.ids):
        rows[item_id].sort_order = index
    await session.commit()
    tasks.add_task(revalidate, "dishes")


@router.patch("/ingredients/{item_id}", response_model=IngredientOut)
async def update_ingredient(item_id: int, body: IngredientUpdate, _: Admin, session: Session, tasks: BackgroundTasks):
    item = await _get(session, Ingredient, item_id, "Ingredient")
    data = body.model_dump(exclude_unset=True)
    old_icon = item.icon_url
    apply(item, data)
    await session.commit()
    if "icon_url" in data and data["icon_url"] != old_icon:
        delete_files(old_icon)
    tasks.add_task(revalidate, "dishes")
    return item


@router.delete("/ingredients/{item_id}", status_code=204)
async def delete_ingredient(item_id: int, _: Admin, session: Session, tasks: BackgroundTasks):
    item = await _get(session, Ingredient, item_id, "Ingredient")
    icon = item.icon_url
    await session.delete(item)
    await session.commit()
    delete_files(icon)
    tasks.add_task(revalidate, "dishes")


# -------------------------------------------------------------- floating items
@router.get("/floating-items", response_model=list[FloatingOut])
async def list_floating(_: Admin, session: Session, dish_id: int | None = None, global_only: bool = False):
    stmt = select(FloatingItem).order_by(FloatingItem.id)
    if global_only:
        stmt = stmt.where(FloatingItem.dish_id.is_(None))
    elif dish_id is not None:
        stmt = stmt.where(FloatingItem.dish_id == dish_id)
    return (await session.execute(stmt)).scalars().all()


@router.post("/floating-items", response_model=FloatingOut, status_code=201)
async def create_floating(body: FloatingIn, _: Admin, session: Session, tasks: BackgroundTasks):
    await _ensure_dish(session, body.dish_id)
    item = FloatingItem(**body.model_dump())
    session.add(item)
    await session.commit()
    tasks.add_task(revalidate, "dishes", "site")
    return item


@router.patch("/floating-items/{item_id}", response_model=FloatingOut)
async def update_floating(item_id: int, body: FloatingUpdate, _: Admin, session: Session, tasks: BackgroundTasks):
    item = await _get(session, FloatingItem, item_id, "Floating item")
    data = body.model_dump(exclude_unset=True)
    if "dish_id" in data:
        await _ensure_dish(session, data["dish_id"])
    old_image = item.image_url
    apply(item, data)
    await session.commit()
    if "image_url" in data and data["image_url"] != old_image:
        delete_files(old_image)
    tasks.add_task(revalidate, "dishes", "site")
    return item


@router.delete("/floating-items/{item_id}", status_code=204)
async def delete_floating(item_id: int, _: Admin, session: Session, tasks: BackgroundTasks):
    item = await _get(session, FloatingItem, item_id, "Floating item")
    url = item.image_url
    await session.delete(item)
    await session.commit()
    delete_files(url)
    tasks.add_task(revalidate, "dishes", "site")

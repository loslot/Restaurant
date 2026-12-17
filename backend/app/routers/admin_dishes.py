from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from ..crud import DISH_LOAD, apply, load_dish
from ..deps import Admin, Session
from ..images import delete_files, store_upload
from ..models import Dish, DishImage, ImageKind
from ..revalidate import revalidate
from ..schemas import DishCreate, DishOut, DishUpdate, ImageOut, ReorderIn

router = APIRouter(prefix="/api/admin/dishes", tags=["admin: dishes"])


@router.get("", response_model=list[DishOut])
async def list_dishes(_: Admin, session: Session, q: str | None = None):
    stmt = select(Dish).order_by(Dish.sort_order, Dish.id).options(*DISH_LOAD)
    if q:
        stmt = stmt.where(Dish.name.ilike(f"%{q.strip()}%"))
    return (await session.execute(stmt)).scalars().all()


@router.patch("/reorder", status_code=204)
async def reorder(body: ReorderIn, _: Admin, session: Session, tasks: BackgroundTasks):
    dishes = {d.id: d for d in (await session.execute(select(Dish).where(Dish.id.in_(body.ids)))).scalars()}
    if len(dishes) != len(set(body.ids)):
        raise HTTPException(404, "One or more dishes do not exist.")
    for index, dish_id in enumerate(body.ids):
        dishes[dish_id].sort_order = index
    await session.commit()
    tasks.add_task(revalidate, "dishes")


@router.get("/{dish_id}", response_model=DishOut)
async def get_dish(dish_id: int, _: Admin, session: Session):
    return await load_dish(session, dish_id)


async def _commit_unique(session: Session) -> None:
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(409, "Another dish already uses this slug.")


@router.post("", response_model=DishOut, status_code=201)
async def create_dish(body: DishCreate, _: Admin, session: Session, tasks: BackgroundTasks):
    last = (await session.execute(select(func.max(Dish.sort_order)))).scalar() or 0
    dish = Dish(**body.model_dump(), sort_order=last + 1)
    session.add(dish)
    await _commit_unique(session)
    tasks.add_task(revalidate, "dishes")
    return await load_dish(session, dish.id)


@router.put("/{dish_id}", response_model=DishOut)
@router.patch("/{dish_id}", response_model=DishOut)
async def update_dish(dish_id: int, body: DishUpdate, _: Admin, session: Session, tasks: BackgroundTasks):
    dish = await load_dish(session, dish_id)
    apply(dish, body.model_dump(exclude_unset=True))
    await _commit_unique(session)
    tasks.add_task(revalidate, "dishes")
    return await load_dish(session, dish_id)


@router.delete("/{dish_id}", status_code=204)
async def delete_dish(dish_id: int, _: Admin, session: Session, tasks: BackgroundTasks):
    dish = await load_dish(session, dish_id)
    urls = [i.url for i in dish.images]
    urls += [i.icon_url for i in dish.ingredients]
    urls += [f.image_url for f in dish.floating_items]
    await session.delete(dish)
    await session.commit()
    for url in urls:
        delete_files(url)
    tasks.add_task(revalidate, "dishes")


@router.post("/{dish_id}/images", response_model=ImageOut, status_code=201)
async def upload_image(
    dish_id: int,
    _: Admin,
    session: Session,
    tasks: BackgroundTasks,
    file: UploadFile = File(...),
    kind: ImageKind = Form(...),
    alt: str = Form("", max_length=300),
):
    dish = await load_dish(session, dish_id)
    stored = await store_upload(file)
    order = max((i.sort_order for i in dish.images if i.kind == kind), default=-1) + 1
    image = DishImage(
        dish_id=dish.id,
        kind=kind,
        url=stored.url,
        width=stored.width,
        height=stored.height,
        alt=alt.strip() or f"{dish.subtitle or dish.name}",
        sort_order=order,
        has_alpha=stored.has_alpha,
        blur_data_url=stored.blur_data_url,
    )
    session.add(image)
    await session.commit()
    await session.refresh(image)
    tasks.add_task(revalidate, "dishes")
    return image

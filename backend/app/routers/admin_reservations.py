import csv
import io
from datetime import date

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select

from ..deps import Admin, Session
from ..models import Dish, Reservation, ReservationStatus
from ..schemas import DashboardOut, ReservationOut, ReservationPage, ReservationStatusIn

router = APIRouter(prefix="/api/admin", tags=["admin: reservations"])


def _filtered(date_from: date | None, date_to: date | None, status: ReservationStatus | None, q: str | None):
    stmt = select(Reservation)
    if date_from:
        stmt = stmt.where(Reservation.date >= date_from)
    if date_to:
        stmt = stmt.where(Reservation.date <= date_to)
    if status:
        stmt = stmt.where(Reservation.status == status)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(Reservation.name.ilike(like) | Reservation.email.ilike(like) | Reservation.phone.ilike(like))
    return stmt


@router.get("/reservations", response_model=ReservationPage)
async def list_reservations(
    _: Admin,
    session: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    status: ReservationStatus | None = None,
    q: str | None = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    stmt = _filtered(date_from, date_to, status, q)
    total = (await session.execute(select(func.count()).select_from(stmt.subquery()))).scalar_one()
    rows = await session.execute(
        stmt.order_by(Reservation.date.desc(), Reservation.time.desc(), Reservation.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return ReservationPage(items=rows.scalars().all(), total=total, page=page, page_size=page_size)


@router.get("/reservations/export.csv")
async def export_csv(
    _: Admin,
    session: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    status: ReservationStatus | None = None,
    q: str | None = Query(None, max_length=100),
):
    rows = (await session.execute(_filtered(date_from, date_to, status, q).order_by(Reservation.date, Reservation.time))).scalars()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["id", "date", "time", "guests", "name", "phone", "email", "status", "note", "created_at"])
    for r in rows:
        # Prefix cells that a spreadsheet would treat as formulas.
        safe = lambda v: f"'{v}" if isinstance(v, str) and v[:1] in "=+-@" else v  # noqa: E731
        writer.writerow([r.id, r.date, r.time.strftime("%H:%M"), r.guests, safe(r.name), safe(r.phone),
                         safe(r.email), r.status.value, safe(r.note), r.created_at.isoformat()])
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="reservations.csv"'},
    )


@router.patch("/reservations/{reservation_id}", response_model=ReservationOut)
async def set_status(reservation_id: int, body: ReservationStatusIn, _: Admin, session: Session):
    r = await session.get(Reservation, reservation_id)
    if r is None:
        raise HTTPException(404, "Reservation not found.")
    r.status = body.status
    await session.commit()
    return r


@router.delete("/reservations/{reservation_id}", status_code=204)
async def delete_reservation(reservation_id: int, _: Admin, session: Session):
    r = await session.get(Reservation, reservation_id)
    if r is None:
        raise HTTPException(404, "Reservation not found.")
    await session.delete(r)
    await session.commit()


@router.get("/dashboard", response_model=DashboardOut)
async def dashboard(_: Admin, session: Session):
    count = lambda *w: select(func.count()).select_from(Reservation).where(*w)  # noqa: E731
    active = (await session.execute(select(func.count()).select_from(Dish).where(Dish.is_active.is_(True)))).scalar_one()
    total = (await session.execute(select(func.count()).select_from(Dish))).scalar_one()
    today = (await session.execute(count(Reservation.date == date.today()))).scalar_one()
    pending = (await session.execute(count(Reservation.status == ReservationStatus.pending))).scalar_one()
    latest = (await session.execute(select(Reservation).order_by(Reservation.created_at.desc()).limit(5))).scalars().all()
    return DashboardOut(active_dishes=active, total_dishes=total, today_reservations=today,
                        pending_reservations=pending, latest=latest)

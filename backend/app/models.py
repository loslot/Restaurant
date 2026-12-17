import enum
from datetime import date, datetime, time
from decimal import Decimal

from sqlalchemy import (
    ARRAY,
    Boolean,
    Date,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    Time,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class ImageKind(str, enum.Enum):
    hero_plate = "hero_plate"
    top_view = "top_view"
    panel_plate = "panel_plate"
    floating = "floating"


class ReservationStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    cancelled = "cancelled"


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class SiteSettings(Base):
    __tablename__ = "site_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    restaurant_name: Mapped[str] = mapped_column(String(80))
    tagline: Mapped[str] = mapped_column(String(200), default="")
    logo_url: Mapped[str | None] = mapped_column(String(300))
    address: Mapped[str] = mapped_column(String(300), default="")
    phone: Mapped[str] = mapped_column(String(40), default="")
    email: Mapped[str] = mapped_column(String(200), default="")
    opening_hours: Mapped[list] = mapped_column(JSONB, default=list)
    stats: Mapped[list] = mapped_column(JSONB, default=list)
    sections: Mapped[dict] = mapped_column(JSONB, default=dict)
    social_links: Mapped[list] = mapped_column(JSONB, default=list)
    currency_symbol: Mapped[str] = mapped_column(String(8), default="€")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Dish(TimestampMixin, Base):
    __tablename__ = "dishes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    number: Mapped[str] = mapped_column(String(2))
    name: Mapped[str] = mapped_column(String(40))
    subtitle: Mapped[str] = mapped_column(String(120), default="")
    origin_label: Mapped[str] = mapped_column(String(80), default="")
    world_label: Mapped[str] = mapped_column(String(80), default="")
    headline: Mapped[str] = mapped_column(String(160), default="")
    short_description: Mapped[str] = mapped_column(Text, default="")
    long_description: Mapped[str] = mapped_column(Text, default="")
    tags: Mapped[list[str]] = mapped_column(ARRAY(String(40)), default=list)
    price: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    bg_color: Mapped[str] = mapped_column(String(9))
    deep_color: Mapped[str] = mapped_column(String(9))
    accent_color: Mapped[str] = mapped_column(String(9))
    title_color: Mapped[str] = mapped_column(String(9), default="#FFF4E2")
    sort_order: Mapped[int] = mapped_column(Integer, default=0, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    images: Mapped[list["DishImage"]] = relationship(
        back_populates="dish", cascade="all, delete-orphan", passive_deletes=True, order_by="DishImage.sort_order"
    )
    ingredients: Mapped[list["Ingredient"]] = relationship(
        back_populates="dish", cascade="all, delete-orphan", passive_deletes=True, order_by="Ingredient.sort_order"
    )
    floating_items: Mapped[list["FloatingItem"]] = relationship(
        back_populates="dish", cascade="all, delete-orphan", passive_deletes=True, order_by="FloatingItem.id"
    )


class DishImage(Base):
    __tablename__ = "dish_images"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    dish_id: Mapped[int] = mapped_column(ForeignKey("dishes.id", ondelete="CASCADE"), index=True)
    kind: Mapped[ImageKind] = mapped_column(Enum(ImageKind, name="image_kind"))
    url: Mapped[str] = mapped_column(String(300))
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    alt: Mapped[str] = mapped_column(String(300), default="")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    has_alpha: Mapped[bool] = mapped_column(Boolean, default=False)
    blur_data_url: Mapped[str | None] = mapped_column(Text)

    dish: Mapped[Dish] = relationship(back_populates="images")


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    dish_id: Mapped[int] = mapped_column(ForeignKey("dishes.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(80))
    icon_url: Mapped[str | None] = mapped_column(String(300))
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    dish: Mapped[Dish] = relationship(back_populates="ingredients")


class FloatingItem(Base):
    __tablename__ = "floating_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # NULL = shown for every dish.
    dish_id: Mapped[int | None] = mapped_column(ForeignKey("dishes.id", ondelete="CASCADE"), index=True)
    image_url: Mapped[str | None] = mapped_column(String(300))
    x_pct: Mapped[float] = mapped_column(Float, default=50)
    y_pct: Mapped[float] = mapped_column(Float, default=50)
    depth: Mapped[float] = mapped_column(Float, default=0.5)
    blur_px: Mapped[float] = mapped_column(Float, default=0)
    size_vw: Mapped[float] = mapped_column(Float, default=6)
    rotation: Mapped[float] = mapped_column(Float, default=0)

    dish: Mapped[Dish | None] = relationship(back_populates="floating_items")


class Reservation(Base):
    __tablename__ = "reservations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(40))
    email: Mapped[str] = mapped_column(String(200))
    date: Mapped[date] = mapped_column(Date, index=True)
    time: Mapped[time] = mapped_column(Time)
    guests: Mapped[int] = mapped_column(Integer)
    note: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[ReservationStatus] = mapped_column(
        Enum(ReservationStatus, name="reservation_status"), default=ReservationStatus.pending, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)


class AdminUser(Base):
    __tablename__ = "admin_users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

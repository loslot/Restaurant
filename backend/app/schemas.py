from datetime import date as Date
from datetime import datetime
from datetime import time as Time
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

from .models import ImageKind, ReservationStatus

Color = Annotated[str, StringConstraints(pattern=r"^#[0-9A-Fa-f]{6}$")]
Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", min_length=1, max_length=80)]
Text = lambda n: Annotated[str, StringConstraints(strip_whitespace=True, max_length=n)]  # noqa: E731
UploadUrl = Annotated[str, StringConstraints(max_length=300, pattern=r"^(/uploads/[\w.-]+|https?://\S+)$")]


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------- images & items
class ImageOut(ORM):
    id: int
    kind: ImageKind
    url: str
    width: int
    height: int
    alt: str
    sort_order: int
    has_alpha: bool
    blur_data_url: str | None = None


class ImageUpdate(BaseModel):
    alt: Text(300) | None = None
    kind: ImageKind | None = None
    sort_order: int | None = Field(default=None, ge=0, le=10_000)


class UploadOut(BaseModel):
    url: str
    width: int
    height: int
    has_alpha: bool
    blur_data_url: str | None = None


class IngredientIn(BaseModel):
    dish_id: int
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    icon_url: UploadUrl | None = None
    sort_order: int = Field(default=0, ge=0, le=10_000)


class IngredientUpdate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None = None
    icon_url: UploadUrl | None = None
    sort_order: int | None = Field(default=None, ge=0, le=10_000)


class IngredientOut(ORM):
    id: int
    dish_id: int
    name: str
    icon_url: str | None
    sort_order: int


class FloatingFields(BaseModel):
    image_url: UploadUrl | None = None
    x_pct: float = Field(default=50, ge=-20, le=120)
    y_pct: float = Field(default=50, ge=-20, le=120)
    depth: float = Field(default=0.5, ge=0, le=1)
    blur_px: float = Field(default=0, ge=0, le=40)
    size_vw: float = Field(default=6, ge=1, le=40)
    rotation: float = Field(default=0, ge=-360, le=360)


class FloatingIn(FloatingFields):
    dish_id: int | None = None


class FloatingUpdate(BaseModel):
    dish_id: int | None = None
    image_url: UploadUrl | None = None
    x_pct: float | None = Field(default=None, ge=-20, le=120)
    y_pct: float | None = Field(default=None, ge=-20, le=120)
    depth: float | None = Field(default=None, ge=0, le=1)
    blur_px: float | None = Field(default=None, ge=0, le=40)
    size_vw: float | None = Field(default=None, ge=1, le=40)
    rotation: float | None = Field(default=None, ge=-360, le=360)


class FloatingOut(ORM, FloatingFields):
    id: int
    dish_id: int | None
    image_url: str | None


# ------------------------------------------------------------------------ dishes
class DishBase(BaseModel):
    slug: Slug
    number: Annotated[str, StringConstraints(pattern=r"^\d{2}$")]
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
    subtitle: Text(120) = ""
    origin_label: Text(80) = ""
    world_label: Text(80) = ""
    headline: Text(160) = ""
    short_description: Text(600) = ""
    long_description: Text(3000) = ""
    tags: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]] = Field(
        default_factory=list, max_length=12
    )
    price: float = Field(ge=0, le=9999.99)
    bg_color: Color
    deep_color: Color
    accent_color: Color
    title_color: Color = "#FFF4E2"
    is_active: bool = True

    @field_validator("number")
    @classmethod
    def number_range(cls, v: str) -> str:
        if not 1 <= int(v) <= 99:
            raise ValueError("number must be between 01 and 99")
        return v


class DishCreate(DishBase):
    pass


class DishUpdate(BaseModel):
    slug: Slug | None = None
    number: Annotated[str, StringConstraints(pattern=r"^(0[1-9]|[1-9]\d)$")] | None = None
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)] | None = None
    subtitle: Text(120) | None = None
    origin_label: Text(80) | None = None
    world_label: Text(80) | None = None
    headline: Text(160) | None = None
    short_description: Text(600) | None = None
    long_description: Text(3000) | None = None
    tags: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]] | None = Field(
        default=None, max_length=12
    )
    price: float | None = Field(default=None, ge=0, le=9999.99)
    bg_color: Color | None = None
    deep_color: Color | None = None
    accent_color: Color | None = None
    title_color: Color | None = None
    is_active: bool | None = None


class DishOut(ORM):
    id: int
    slug: str
    number: str
    name: str
    subtitle: str
    origin_label: str
    world_label: str
    headline: str
    short_description: str
    long_description: str
    tags: list[str]
    price: float
    bg_color: str
    deep_color: str
    accent_color: str
    title_color: str
    sort_order: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    images: list[ImageOut]
    ingredients: list[IngredientOut]
    floating_items: list[FloatingOut]


class ReorderIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=500)


# ---------------------------------------------------------------------- settings
class HoursRow(BaseModel):
    days: Text(60)
    hours: Text(80)


class StatRow(BaseModel):
    value: Text(16)
    label: Text(80)


class SocialLink(BaseModel):
    label: Text(40)
    url: Annotated[str, StringConstraints(max_length=300, pattern=r"^https?://\S+$")]


class SiteSettingsIn(BaseModel):
    restaurant_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    tagline: Text(200) = ""
    logo_url: UploadUrl | None = None
    address: Text(300) = ""
    phone: Text(40) = ""
    email: EmailStr | Literal[""] = ""
    opening_hours: list[HoursRow] = Field(default_factory=list, max_length=14)
    stats: list[StatRow] = Field(default_factory=list, max_length=8)
    sections: dict[str, dict[str, Text(2000)]] = Field(default_factory=dict)
    social_links: list[SocialLink] = Field(default_factory=list, max_length=10)
    currency_symbol: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8)] = "€"


class SiteSettingsOut(ORM):
    restaurant_name: str
    tagline: str
    logo_url: str | None
    address: str
    phone: str
    email: str
    opening_hours: list[HoursRow]
    stats: list[StatRow]
    sections: dict[str, dict[str, str]]
    social_links: list[SocialLink]
    currency_symbol: str
    updated_at: datetime


# ------------------------------------------------------------------ reservations
class ReservationIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    phone: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[\d\s().-]{7,24}$")]
    email: EmailStr
    date: Date
    time: Time
    guests: int = Field(ge=1, le=12)
    note: Text(500) = ""

    @field_validator("phone")
    @classmethod
    def phone_digits(cls, v: str) -> str:
        digits = sum(c.isdigit() for c in v)
        if not 7 <= digits <= 15:
            raise ValueError("phone number must contain 7–15 digits")
        return v

    @field_validator("date")
    @classmethod
    def not_past(cls, v: Date) -> Date:
        if v < Date.today():
            raise ValueError("date cannot be in the past")
        if (v - Date.today()).days > 365:
            raise ValueError("we only take bookings up to a year ahead")
        return v

    @field_validator("time")
    @classmethod
    def in_slots(cls, v: Time) -> Time:
        minutes = v.hour * 60 + v.minute
        if v.second or minutes % 30 or not (11 * 60 + 30 <= minutes <= 22 * 60):
            raise ValueError("time must be between 11:30 and 22:00 in 30-minute steps")
        return v


class ReservationOut(ORM):
    id: int
    name: str
    phone: str
    email: str
    date: Date
    time: Time
    guests: int
    note: str
    status: ReservationStatus
    created_at: datetime


class ReservationStatusIn(BaseModel):
    status: ReservationStatus


class ReservationPage(BaseModel):
    items: list[ReservationOut]
    total: int
    page: int
    page_size: int


# -------------------------------------------------------------------------- auth
class LoginIn(BaseModel):
    email: EmailStr
    password: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class TokenOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


class AdminOut(ORM):
    id: int
    email: str
    is_active: bool
    created_at: datetime


class DashboardOut(BaseModel):
    active_dishes: int
    total_dishes: int
    today_reservations: int
    pending_reservations: int
    latest: list[ReservationOut]

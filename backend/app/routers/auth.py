from fastapi import APIRouter, HTTPException, Request, Response
from sqlalchemy import func, select

from ..config import get_settings
from ..deps import Admin, Session
from ..limiter import limiter
from ..models import AdminUser
from ..schemas import AdminOut, LoginIn, TokenOut
from ..security import create_token, decode_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])
_DUMMY_HASH = hash_password("timing-safe-dummy")


def _issue(response: Response, admin_id: int) -> TokenOut:
    s = get_settings()
    response.set_cookie(
        s.refresh_cookie_name,
        create_token(admin_id, "refresh"),
        max_age=s.refresh_token_days * 86400,
        httponly=True,
        secure=s.cookie_secure,
        samesite="lax",
        path="/",
    )
    response.headers["Cache-Control"] = "no-store"
    return TokenOut(access_token=create_token(admin_id, "access"), expires_in=s.access_token_minutes * 60)


@router.post("/login", response_model=TokenOut)
@limiter.limit("10/minute")
async def login(request: Request, body: LoginIn, response: Response, session: Session):
    admin = (
        await session.execute(select(AdminUser).where(func.lower(AdminUser.email) == body.email.lower()))
    ).scalar_one_or_none()
    ok = verify_password(body.password, admin.password_hash if admin else _DUMMY_HASH)
    if not admin or not ok or not admin.is_active:
        raise HTTPException(401, "Incorrect email or password.")
    return _issue(response, admin.id)


@router.post("/refresh", response_model=TokenOut)
async def refresh(request: Request, response: Response, session: Session):
    token = request.cookies.get(get_settings().refresh_cookie_name)
    admin_id = decode_token(token, "refresh") if token else None
    admin = await session.get(AdminUser, admin_id) if admin_id else None
    if not admin or not admin.is_active:
        raise HTTPException(401, "Your session has expired. Please log in again.")
    return _issue(response, admin.id)


@router.post("/logout", status_code=204)
async def logout(response: Response):
    s = get_settings()
    response.delete_cookie(s.refresh_cookie_name, path="/", httponly=True, secure=s.cookie_secure, samesite="lax")


@router.get("/me", response_model=AdminOut)
async def me(admin: Admin):
    return admin

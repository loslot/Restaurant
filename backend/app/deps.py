from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from .db import get_session
from .models import AdminUser
from .security import decode_token

bearer = HTTPBearer(auto_error=False)
Session = Annotated[AsyncSession, Depends(get_session)]


async def current_admin(
    session: Session,
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> AdminUser:
    unauthorized = HTTPException(
        status.HTTP_401_UNAUTHORIZED, "Not authenticated", headers={"WWW-Authenticate": "Bearer"}
    )
    if creds is None:
        raise unauthorized
    admin_id = decode_token(creds.credentials, "access")
    if admin_id is None:
        raise unauthorized
    admin = await session.get(AdminUser, admin_id)
    if admin is None or not admin.is_active:
        raise unauthorized
    return admin


Admin = Annotated[AdminUser, Depends(current_admin)]

from fastapi import APIRouter, BackgroundTasks

from ..crud import apply, get_site
from ..deps import Admin, Session
from ..images import delete_files
from ..revalidate import revalidate
from ..schemas import SiteSettingsIn, SiteSettingsOut

router = APIRouter(prefix="/api/admin/settings", tags=["admin: settings"])


@router.get("", response_model=SiteSettingsOut)
async def get_settings_(_: Admin, session: Session):
    return await get_site(session)


@router.put("", response_model=SiteSettingsOut)
async def put_settings(body: SiteSettingsIn, _: Admin, session: Session, tasks: BackgroundTasks):
    site = await get_site(session)
    old_logo = site.logo_url
    apply(site, body.model_dump(mode="json"))
    await session.commit()
    await session.refresh(site)
    if site.logo_url != old_logo:
        delete_files(old_logo)
    tasks.add_task(revalidate, "site")
    return site

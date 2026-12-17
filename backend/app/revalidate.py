import logging

import httpx

from .config import get_settings

log = logging.getLogger("revalidate")


async def revalidate(*tags: str) -> None:
    """Tell the Next.js site to drop cached data for these tags. Never raises."""
    s = get_settings()
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            r = await client.post(
                f"{s.frontend_internal_url.rstrip('/')}/api/revalidate",
                json={"tags": list(tags) or ["dishes", "site"]},
                headers={"x-revalidate-secret": s.revalidate_secret},
            )
            if r.status_code >= 400:
                log.warning("revalidate failed: %s %s", r.status_code, r.text[:200])
    except httpx.HTTPError as exc:
        log.warning("revalidate unreachable: %s", exc)

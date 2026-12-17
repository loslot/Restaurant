from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://mhobkhmer:mhobkhmer@localhost:5432/mhobkhmer"

    jwt_secret: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 7
    cookie_secure: bool = False
    refresh_cookie_name: str = "mk_refresh"

    admin_email: str = "admin@mhobkhmer.com"
    admin_password: str = "change-me-now"

    # Browser origin of the Next.js site (CORS).
    frontend_origin: str = "http://localhost:3000"
    # Where the backend can reach the Next.js server for cache revalidation.
    frontend_internal_url: str = "http://localhost:3000"
    revalidate_secret: str = "change-me-too"

    upload_dir: Path = Path("/uploads")
    max_upload_mb: int = 8
    image_widths: tuple[int, ...] = (480, 960, 1600)

    rate_limit_reservations: str = "5/minute"
    # Trust X-Forwarded-For (set when the API sits behind the Next.js rewrite or a proxy).
    trust_proxy: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()

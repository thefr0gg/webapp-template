"""
Centralized application settings, loaded from environment variables / .env.


file: backend/backend/settings.py
"""

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Auth
    secret_key: str = "CHANGE_ME"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30

    # Database
    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "webapp"
    db_user: str = "webapp"
    db_password: str = "webapp"

    # CORS
    cors_origins: str = "http://localhost:5173"

    # Reverse proxies in front of the API that append to X-Forwarded-For.
    # 0 (default): ignore the header entirely, since any client can forge it.
    trusted_proxy_count: int = Field(default=0, ge=0)

    # Logging
    enable_file_logging: bool = False


settings = Settings()

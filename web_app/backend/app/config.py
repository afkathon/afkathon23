"""서버 환경설정 관리 (환경변수 기반, 시크릿 로그 노출 방지)."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """FastAPI 백엔드 설정."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: SecretStr = Field(default=SecretStr(""))
    gemini_model: str = "gemini-2.5-flash"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    max_upload_bytes: int = 5 * 1024 * 1024  # 5MB
    snapshot_ttl_seconds: int = 7200  # 2 hours
    snapshot_max_items: int = 500
    frontend_dist_dir: str = "../frontend/dist"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_frontend_dist_dir(self) -> Path:
        path = Path(self.frontend_dist_dir)
        if path.is_absolute():
            return path
        backend_root = Path(__file__).resolve().parent.parent
        return (backend_root / path).resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()

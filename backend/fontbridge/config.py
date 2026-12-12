"""Runtime configuration (environment driven, no secrets in code)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


def _flag(name: str) -> bool:
    return os.environ.get(name, "").strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    data_dir: Path
    vision_base_url: str
    vision_api_key: str
    vision_model: str
    vision_image_model: str
    vision_timeout: float
    cors_origins: list[str]
    max_upload_mb: int

    @property
    def vision_enabled(self) -> bool:
        return bool(self.vision_base_url and self.vision_api_key)

    @classmethod
    def load(cls) -> Settings:
        origins = [o.strip() for o in os.environ.get("FONTBRIDGE_CORS_ORIGINS", "*").split(",") if o.strip()]
        return cls(
            data_dir=Path(os.environ.get("FONTBRIDGE_DATA_DIR", "/tmp/fontbridge")),  # noqa: S108 - dev fallback
            vision_base_url=os.environ.get("FONTBRIDGE_VISION_BASE_URL", "").rstrip("/"),
            vision_api_key=os.environ.get("FONTBRIDGE_VISION_API_KEY", ""),
            vision_model=os.environ.get("FONTBRIDGE_VISION_MODEL", "gpt-image-1"),
            vision_image_model=os.environ.get("FONTBRIDGE_VISION_IMAGE_MODEL", ""),
            vision_timeout=float(os.environ.get("FONTBRIDGE_VISION_TIMEOUT", "120")),
            cors_origins=origins or ["*"],
            max_upload_mb=int(os.environ.get("FONTBRIDGE_MAX_UPLOAD_MB", "25")),
        )


settings = Settings.load()

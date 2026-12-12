"""Runtime configuration for the Transform2Shape AI engine."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv() -> None:
    env_file = BASE_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()


def _bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    api_key: str
    storage_dir: Path
    backend: str  # auto | triposr | fallback
    device: str  # auto | cuda | cpu
    max_image_px: int
    job_ttl_hours: int
    yolo_model: str
    enable_yolo: bool
    enable_rembg: bool
    enable_text2img: bool
    text2img_model: str
    triposr_dir: Path
    triposr_y_up: bool
    tripo3d_api_key: str
    meshy_api_key: str
    colab_3d_url: str
    slicer_bin: str
    slicer_config: str

    @staticmethod
    def load() -> "Settings":
        return Settings(
            api_key=os.getenv("AI_SERVICE_KEY", "dev-ai-key-change-me"),
            storage_dir=Path(os.getenv("AI_STORAGE_DIR", str(BASE_DIR / "storage"))),
            backend=os.getenv("AI_BACKEND", "auto").lower(),
            device=os.getenv("AI_DEVICE", "auto").lower(),
            max_image_px=int(os.getenv("MAX_IMAGE_PX", "2048")),
            job_ttl_hours=int(os.getenv("JOB_TTL_HOURS", "24")),
            yolo_model=os.getenv("YOLO_MODEL", "yolov8n.pt"),
            enable_yolo=_bool("ENABLE_YOLO", True),
            enable_rembg=_bool("ENABLE_REMBG", True),
            enable_text2img=_bool("ENABLE_TEXT2IMG", False),
            text2img_model=os.getenv("TEXT2IMG_MODEL", "stabilityai/sdxl-turbo"),
            triposr_dir=Path(os.getenv("TRIPOSR_DIR", str(BASE_DIR / "vendor" / "TripoSR"))),
            triposr_y_up=_bool("TRIPOSR_Y_UP", True),
            tripo3d_api_key=os.getenv("TRIPO3D_API_KEY", ""),
            meshy_api_key=os.getenv("MESHY_API_KEY", ""),
            colab_3d_url=os.getenv("COLAB_3D_URL", "").rstrip("/"),
            slicer_bin=os.getenv("PRUSA_SLICER_BIN", ""),
            slicer_config=os.getenv("PRUSA_SLICER_CONFIG", ""),
        )


settings = Settings.load()
settings.storage_dir.mkdir(parents=True, exist_ok=True)

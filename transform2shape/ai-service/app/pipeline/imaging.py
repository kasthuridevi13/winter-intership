"""Safe image loading helpers."""
from __future__ import annotations

import io

import numpy as np
from PIL import Image, ImageOps

from ..config import settings

Image.MAX_IMAGE_PIXELS = 60_000_000  # decompression-bomb guard
ALLOWED_FORMATS = {"PNG", "JPEG"}


def load_image(data: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(data))
        fmt = img.format
        img.load()
    except Exception as exc:  # noqa: BLE001
        raise ValueError(f"Unreadable image: {exc}") from exc
    if fmt not in ALLOWED_FORMATS:
        raise ValueError("Only PNG and JPEG images are supported")
    img = ImageOps.exif_transpose(img)
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA" if "A" in img.mode else "RGB")
    if max(img.size) > settings.max_image_px:
        img.thumbnail((settings.max_image_px, settings.max_image_px), Image.LANCZOS)
    return img


def has_useful_alpha(img: Image.Image) -> bool:
    if img.mode != "RGBA":
        return False
    alpha = np.asarray(img.getchannel("A"))
    frac = float((alpha < 250).mean())
    return 0.01 < frac < 0.98


def rgb_array(img: Image.Image) -> np.ndarray:
    return np.asarray(img.convert("RGB"), dtype=np.uint8)

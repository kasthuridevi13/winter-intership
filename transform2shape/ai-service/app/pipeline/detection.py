"""Object detection / recognition.

Primary: YOLOv8 (ultralytics) when installed and weights are available.
Fallback: GrabCut saliency box (label comes from the optional user hint).
"""
from __future__ import annotations

import logging
from typing import Any, Optional

import numpy as np
from PIL import Image

from ..config import settings
from .imaging import has_useful_alpha, rgb_array
from .segmentation import foreground_mask, mask_bbox

log = logging.getLogger("t2s.detect")
_yolo = None
_yolo_failed = False


def _get_yolo():
    global _yolo, _yolo_failed
    if _yolo is not None or _yolo_failed or not settings.enable_yolo:
        return _yolo
    try:
        from ultralytics import YOLO  # type: ignore

        _yolo = YOLO(settings.yolo_model)
        log.info("YOLO model loaded: %s", settings.yolo_model)
    except Exception as exc:  # noqa: BLE001
        _yolo_failed = True
        log.warning("YOLO unavailable (%s) - using saliency fallback", exc)
    return _yolo


def yolo_available() -> bool:
    return _get_yolo() is not None


def detect_object(img: Image.Image, hint: Optional[str] = None) -> dict[str, Any]:
    rgb = rgb_array(img)
    h, w = rgb.shape[:2]
    candidates: list[dict[str, Any]] = []
    method = "saliency"

    model = _get_yolo()
    if model is not None:
        try:
            res = model.predict(rgb, verbose=False, conf=0.2, imgsz=640)[0]
            boxes = res.boxes.xyxy.cpu().numpy()
            confs = res.boxes.conf.cpu().numpy()
            clss = res.boxes.cls.cpu().numpy().astype(int)
            for b, c, k in zip(boxes, confs, clss):
                candidates.append(
                    {
                        "label": str(res.names[int(k)]),
                        "confidence": round(float(c), 3),
                        "bbox": [int(b[0]), int(b[1]), int(b[2]), int(b[3])],
                    }
                )
            candidates.sort(
                key=lambda d: d["confidence"] * max(1, (d["bbox"][2] - d["bbox"][0]) * (d["bbox"][3] - d["bbox"][1])),
                reverse=True,
            )
            if candidates:
                method = "yolov8"
        except Exception as exc:  # noqa: BLE001
            log.warning("YOLO inference failed: %s", exc)
            candidates = []

    alpha = np.asarray(img.getchannel("A")) if has_useful_alpha(img) else None

    if candidates:
        top = candidates[0]
        bbox = top["bbox"]
        label, confidence, label_source = top["label"], top["confidence"], "yolov8"
    else:
        mask = foreground_mask(rgb, alpha=alpha)
        x1, y1, x2, y2 = mask_bbox(mask, pad=int(0.01 * max(h, w)))
        bbox = [x1, y1, x2, y2]
        label, confidence, label_source = "object", 0.0, "none"

    if hint and hint.strip():
        label, label_source = hint.strip()[:60], "user"

    bw, bh = bbox[2] - bbox[0], bbox[3] - bbox[1]
    return {
        "label": label,
        "label_source": label_source,
        "confidence": confidence,
        "bbox": bbox,
        "bbox_norm": [round(bbox[0] / w, 4), round(bbox[1] / h, 4), round(bbox[2] / w, 4), round(bbox[3] / h, 4)],
        "image_size": [w, h],
        "coverage": round((bw * bh) / float(w * h), 3),
        "method": method,
        "candidates": candidates[:5],
    }

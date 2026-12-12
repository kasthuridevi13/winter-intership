"""Real-world dimension estimation.

Priority: user supplied reference > class-prior lookup > default size.
Priors are the typical LONGEST real-world dimension for common COCO classes,
and which axis ("height" or "width") that dimension normally is.
"""
from __future__ import annotations

from typing import Any, Optional

# label -> (typical size in cm, axis)
PRIORS: dict[str, tuple[float, str]] = {
    "bottle": (24, "height"), "cup": (10, "height"), "mug": (10, "height"), "wine glass": (20, "height"),
    "bowl": (16, "width"), "vase": (28, "height"), "fork": (19, "height"), "knife": (21, "height"),
    "spoon": (17, "height"), "chair": (90, "height"), "couch": (200, "width"), "bed": (200, "width"),
    "dining table": (150, "width"), "table": (120, "width"), "potted plant": (40, "height"),
    "laptop": (34, "width"), "cell phone": (15, "height"), "phone": (15, "height"), "keyboard": (44, "width"),
    "mouse": (11, "width"), "remote": (18, "height"), "tv": (100, "width"), "book": (23, "height"),
    "clock": (30, "height"), "scissors": (18, "height"), "teddy bear": (35, "height"), "toy": (20, "height"),
    "backpack": (45, "height"), "handbag": (30, "width"), "suitcase": (60, "height"), "umbrella": (90, "height"),
    "tie": (150, "height"), "frisbee": (27, "width"), "sports ball": (22, "height"), "ball": (22, "height"),
    "skateboard": (80, "width"), "tennis racket": (68, "height"), "baseball bat": (85, "height"),
    "apple": (8, "height"), "orange": (8, "height"), "banana": (18, "width"), "sandwich": (12, "width"),
    "donut": (10, "width"), "cake": (20, "width"), "pizza": (30, "width"), "broccoli": (12, "height"),
    "carrot": (18, "height"), "toothbrush": (19, "height"), "hair drier": (22, "width"), "toaster": (28, "width"),
    "microwave": (45, "width"), "oven": (60, "width"), "refrigerator": (170, "height"), "sink": (60, "width"),
    "bicycle": (170, "width"), "motorcycle": (210, "width"), "car": (450, "width"), "bench": (150, "width"),
    "cat": (45, "width"), "dog": (60, "width"), "bird": (20, "height"), "horse": (240, "width"),
    "shoe": (28, "width"), "lamp": (45, "height"), "statue": (40, "height"), "figurine": (12, "height"),
}

DEFAULT_LONGEST_MM = 100.0


def estimate_size(
    label: str,
    real_size_cm: Optional[float] = None,
    real_size_axis: str = "height",
    target_height_mm: Optional[float] = None,
) -> dict[str, Any]:
    """Return the sizing rule to apply: {axis, value_mm, method, confidence, note}."""
    if target_height_mm and target_height_mm > 0:
        return {
            "axis": "height", "value_mm": float(target_height_mm), "method": "manual-resize",
            "confidence": "high", "note": "Height set manually in the Print Studio.",
        }
    if real_size_cm and real_size_cm > 0:
        axis = real_size_axis if real_size_axis in ("height", "width") else "height"
        return {
            "axis": axis, "value_mm": float(real_size_cm) * 10.0, "method": "user-reference",
            "confidence": "high", "note": f"Scaled so the {axis} equals your measured {real_size_cm:g} cm.",
        }
    key = (label or "").strip().lower()
    prior = PRIORS.get(key)
    if prior is None:
        for name, value in PRIORS.items():
            if name in key or key in name and len(key) > 2:
                prior = value
                break
    if prior:
        cm, axis = prior
        return {
            "axis": axis, "value_mm": cm * 10.0, "method": "class-prior",
            "confidence": "medium" if key in PRIORS else "low",
            "note": f"Typical {axis} of a '{label}' is about {cm:g} cm. Enter a real measurement for exact scale.",
        }
    return {
        "axis": "longest", "value_mm": DEFAULT_LONGEST_MM, "method": "default",
        "confidence": "low", "note": "Unknown object class - defaulted to 100 mm. Enter a real measurement for exact scale.",
    }

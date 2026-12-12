"""Foreground segmentation (GrabCut based, no model download required)."""
from __future__ import annotations

from typing import Optional, Sequence

import cv2
import numpy as np


def _largest_component(mask: np.ndarray) -> np.ndarray:
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    if n <= 1:
        return mask
    biggest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    return labels == biggest


def _fill_small_holes(mask: np.ndarray, max_frac: float = 0.004) -> np.ndarray:
    m = mask.astype(np.uint8)
    contours, hierarchy = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hierarchy is None:
        return mask
    limit = max_frac * mask.sum()
    out = m.copy()
    for i, c in enumerate(contours):
        is_hole = hierarchy[0][i][3] != -1
        if is_hole and cv2.contourArea(c) < limit:
            cv2.drawContours(out, [c], -1, 1, thickness=-1)
    return out.astype(bool)


def _clean(mask: np.ndarray) -> np.ndarray:
    k = max(3, int(min(mask.shape) * 0.01) | 1)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
    m = cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, kernel)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, kernel)
    m = _largest_component(m.astype(bool))
    return _fill_small_holes(m)


def _ellipse_mask(h: int, w: int, bbox: Optional[Sequence[int]] = None) -> np.ndarray:
    x1, y1, x2, y2 = bbox if bbox else (int(w * 0.1), int(h * 0.1), int(w * 0.9), int(h * 0.9))
    mask = np.zeros((h, w), np.uint8)
    center = ((x1 + x2) // 2, (y1 + y2) // 2)
    axes = (max(2, (x2 - x1) // 2), max(2, (y2 - y1) // 2))
    cv2.ellipse(mask, center, axes, 0, 0, 360, 1, -1)
    return mask.astype(bool)


def foreground_mask(
    rgb: np.ndarray,
    bbox: Optional[Sequence[int]] = None,
    alpha: Optional[np.ndarray] = None,
    max_side: int = 480,
) -> np.ndarray:
    """Return a boolean (H, W) foreground mask for the main object."""
    h, w = rgb.shape[:2]

    if alpha is not None:
        m = alpha > 127
        if 0.01 < m.mean() < 0.98:
            return _clean(m)

    scale = min(1.0, max_side / max(h, w))
    small = cv2.resize(rgb, (max(16, int(w * scale)), max(16, int(h * scale))), interpolation=cv2.INTER_AREA)
    sh, sw = small.shape[:2]

    if bbox is not None:
        x1, y1, x2, y2 = [int(round(v * scale)) for v in bbox]
    else:
        x1, y1, x2, y2 = int(sw * 0.06), int(sh * 0.06), int(sw * 0.94), int(sh * 0.94)
    x1, y1 = max(1, x1), max(1, y1)
    x2, y2 = min(sw - 2, x2), min(sh - 2, y2)
    if x2 - x1 < 10 or y2 - y1 < 10:
        x1, y1, x2, y2 = int(sw * 0.06), int(sh * 0.06), int(sw * 0.94), int(sh * 0.94)

    mask = np.zeros((sh, sw), np.uint8)
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    try:
        cv2.grabCut(cv2.cvtColor(small, cv2.COLOR_RGB2BGR), mask, (x1, y1, x2 - x1, y2 - y1), bgd, fgd, 5, cv2.GC_INIT_WITH_RECT)
        fg = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
    except cv2.error:
        fg = _ellipse_mask(sh, sw, (x1, y1, x2, y2))

    frac = fg.mean()
    if frac < 0.02 or frac > 0.97:
        fg = _ellipse_mask(sh, sw, (x1, y1, x2, y2))

    big = cv2.resize(fg.astype(np.uint8) * 255, (w, h), interpolation=cv2.INTER_LINEAR)
    big = cv2.GaussianBlur(big, (0, 0), max(1.0, 1.0 / scale * 0.8)) > 127
    return _clean(big)


def mask_bbox(mask: np.ndarray, pad: int = 0) -> tuple[int, int, int, int]:
    ys, xs = np.where(mask)
    if len(xs) == 0:
        h, w = mask.shape
        return 0, 0, w - 1, h - 1
    h, w = mask.shape
    return (
        max(0, int(xs.min()) - pad),
        max(0, int(ys.min()) - pad),
        min(w - 1, int(xs.max()) + pad),
        min(h - 1, int(ys.max()) + pad),
    )

"""3D-print readiness analysis: overhangs, orientation, time / filament / cost estimates."""
from __future__ import annotations

from typing import Any, Sequence

import numpy as np
import trimesh

from .meshtools import extents, ground, mesh_stats

DENSITY_G_CM3 = {"PLA": 1.24, "PETG": 1.27, "ABS": 1.04, "TPU": 1.21}
OVERHANG_NZ = -np.cos(np.radians(45.0))  # faces steeper than 45 deg from vertical


def _overhang(mesh: trimesh.Trimesh) -> tuple[float, float, float]:
    """Return (overhang_area, contact_area, total_area) for the mesh as currently placed."""
    n = mesh.face_normals
    a = mesh.area_faces
    zc = mesh.triangles_center[:, 2]
    zmin = mesh.bounds[0][2]
    contact = (n[:, 2] < -0.98) & (zc < zmin + 0.4)
    over = (n[:, 2] < OVERHANG_NZ) & ~contact
    return float(a[over].sum()), float(a[contact].sum()), float(a.sum())


def _orientation_candidates() -> list[tuple[str, np.ndarray, np.ndarray]]:
    rm = trimesh.transformations.rotation_matrix
    return [
        ("Upright (as modelled)", np.eye(4), np.array([0, 0, -1.0])),
        ("Upside down", rm(np.pi, [1, 0, 0]), np.array([0, 0, 1.0])),
        ("Lying on its back", rm(-np.pi / 2, [1, 0, 0]), np.array([0, 1.0, 0])),
        ("Lying on its front", rm(np.pi / 2, [1, 0, 0]), np.array([0, -1.0, 0])),
        ("On its left side", rm(np.pi / 2, [0, 1, 0]), np.array([-1.0, 0, 0])),
        ("On its right side", rm(-np.pi / 2, [0, 1, 0]), np.array([1.0, 0, 0])),
    ]


def best_orientation(mesh: trimesh.Trimesh) -> tuple[trimesh.Trimesh, dict[str, Any]]:
    """Try the six axis-aligned print orientations; return the lowest-cost one (grounded copy)."""
    results = []
    base_over = None
    for name, T, _ in _orientation_candidates():
        m = mesh.copy()
        m.apply_transform(T)
        ground(m)
        over, contact, total = _overhang(m)
        ext = extents(m)
        cost = 100.0 * over / max(total, 1e-9) + 4.0 * ext[2] / max(ext.max(), 1e-9) - 10.0 * contact / max(total, 1e-9)
        results.append((cost, name, m, over / max(total, 1e-9), contact / max(total, 1e-9)))
        if base_over is None:
            base_over = over / max(total, 1e-9)
    results.sort(key=lambda r: r[0])
    cost, name, m, ov, ct = results[0]
    return m, {
        "name": name,
        "overhang_ratio": round(ov, 4),
        "overhang_ratio_original": round(float(base_over or 0), 4),
        "bed_contact_ratio": round(ct, 4),
        "improved": name != "Upright (as modelled)",
    }


def _fmt_time(hours: float) -> str:
    total_min = int(round(hours * 60))
    h, m = divmod(total_min, 60)
    return f"{h}h {m:02d}m" if h else f"{m}m"


def analyze(
    print_mesh: trimesh.Trimesh,
    material: str = "PLA",
    infill_percent: int = 20,
    layer_height_mm: float = 0.2,
    bed_mm: Sequence[float] = (220, 220, 250),
    price_per_kg: float = 1000.0,
) -> dict[str, Any]:
    stats = mesh_stats(print_mesh)
    ext = extents(print_mesh)
    volume_cm3 = stats["volume_mm3"] / 1000.0
    area_cm2 = float(print_mesh.area) / 100.0

    over, contact, total = _overhang(print_mesh)
    overhang_ratio = over / max(total, 1e-9)

    # Filament / time model (documented estimate, ~ +-25%)
    shell_cm3 = min(volume_cm3, area_cm2 * 0.12)
    core_cm3 = max(volume_cm3 - shell_cm3, 0.0) * (infill_percent / 100.0)
    material_cm3 = shell_cm3 + core_cm3
    flow_cm3_h = 14.0 * (layer_height_mm / 0.2)
    layers = ext[2] / max(layer_height_mm, 0.01)
    hours = material_cm3 / max(flow_cm3_h, 1e-6) + layers * 6.0 / 3600.0
    density = DENSITY_G_CM3.get(material.upper(), 1.24)
    grams = material_cm3 * density
    cost = grams / 1000.0 * price_per_kg

    bed = sorted(bed_mm[:2], reverse=True) + [bed_mm[2]]
    foot = sorted(ext[:2], reverse=True)
    fits = bool(foot[0] <= bed[0] and foot[1] <= bed[1] and ext[2] <= bed[2])
    max_fit_scale = float(min(bed[0] / max(foot[0], 1e-9), bed[1] / max(foot[1], 1e-9), bed[2] / max(ext[2], 1e-9)))

    issues: list[dict[str, str]] = []
    score = 100.0
    if not stats["watertight"]:
        score -= 25
        issues.append({"level": "error", "text": "Mesh has open edges - slicers may fail. Enable auto-repair."})
    if stats["components"] > 1:
        score -= 5
        issues.append({"level": "warn", "text": f"{stats['components']} separate bodies detected."})
    if not fits:
        score -= 10
        issues.append({"level": "warn", "text": f"Does not fit the {bed[0]:.0f}x{bed[1]:.0f}x{bed[2]:.0f} mm bed. Scale to <= {max_fit_scale * 100:.0f}%."})
    if overhang_ratio > 0.35:
        score -= 25
        issues.append({"level": "error", "text": f"{overhang_ratio * 100:.0f}% of the surface overhangs >45 deg - heavy supports required."})
    elif overhang_ratio > 0.15:
        score -= 14
        issues.append({"level": "warn", "text": f"{overhang_ratio * 100:.0f}% overhangs >45 deg - supports recommended."})
    elif overhang_ratio > 0.05:
        score -= 6
        issues.append({"level": "info", "text": f"{overhang_ratio * 100:.0f}% mild overhangs - small supports may help."})
    if ext.min() < 1.5:
        score -= 15
        issues.append({"level": "warn", "text": f"Thinnest dimension is {ext.min():.1f} mm - too thin to print reliably."})
    if stats["volume_mm3"] <= 0:
        score -= 40
        issues.append({"level": "error", "text": "Mesh encloses no volume."})
    if not issues:
        issues.append({"level": "ok", "text": "No printability problems detected."})

    score = int(max(0, min(100, round(score))))
    grade = "Excellent" if score >= 85 else "Good" if score >= 70 else "Needs work" if score >= 50 else "Poor"

    return {
        "score": score,
        "grade": grade,
        "issues": issues,
        "fits_bed": fits,
        "max_fit_scale": round(max_fit_scale, 3),
        "supports_recommended": bool(overhang_ratio > 0.08),
        "overhang_ratio": round(overhang_ratio, 4),
        "material": material.upper(),
        "infill_percent": int(infill_percent),
        "layer_height_mm": float(layer_height_mm),
        "volume_cm3": round(volume_cm3, 2),
        "surface_area_cm2": round(area_cm2, 2),
        "filament_g": round(grams, 1),
        "print_hours": round(hours, 2),
        "print_time_label": _fmt_time(hours),
        "cost": round(cost, 2),
        "price_per_kg": price_per_kg,
        "extents_mm": [round(float(v), 2) for v in ext],
        "bed_mm": [float(v) for v in bed_mm],
        "estimate_note": "Time/weight/cost are heuristic estimates (about +-25%); a slicer gives exact figures.",
    }

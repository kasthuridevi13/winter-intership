"""Mesh repair, scaling, orientation and export helpers (canonical frame: Z-up, mm)."""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Optional

import numpy as np
import trimesh

log = logging.getLogger("t2s.mesh")


def mesh_stats(mesh: trimesh.Trimesh) -> dict[str, Any]:
    try:
        bodies = int(mesh.body_count)
    except Exception:  # noqa: BLE001
        bodies = 1
    try:
        volume = float(abs(mesh.volume)) if mesh.is_watertight else float(abs(mesh.convex_hull.volume) * 0.6)
    except Exception:  # noqa: BLE001
        volume = 0.0
    return {
        "vertices": int(len(mesh.vertices)),
        "faces": int(len(mesh.faces)),
        "watertight": bool(mesh.is_watertight),
        "winding_consistent": bool(mesh.is_winding_consistent),
        "components": bodies,
        "volume_mm3": volume,
    }


def repair_mesh(mesh: trimesh.Trimesh, smooth: bool = False, target_faces: Optional[int] = None):
    """Automatic mesh repair. Returns (mesh, report)."""
    report: dict[str, Any] = {"before": mesh_stats(mesh), "steps": []}
    m = mesh.copy()
    original = mesh.copy()
    was_watertight = bool(original.is_watertight)

    m.merge_vertices()
    before = len(m.faces)
    m.update_faces(m.nondegenerate_faces())
    m.update_faces(m.unique_faces())
    m.remove_unreferenced_vertices()
    if len(m.faces) != before:
        report["steps"].append(f"Removed {before - len(m.faces)} degenerate/duplicate faces")

    parts = m.split(only_watertight=False)
    if len(parts) > 1:
        parts = sorted(parts, key=lambda p: len(p.faces), reverse=True)
        # keep every body that is at least 5% of the largest (low-poly assemblies like chairs survive)
        keep = [p for p in parts if len(p.faces) >= 0.05 * len(parts[0].faces)] or [parts[0]]
        dropped = len(parts) - len(keep)
        if dropped > 0:
            m = trimesh.util.concatenate(keep) if len(keep) > 1 else keep[0]
            report["steps"].append(f"Removed {dropped} floating fragments")

    if was_watertight and not m.is_watertight:
        # merging touching bodies created non-manifold edges; the input was fine, so keep it
        m = original
        report["steps"].append("Kept separate touching bodies (merge would break manifold edges)")
    trimesh.repair.fix_normals(m)
    if not m.is_watertight:
        trimesh.repair.fill_holes(m)
        trimesh.repair.fix_normals(m)
        report["steps"].append("Filled open holes" + (" (now watertight)" if m.is_watertight else " (some remain)"))
    if m.is_watertight and m.volume < 0:
        m.invert()
        report["steps"].append("Flipped inverted normals")

    if smooth:
        try:
            trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=0.53, iterations=8)
            report["steps"].append("Applied Taubin smoothing (volume preserving)")
        except Exception as exc:  # noqa: BLE001
            log.warning("smoothing failed: %s", exc)

    if target_faces and len(m.faces) > target_faces:
        try:
            m = m.simplify_quadric_decimation(face_count=int(target_faces))
            report["steps"].append(f"Decimated to ~{len(m.faces)} faces")
        except Exception as exc:  # noqa: BLE001
            report["steps"].append(f"Decimation skipped ({type(exc).__name__}); pip install fast-simplification")

    if not report["steps"]:
        report["steps"].append("Mesh was already clean")
    report["after"] = mesh_stats(m)
    return m, report


def extents(mesh: trimesh.Trimesh) -> np.ndarray:
    return np.asarray(mesh.bounds[1] - mesh.bounds[0], dtype=float)


def apply_size_rule(mesh: trimesh.Trimesh, rule: dict[str, Any]) -> float:
    """Scale in place according to a dimensions.estimate_size() rule. Returns the scale factor."""
    ext = extents(mesh)
    axis = rule["axis"]
    if axis == "height":
        current = ext[2]
    elif axis == "width":
        current = max(ext[0], ext[1])
    else:
        current = float(ext.max())
    factor = rule["value_mm"] / max(current, 1e-9)
    mesh.apply_scale(factor)
    return float(factor)


def ground(mesh: trimesh.Trimesh) -> trimesh.Trimesh:
    b = mesh.bounds
    mesh.apply_translation([-(b[0][0] + b[1][0]) / 2, -(b[0][1] + b[1][1]) / 2, -b[0][2]])
    return mesh


def to_y_up(mesh: trimesh.Trimesh) -> trimesh.Trimesh:
    """Z-up (print) -> Y-up (glTF / three.js)."""
    m = mesh.copy()
    m.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, [1, 0, 0]))
    return m


def export_all(display_mesh: trimesh.Trimesh, print_mesh: trimesh.Trimesh, out_dir: Path) -> dict[str, dict[str, Any]]:
    out_dir.mkdir(parents=True, exist_ok=True)
    files: dict[str, dict[str, Any]] = {}

    glb = trimesh.Scene(to_y_up(display_mesh)).export(file_type="glb")
    (out_dir / "model.glb").write_bytes(glb)

    display_mesh.export(out_dir / "model.obj", file_type="obj")
    print_mesh.export(out_dir / "model.stl", file_type="stl")

    for fmt in ("glb", "obj", "stl"):
        p = out_dir / f"model.{fmt}"
        files[fmt] = {"name": p.name, "bytes": p.stat().st_size}
    return files

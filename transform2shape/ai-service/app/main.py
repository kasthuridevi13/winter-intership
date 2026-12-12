"""Transform2Shape AI engine (FastAPI)."""
from __future__ import annotations

import json
import logging
import time
from typing import Any, List, Literal, Optional

import trimesh
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from .config import settings
from .pipeline import detection, dimensions, meshtools, printability, reconstruction, slicer, text3d
from .pipeline.imaging import load_image
from .pipeline.jobs import cleanup_old_jobs, delete_job, job_dir, job_file, new_job_id
from .security import require_api_key

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
log = logging.getLogger("t2s.api")

app = FastAPI(title="Transform2Shape AI Engine", version="1.0.0", docs_url=None, redoc_url=None)
MAX_FILE_BYTES = 12 * 1024 * 1024


@app.on_event("startup")
def _startup() -> None:
    removed = cleanup_old_jobs()
    if settings.api_key == "dev-ai-key-change-me":
        log.warning("AI_SERVICE_KEY is the default dev key - change it for any shared deployment")
    log.info("AI engine ready (cleaned %d old jobs). Backends: %s", removed, reconstruction.active_backends())


# ------------------------------------------------------------------ helpers
async def _read_images(files: List[UploadFile], limit: int = 4):
    if not files:
        raise HTTPException(400, "At least one image is required")
    images = []
    for f in files[:limit]:
        data = await f.read(MAX_FILE_BYTES + 1)
        if len(data) > MAX_FILE_BYTES:
            raise HTTPException(413, "Image too large")
        try:
            images.append(load_image(data))
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc
    return images


def _parse_bbox(raw: str) -> Optional[list[int]]:
    if not raw:
        return None
    try:
        vals = [int(float(v)) for v in raw.split(",")]
        return vals if len(vals) == 4 else None
    except ValueError:
        return None


def _save_raw(job_id: str, mesh: trimesh.Trimesh, meta: dict[str, Any]) -> None:
    d = job_dir(job_id, create=True)
    mesh.export(d / "raw.ply", file_type="ply")
    (d / "meta.json").write_text(json.dumps(meta), encoding="utf-8")


# ------------------------------------------------------------------ models
class PostprocessParams(BaseModel):
    label: str = "object"
    repair: bool = True
    smooth: bool = False
    target_faces: Optional[int] = Field(default=None, ge=1000, le=2_000_000)
    real_size_cm: Optional[float] = Field(default=None, gt=0, le=10_000)
    real_size_axis: Literal["height", "width"] = "height"
    target_height_mm: Optional[float] = Field(default=None, gt=0, le=100_000)
    material: Literal["PLA", "PETG", "ABS", "TPU"] = "PLA"
    infill_percent: int = Field(default=20, ge=5, le=100)
    layer_height_mm: float = Field(default=0.2, ge=0.05, le=0.6)
    price_per_kg: float = Field(default=1000.0, ge=0, le=100_000)
    bed_mm: List[float] = Field(default_factory=lambda: [220.0, 220.0, 250.0], min_length=3, max_length=3)
    auto_orient: bool = True


class PostprocessRequest(PostprocessParams):
    job_id: str


def _run_postprocess(job_id: str, p: PostprocessParams) -> dict[str, Any]:
    t0 = time.time()
    raw_path = job_file(job_id, "raw.ply")
    if not raw_path.exists():
        raise HTTPException(404, "Raw mesh not found for this job (expired?)")
    mesh = trimesh.load(raw_path, file_type="ply", process=False, force="mesh")

    repair_report: dict[str, Any] = {"enabled": p.repair, "steps": []}
    if p.repair:
        mesh, rep = meshtools.repair_mesh(mesh, smooth=p.smooth, target_faces=p.target_faces)
        repair_report.update(rep)
    else:
        repair_report["before"] = repair_report["after"] = meshtools.mesh_stats(mesh)

    rule = dimensions.estimate_size(p.label, p.real_size_cm, p.real_size_axis, p.target_height_mm)
    scale = meshtools.apply_size_rule(mesh, rule)
    meshtools.ground(mesh)

    if p.auto_orient:
        print_mesh, orient = printability.best_orientation(mesh)
    else:
        print_mesh = meshtools.ground(mesh.copy())
        orient = {"name": "Upright (as modelled)", "improved": False}
    analysis = printability.analyze(
        print_mesh, p.material, p.infill_percent, p.layer_height_mm, p.bed_mm, p.price_per_kg
    )

    files = meshtools.export_all(mesh, print_mesh, job_dir(job_id))
    ext = meshtools.extents(mesh)
    stats = meshtools.mesh_stats(mesh)

    return {
        "job_id": job_id,
        "label": p.label,
        "files": files,
        "mesh": {**stats, "extents_mm": [round(float(v), 2) for v in ext]},
        "repair": repair_report,
        "dimensions": {
            "method": rule["method"], "axis": rule["axis"], "confidence": rule["confidence"],
            "note": rule["note"], "target_mm": round(rule["value_mm"], 2), "scale_factor": round(scale, 6),
            "width_mm": round(float(max(ext[0], ext[1])), 2), "height_mm": round(float(ext[2]), 2),
            "depth_mm": round(float(min(ext[0], ext[1])), 2),
        },
        "orientation": orient,
        "printability": analysis,
        "timing_s": round(time.time() - t0, 2),
    }


# ------------------------------------------------------------------ endpoints
@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "backends": reconstruction.active_backends(),
        "yolo": detection.yolo_available(),
        "text2img": settings.enable_text2img,
        "slicer": slicer.slicer_available(),
    }


@app.post("/v1/detect", dependencies=[Depends(require_api_key)])
async def detect(images: List[UploadFile] = File(...), hint: str = Form("")) -> dict[str, Any]:
    imgs = await _read_images(images, limit=1)
    return detection.detect_object(imgs[0], hint)


@app.post("/v1/reconstruct", dependencies=[Depends(require_api_key)])
async def reconstruct(
    images: List[UploadFile] = File(...),
    quality: Literal["low", "medium", "high"] = Form("medium"),
    backend: Literal["auto", "triposr", "fallback"] = Form("auto"),
    bbox: str = Form(""),
    label: str = Form("object"),
) -> dict[str, Any]:
    imgs = await _read_images(images)
    t0 = time.time()
    try:
        result = reconstruction.reconstruct(imgs, _parse_bbox(bbox), quality, backend)
    except Exception as exc:  # noqa: BLE001
        log.exception("reconstruction failed")
        raise HTTPException(500, f"Reconstruction failed: {exc}") from exc
    job_id = new_job_id()
    _save_raw(job_id, result.mesh, {"backend": result.backend, "label": label})
    return {
        "job_id": job_id, "backend": result.backend, "notes": result.notes,
        "vertices": int(len(result.mesh.vertices)), "faces": int(len(result.mesh.faces)),
        "timing_s": round(time.time() - t0, 2),
    }


@app.post("/v1/text", dependencies=[Depends(require_api_key)])
def text_to_3d(
    prompt: str = Form(..., min_length=2, max_length=300),
    quality: Literal["low", "medium", "high"] = Form("medium"),
) -> dict[str, Any]:
    t0 = time.time()
    try:
        result, label, _img = text3d.generate_from_text(prompt, quality)
    except Exception as exc:  # noqa: BLE001
        log.exception("text-to-3d failed")
        raise HTTPException(500, f"Text-to-3D failed: {exc}") from exc
    job_id = new_job_id()
    _save_raw(job_id, result.mesh, {"backend": result.backend, "label": label, "prompt": prompt})
    return {
        "job_id": job_id, "backend": result.backend, "label": label, "notes": result.notes,
        "vertices": int(len(result.mesh.vertices)), "faces": int(len(result.mesh.faces)),
        "timing_s": round(time.time() - t0, 2),
    }


@app.post("/v1/postprocess", dependencies=[Depends(require_api_key)])
def postprocess(req: PostprocessRequest) -> dict[str, Any]:
    try:
        return _run_postprocess(req.job_id, PostprocessParams(**req.model_dump(exclude={"job_id"})))
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc


@app.post("/v1/postprocess/upload", dependencies=[Depends(require_api_key)])
async def postprocess_upload(raw: UploadFile = File(...), params: str = Form("{}")) -> dict[str, Any]:
    """Re-run repair/scale/analysis on a previously generated raw mesh (used for resizing + new material)."""
    data = await raw.read(80 * 1024 * 1024 + 1)
    if len(data) > 80 * 1024 * 1024:
        raise HTTPException(413, "Mesh too large")
    try:
        p = PostprocessParams(**json.loads(params))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(400, f"Invalid params: {exc}") from exc
    job_id = new_job_id()
    d = job_dir(job_id, create=True)
    (d / "raw.ply").write_bytes(data)
    try:
        return _run_postprocess(job_id, p)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc


@app.post("/v1/slice/{job_id}", dependencies=[Depends(require_api_key)])
def slice_job(job_id: str, layer_height: float = Form(0.2), infill_percent: int = Form(20)) -> dict[str, Any]:
    try:
        stl = job_file(job_id, "model.stl")
        out = job_dir(job_id) / "model.gcode"
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    if not stl.exists():
        raise HTTPException(404, "STL not found")
    try:
        slicer.slice_stl(stl, out, layer_height, infill_percent)
    except slicer.SlicerUnavailable as exc:
        raise HTTPException(501, str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(500, str(exc)) from exc
    return {"job_id": job_id, "file": {"name": "model.gcode", "bytes": out.stat().st_size}}


@app.get("/v1/files/{job_id}/{filename}", dependencies=[Depends(require_api_key)])
def get_file(job_id: str, filename: str):
    try:
        path = job_file(job_id, filename)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    if not path.exists():
        raise HTTPException(404, "File not found")
    return FileResponse(path, filename=filename)


@app.delete("/v1/jobs/{job_id}", dependencies=[Depends(require_api_key)])
def remove_job(job_id: str) -> dict[str, bool]:
    try:
        delete_job(job_id)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    return {"deleted": True}

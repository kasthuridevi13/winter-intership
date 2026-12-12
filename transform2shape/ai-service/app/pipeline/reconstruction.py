"""3D reconstruction backends.

* TripoSRBackend  - real single-image AI reconstruction (needs torch + the TripoSR repo).
* ReliefBackend   - dependency-light 2.5D "inflated relief" fallback so the app ALWAYS
                    produces a watertight, coloured, printable mesh (also used on machines
                    without a GPU, for demos and for CI).

Canonical mesh frame everywhere: Z-up (print convention), object front faces -Y.
"""
from __future__ import annotations

import logging
import sys
import threading
from dataclasses import dataclass, field
from typing import Optional, Sequence

import cv2
import numpy as np
import trimesh
from PIL import Image

from ..config import settings
from .imaging import has_useful_alpha, rgb_array
from .segmentation import foreground_mask, mask_bbox

log = logging.getLogger("t2s.recon")
GPU_LOCK = threading.Lock()

GRID_BY_QUALITY = {"low": 96, "medium": 160, "high": 240}
TRIPOSR_RES_BY_QUALITY = {"low": 128, "medium": 256, "high": 320}


@dataclass
class ReconResult:
    mesh: trimesh.Trimesh
    backend: str
    notes: list[str] = field(default_factory=list)


# --------------------------------------------------------------------------- relief
def _build_relief(
    rgb: np.ndarray,
    mask: np.ndarray,
    grid: int,
    depth_ratio: float = 0.34,
    back_ratio: float = 0.5,
    detail: float = 0.10,
) -> trimesh.Trimesh:
    x0, y0, x1, y1 = mask_bbox(mask, pad=2)
    rgb, mask = rgb[y0 : y1 + 1, x0 : x1 + 1], mask[y0 : y1 + 1, x0 : x1 + 1]
    h, w = mask.shape
    scale = grid / float(max(h, w))
    nh, nw = max(12, int(round(h * scale))), max(12, int(round(w * scale)))
    rgb_s = cv2.resize(rgb, (nw, nh), interpolation=cv2.INTER_AREA)
    mask_s = cv2.resize(mask.astype(np.uint8), (nw, nh), interpolation=cv2.INTER_NEAREST).astype(bool)

    dist = cv2.distanceTransform(np.pad(mask_s, 1).astype(np.uint8), cv2.DIST_L2, 3)[1:-1, 1:-1]
    dn = dist / max(float(dist.max()), 1e-6)
    profile = 0.05 + 0.95 * np.sqrt(dn)  # balloon / inflated profile
    profile = np.where(mask_s, profile, 0.0)

    sigma = max(1.0, grid / 70.0)
    num = cv2.GaussianBlur(profile.astype(np.float32), (0, 0), sigma)
    den = cv2.GaussianBlur(mask_s.astype(np.float32), (0, 0), sigma)
    profile = np.where(mask_s, num / np.maximum(den, 1e-4), 0.0)

    gray = cv2.cvtColor(rgb_s, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255.0
    gray = cv2.GaussianBlur(gray, (0, 0), 1.2)
    profile = profile * (1.0 - detail + detail * gray)

    depth_units = depth_ratio * max(nw, nh)
    front = profile * depth_units
    back = profile * depth_units * back_ratio

    idx = -np.ones(mask_s.shape, dtype=np.int64)
    rows, cols = np.nonzero(mask_s)
    n = len(rows)
    idx[rows, cols] = np.arange(n)

    x = cols.astype(np.float64)
    z = (nh - 1 - rows).astype(np.float64)
    v_front = np.stack([x, -front[rows, cols], z], axis=1)
    v_back = np.stack([x, back[rows, cols], z], axis=1)

    a, b = idx[:-1, :-1], idx[:-1, 1:]
    c, d = idx[1:, :-1], idx[1:, 1:]
    ok = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0)
    a, b, c, d = a[ok], b[ok], c[ok], d[ok]
    f_front = np.concatenate([np.stack([a, c, b], 1), np.stack([b, c, d], 1)])
    f_back = np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)]) + n

    # side walls from boundary edges of the front surface
    e = np.concatenate([f_front[:, [0, 1]], f_front[:, [1, 2]], f_front[:, [2, 0]]])
    srt = np.sort(e, axis=1)
    _, inv, counts = np.unique(srt, axis=0, return_inverse=True, return_counts=True)
    boundary = e[counts[inv.ravel()] == 1]
    u, v = boundary[:, 0], boundary[:, 1]
    walls = np.concatenate([np.stack([v, u, u + n], 1), np.stack([v, u + n, v + n], 1)])

    vertices = np.concatenate([v_front, v_back])
    faces = np.concatenate([f_front, f_back, walls])

    col = rgb_s[rows, cols].astype(np.float32)
    col_back = np.clip(col * 0.82 + 8, 0, 255)
    colors = np.concatenate([col, col_back]).astype(np.uint8)
    colors = np.concatenate([colors, np.full((len(colors), 1), 255, np.uint8)], axis=1)

    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    mesh.visual = trimesh.visual.ColorVisuals(mesh=mesh, vertex_colors=colors)
    return mesh


class ReliefBackend:
    name = "relief-2.5d"

    def reconstruct(
        self,
        images: Sequence[Image.Image],
        bbox: Optional[Sequence[int]],
        quality: str,
    ) -> ReconResult:
        notes: list[str] = []
        grid = GRID_BY_QUALITY.get(quality, 160)
        front = images[0]
        rgb = rgb_array(front)
        alpha = np.asarray(front.getchannel("A")) if has_useful_alpha(front) else None
        mask = foreground_mask(rgb, bbox=bbox, alpha=alpha)

        depth_ratio = 0.34
        if len(images) >= 2:
            try:
                side = images[1]
                s_rgb = rgb_array(side)
                s_alpha = np.asarray(side.getchannel("A")) if has_useful_alpha(side) else None
                s_mask = foreground_mask(s_rgb, alpha=s_alpha)
                fx0, fy0, fx1, fy1 = mask_bbox(mask)
                sx0, sy0, sx1, sy1 = mask_bbox(s_mask)
                f_h, f_w = max(1, fy1 - fy0), max(1, fx1 - fx0)
                s_h, s_w = max(1, sy1 - sy0), max(1, sx1 - sx0)
                depth_world = s_w * (f_h / s_h)  # side view width, rescaled to front-view height
                total = depth_world / max(f_h, f_w)
                if 0.08 < total < 2.0:
                    depth_ratio = float(total / 1.5)  # thickness = depth_units * (1 + back_ratio)
                    notes.append("Multi-view fusion: depth taken from the silhouette of view #2.")
            except Exception as exc:  # noqa: BLE001
                notes.append(f"Second view ignored ({exc}).")
            if len(images) > 2:
                notes.append("Views beyond #2 are used by the TripoSR backend only.")

        mesh = _build_relief(rgb, mask, grid=grid, depth_ratio=depth_ratio)
        notes.append("2.5D relief reconstruction (install TripoSR for full AI geometry).")
        return ReconResult(mesh=mesh, backend=self.name, notes=notes)


# --------------------------------------------------------------------------- TripoSR
class TripoSRBackend:
    name = "triposr"

    def __init__(self) -> None:
        self._model = None
        self._device = None
        self._rembg = None
        self._import_error: Optional[str] = None
        self._checked = False

    def available(self) -> bool:
        if self._checked:
            return self._import_error is None
        self._checked = True
        try:
            if settings.triposr_dir.exists() and str(settings.triposr_dir) not in sys.path:
                sys.path.insert(0, str(settings.triposr_dir))
            import torch  # noqa: F401
            from tsr.system import TSR  # type: ignore  # noqa: F401
        except Exception as exc:  # noqa: BLE001
            self._import_error = str(exc)
            log.info("TripoSR not available: %s", exc)
        return self._import_error is None

    def _load(self):
        if self._model is not None:
            return
        import torch
        from tsr.system import TSR  # type: ignore

        device = settings.device
        if device == "auto":
            device = "cuda" if torch.cuda.is_available() else "cpu"
        self._device = device
        model = TSR.from_pretrained(
            "stabilityai/TripoSR", config_name="config.yaml", weight_name="model.ckpt"
        )
        model.renderer.set_chunk_size(8192)
        model.to(device)
        self._model = model
        if settings.enable_rembg:
            try:
                import rembg  # type: ignore

                self._rembg = rembg.new_session()
            except Exception as exc:  # noqa: BLE001
                log.warning("rembg unavailable (%s); using GrabCut for background removal", exc)

    def _preprocess(self, img: Image.Image, bbox) -> Image.Image:
        rgb = rgb_array(img)
        if self._rembg is not None:
            from tsr.utils import remove_background, resize_foreground  # type: ignore

            fg = remove_background(img.convert("RGB"), self._rembg)
            fg = resize_foreground(fg, 0.85)
        else:
            alpha = np.asarray(img.getchannel("A")) if has_useful_alpha(img) else None
            mask = foreground_mask(rgb, bbox=bbox, alpha=alpha)
            x0, y0, x1, y1 = mask_bbox(mask, pad=4)
            crop = rgb[y0 : y1 + 1, x0 : x1 + 1].astype(np.float32) / 255.0
            m = mask[y0 : y1 + 1, x0 : x1 + 1].astype(np.float32)[..., None]
            side = int(max(crop.shape[:2]) / 0.85)
            canvas = np.full((side, side, 3), 0.5, np.float32)
            oy, ox = (side - crop.shape[0]) // 2, (side - crop.shape[1]) // 2
            canvas[oy : oy + crop.shape[0], ox : ox + crop.shape[1]] = crop * m + 0.5 * (1 - m)
            return Image.fromarray((canvas * 255).astype(np.uint8))
        arr = np.asarray(fg).astype(np.float32) / 255.0
        arr = arr[:, :, :3] * arr[:, :, 3:4] + (1 - arr[:, :, 3:4]) * 0.5
        return Image.fromarray((arr * 255).astype(np.uint8))

    def reconstruct(
        self,
        images: Sequence[Image.Image],
        bbox: Optional[Sequence[int]],
        quality: str,
    ) -> ReconResult:
        import torch

        self._load()
        res = TRIPOSR_RES_BY_QUALITY.get(quality, 256)
        candidates: list[tuple[float, trimesh.Trimesh]] = []
        notes: list[str] = []
        with GPU_LOCK:
            for i, img in enumerate(images[:4]):
                try:
                    proc = self._preprocess(img, bbox if i == 0 else None)
                    with torch.no_grad():
                        codes = self._model([proc], device=self._device)
                    mesh = self._model.extract_mesh(codes, True, resolution=res)[0]
                    if settings.triposr_y_up:
                        mesh.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))
                    score = _mesh_quality(mesh)
                    candidates.append((score, mesh))
                except Exception as exc:  # noqa: BLE001
                    notes.append(f"View #{i + 1} failed: {exc}")
        if not candidates:
            raise RuntimeError("TripoSR produced no mesh: " + "; ".join(notes))
        candidates.sort(key=lambda t: t[0], reverse=True)
        if len(images) > 1:
            notes.append(f"Multi-view: reconstructed {len(candidates)} views and kept the cleanest mesh.")
        notes.append(f"TripoSR reconstruction on {self._device} at marching-cubes resolution {res}.")
        return ReconResult(mesh=candidates[0][1], backend=self.name, notes=notes)


def _mesh_quality(mesh: trimesh.Trimesh) -> float:
    score = 0.0
    try:
        score += 50.0 if mesh.is_watertight else 0.0
        score += min(30.0, len(mesh.faces) / 2000.0)
        score += 20.0 * min(1.0, abs(mesh.volume) / max(mesh.bounding_box.volume, 1e-9))
    except Exception:  # noqa: BLE001
        pass
    return score


# --------------------------------------------------------------------------- orchestrator
_triposr = TripoSRBackend()
_relief = ReliefBackend()


class _Tripo3DBackend:
    BASE_URL = "https://api.tripo3d.ai/v2/openapi"

    def available(self) -> bool:
        return bool(settings.tripo3d_api_key.strip())

    def reconstruct(
        self,
        images: Sequence[Image.Image],
        bbox: Optional[Sequence[int]],
        quality: str,
    ) -> ReconResult:
        import io
        import time
        import httpx

        key = settings.tripo3d_api_key.strip()
        headers = {"Authorization": f"Bearer {key}"}
        img = images[0].crop(bbox) if bbox else images[0]
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="PNG")
        buf.seek(0)

        with httpx.Client(timeout=120.0) as client:
            up = client.post(
                f"{self.BASE_URL}/upload",
                headers=headers,
                files={"file": ("input.png", buf.getvalue(), "image/png")},
            )
            up.raise_for_status()
            token = up.json()["data"]["image_token"]

            task_res = client.post(
                f"{self.BASE_URL}/task",
                headers={**headers, "Content-Type": "application/json"},
                json={"type": "image_to_model", "file": {"type": "png", "file_token": token}},
            )
            task_res.raise_for_status()
            task_id = task_res.json()["data"]["task_id"]

            model_url = None
            for _ in range(90):
                time.sleep(2.0)
                poll = client.get(f"{self.BASE_URL}/task/{task_id}", headers=headers)
                poll.raise_for_status()
                data = poll.json()["data"]
                status = data.get("status")
                if status == "success":
                    out = data.get("output") or {}
                    model_url = out.get("pbr_model") or out.get("model")
                    break
                if status in ("failed", "cancelled", "unknown"):
                    raise RuntimeError(f"Tripo3D task {status}: {data}")

            if not model_url:
                raise RuntimeError("Tripo3D timed out waiting for 3D model")

            glb_res = client.get(model_url)
            glb_res.raise_for_status()
            loaded = trimesh.load(io.BytesIO(glb_res.content), file_type="glb")
            if isinstance(loaded, trimesh.Scene):
                mesh = trimesh.util.concatenate(
                    [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
                )
            else:
                mesh = loaded

        # Hunyuan3D-2 outputs Y-up; rotate +90° around X so it stands upright in Z-up print frame
        mesh.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))

        return ReconResult(
            mesh=mesh,
            backend="tripo3d",
            notes=["Generated with Tripo3D cloud API."],
        )


class _MeshyBackend:
    BASE_URL = "https://api.meshy.ai/openapi/v1/image-to-3d"

    def available(self) -> bool:
        return bool(settings.meshy_api_key.strip())

    def reconstruct(
        self,
        images: Sequence[Image.Image],
        bbox: Optional[Sequence[int]],
        quality: str,
    ) -> ReconResult:
        import base64
        import io
        import time
        import httpx

        key = settings.meshy_api_key.strip()
        headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
        img = images[0].crop(bbox) if bbox else images[0]
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="PNG")
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        data_uri = f"data:image/png;base64,{b64}"

        with httpx.Client(timeout=120.0) as client:
            res = client.post(
                self.BASE_URL,
                headers=headers,
                json={"image_url": data_uri, "enable_pbr": True},
            )
            res.raise_for_status()
            task_id = res.json()["result"]

            model_url = None
            for _ in range(90):
                time.sleep(3.0)
                poll = client.get(f"{self.BASE_URL}/{task_id}", headers=headers)
                poll.raise_for_status()
                data = poll.json()
                status = data.get("status")
                if status == "SUCCEEDED":
                    model_url = (data.get("model_urls") or {}).get("glb")
                    break
                if status in ("FAILED", "EXPIRED"):
                    raise RuntimeError(f"Meshy task {status}: {data}")

            if not model_url:
                raise RuntimeError("Meshy timed out waiting for 3D model")

            glb_res = client.get(model_url)
            glb_res.raise_for_status()
            loaded = trimesh.load(io.BytesIO(glb_res.content), file_type="glb")
            if isinstance(loaded, trimesh.Scene):
                mesh = trimesh.util.concatenate(
                    [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
                )
            else:
                mesh = loaded

        # Hunyuan3D-2 outputs Y-up; rotate +90° around X so it stands upright in Z-up print frame
        mesh.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))

        return ReconResult(
            mesh=mesh,
            backend="meshy",
            notes=["Generated with Meshy cloud API."],
        )


class _Hunyuan3DBackend:
    SPACE = "tencent/Hunyuan3D-2"

    def available(self) -> bool:
        try:
            import gradio_client  # noqa: F401
            return True
        except ImportError:
            return False

    def reconstruct(
        self,
        images: Sequence[Image.Image],
        bbox: Optional[Sequence[int]],
        quality: str,
    ) -> ReconResult:
        import os
        import tempfile
        from gradio_client import Client, handle_file

        img = images[0].crop(bbox) if bbox else images[0]
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            img.convert("RGB").save(tmp.name, format="PNG")
            tmp_path = tmp.name

        try:
            client = Client(self.SPACE)
            result = client.predict(
                image=handle_file(tmp_path),
                api_name="/shape_generation",
            )
            glb_path = result[0] if isinstance(result, (list, tuple)) else result
            if isinstance(glb_path, dict):
                glb_path = glb_path.get("value") or glb_path.get("path")
            loaded = trimesh.load(glb_path, file_type="glb")
            if isinstance(loaded, trimesh.Scene):
                mesh = trimesh.util.concatenate(
                    [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
                )
            else:
                mesh = loaded
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

        # Hunyuan3D-2 outputs Y-up; rotate +90° around X so it stands upright in Z-up print frame
        mesh.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))

        return ReconResult(
            mesh=mesh,
            backend="hunyuan3d-2",
            notes=["Generated with Hunyuan3D-2 (Hugging Face Space)."],
        )


class _ColabBackend:
    def available(self) -> bool:
        return bool(settings.colab_3d_url)

    def reconstruct(
        self,
        images: Sequence[Image.Image],
        bbox: Optional[Sequence[int]],
        quality: str,
    ) -> ReconResult:
        import io
        import httpx

        img = images[0].crop(bbox) if bbox else images[0]
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="PNG")
        buf.seek(0)

        with httpx.Client(timeout=180.0) as client:
            res = client.post(
                f"{settings.colab_3d_url}/reconstruct",
                files={"file": ("input.png", buf.getvalue(), "image/png")},
            )
            res.raise_for_status()
            loaded = trimesh.load(io.BytesIO(res.content), file_type="glb")
            if isinstance(loaded, trimesh.Scene):
                mesh = trimesh.util.concatenate(
                    [g for g in loaded.geometry.values() if isinstance(g, trimesh.Trimesh)]
                )
            else:
                mesh = loaded

        return ReconResult(
            mesh=mesh,
            backend="colab-gpu",
            notes=["Generated with Google Colab T4 GPU (TripoSR)."],
        )


_colab = _ColabBackend()
_hunyuan3d = _Hunyuan3DBackend()
_meshy = _MeshyBackend()
_tripo3d = _Tripo3DBackend()


def active_backends() -> dict[str, bool]:
    return {
        "colab": _colab.available(),
        "hunyuan3d": _hunyuan3d.available(),
        "meshy": _meshy.available(),
        "tripo3d": _tripo3d.available(),
        "triposr": _triposr.available(),
        "relief": True,
    }


def reconstruct(
    images: Sequence[Image.Image],
    bbox: Optional[Sequence[int]] = None,
    quality: str = "medium",
    backend: str = "auto",
) -> ReconResult:
    pref = (backend if backend != "auto" else settings.backend) or "auto"
    if pref == "colab":
        if not _colab.available():
            raise RuntimeError("Colab GPU service is not configured. Set COLAB_3D_URL in ai-service/.env.")
        return _colab.reconstruct(images, bbox, quality)
    if pref == "auto" and _colab.available():
        try:
            return _colab.reconstruct(images, bbox, quality)
        except Exception as exc:  # noqa: BLE001
            log.exception("Colab GPU failed, falling back")
            result = _relief.reconstruct(images, bbox, quality)
            result.notes.insert(0, f"Colab GPU failed ({exc}); used fallback.")
            return result
    if pref in ("auto", "meshy") and _meshy.available():
        try:
            return _meshy.reconstruct(images, bbox, quality)
        except Exception as exc:  # noqa: BLE001
            log.exception("Meshy failed, falling back to relief backend")
            result = _relief.reconstruct(images, bbox, quality)
            result.notes.insert(0, f"Meshy failed ({exc}); used fallback.")
            return result
    if pref in ("auto", "tripo3d") and _tripo3d.available():
        try:
            return _tripo3d.reconstruct(images, bbox, quality)
        except Exception as exc:  # noqa: BLE001
            log.exception("Tripo3D failed, falling back to relief backend")
            result = _relief.reconstruct(images, bbox, quality)
            result.notes.insert(0, f"Tripo3D failed ({exc}); used fallback.")
            return result
    if pref in ("auto", "triposr") and _triposr.available():
        try:
            return _triposr.reconstruct(images, bbox, quality)
        except Exception as exc:  # noqa: BLE001
            log.exception("TripoSR failed, falling back to relief backend")
            result = _relief.reconstruct(images, bbox, quality)
            result.notes.insert(0, f"TripoSR failed ({exc}); used fallback.")
            return result
    if pref in ("auto", "hunyuan3d") and _hunyuan3d.available():
        try:
            return _hunyuan3d.reconstruct(images, bbox, quality)
        except Exception as exc:  # noqa: BLE001
            log.exception("Hunyuan3D-2 failed, falling back to relief backend")
            result = _relief.reconstruct(images, bbox, quality)
            result.notes.insert(0, f"Hunyuan3D-2 failed ({exc}); used fallback.")
            return result
    result = _relief.reconstruct(images, bbox, quality)
    if pref == "triposr":
        result.notes.insert(0, "TripoSR requested but not installed; used fallback.")
    return result

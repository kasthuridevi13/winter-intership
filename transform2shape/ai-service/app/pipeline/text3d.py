"""Text-to-3D.

* If `diffusers` + torch are installed and ENABLE_TEXT2IMG=true: text -> image (SDXL-Turbo)
  -> single-image reconstruction (TripoSR). This is the production path.
* Otherwise a procedural generator builds recognisable parametric primitives from keywords.
"""
from __future__ import annotations

import logging
import re
from typing import Optional

import numpy as np
import trimesh
from PIL import Image

from ..config import settings
from . import reconstruction as recon

log = logging.getLogger("t2s.text3d")

COLORS = {
    "burgundy": (128, 24, 48), "maroon": (110, 20, 40), "red": (200, 40, 50), "crimson": (190, 30, 60),
    "pink": (235, 130, 170), "orange": (240, 140, 40), "yellow": (240, 210, 60), "gold": (214, 175, 80),
    "green": (60, 160, 90), "teal": (30, 140, 140), "blue": (50, 100, 210), "navy": (25, 40, 110),
    "purple": (120, 70, 180), "white": (240, 238, 232), "black": (30, 30, 34), "gray": (140, 140, 146),
    "grey": (140, 140, 146), "silver": (190, 192, 200), "brown": (120, 80, 50), "wood": (150, 105, 65),
}
DEFAULT_COLOR = (196, 160, 150)


def _paint(mesh: trimesh.Trimesh, rgb: tuple[int, int, int], shade: float = 1.0) -> trimesh.Trimesh:
    c = np.clip(np.array(rgb, dtype=float) * shade, 0, 255).astype(np.uint8)
    mesh.visual = trimesh.visual.ColorVisuals(
        mesh=mesh, vertex_colors=np.tile(np.append(c, 255), (len(mesh.vertices), 1))
    )
    return mesh


def _lathe(profile: list[tuple[float, float]], sections: int = 64) -> trimesh.Trimesh:
    return trimesh.creation.revolve(np.array(profile, dtype=float), sections=sections)


def _at(mesh: trimesh.Trimesh, x=0.0, y=0.0, z=0.0) -> trimesh.Trimesh:
    mesh.apply_translation([x, y, z])
    return mesh


def _vase(c):
    outer = [(0, 0), (32, 0), (40, 8), (50, 40), (42, 80), (26, 100), (28, 115), (34, 126)]
    inner = [(30, 126), (24, 115), (22, 100), (36, 80), (44, 40), (34, 14), (0, 14)]
    return _paint(_lathe(outer + inner), c)


def _bottle(c):
    prof = [(0, 0), (30, 0), (34, 6), (34, 110), (26, 140), (12, 150), (12, 180), (14, 184), (14, 190), (0, 190)]
    return _paint(_lathe(prof), c)


def _cup(c):
    body = _lathe([(0, 0), (34, 0), (38, 6), (42, 80), (38, 80), (34, 12), (0, 12)])
    ring = trimesh.creation.torus(major_radius=22, minor_radius=6, major_sections=40, minor_sections=16)
    ring.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))
    ring = _at(ring, x=48, z=42)
    return _paint(trimesh.util.concatenate([_paint(body, c), _paint(ring, c, 0.9)]), c)


def _sphere(c):
    return _paint(_at(trimesh.creation.icosphere(subdivisions=4, radius=50), z=50), c)


def _cube(c):
    return _paint(_at(trimesh.creation.box(extents=(80, 80, 80)), z=40), c)


def _cylinder(c):
    return _paint(_at(trimesh.creation.cylinder(radius=35, height=90, sections=64), z=45), c)


def _cone(c):
    return _paint(trimesh.creation.cone(radius=45, height=100, sections=64), c)


def _pyramid(c):
    return _paint(trimesh.creation.cone(radius=55, height=80, sections=4), c)


def _torus(c):
    t = trimesh.creation.torus(major_radius=40, minor_radius=14, major_sections=64, minor_sections=28)
    return _paint(_at(t, z=14), c)


def _chair(c):
    parts = [_at(trimesh.creation.box(extents=(50, 50, 6)), z=45)]
    for sx in (-22, 22):
        for sy in (-22, 22):
            parts.append(_at(trimesh.creation.box(extents=(5, 5, 44)), x=sx, y=sy, z=22))
    parts.append(_at(trimesh.creation.box(extents=(46, 5, 50)), y=21, z=71))
    return _paint(trimesh.util.concatenate(parts), c)


def _table(c):
    parts = [_at(trimesh.creation.box(extents=(110, 70, 6)), z=72)]
    for sx in (-48, 48):
        for sy in (-28, 28):
            parts.append(_at(trimesh.creation.box(extents=(7, 7, 72)), x=sx, y=sy, z=36))
    return _paint(trimesh.util.concatenate(parts), c)


def _house(c):
    base = _at(trimesh.creation.box(extents=(80, 60, 50)), z=25)
    roof = _at(trimesh.creation.cone(radius=52, height=40, sections=4), z=50)
    roof.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 4, [0, 0, 1], point=[0, 0, 50]))
    door = _at(trimesh.creation.box(extents=(14, 2, 28)), y=-31, z=14)
    return trimesh.util.concatenate([_paint(base, c), _paint(roof, (150, 60, 55)), _paint(door, (90, 60, 40))])


def _rocket(c):
    body = _at(trimesh.creation.cylinder(radius=18, height=90, sections=48), z=60)
    nose = _at(trimesh.creation.cone(radius=17.5, height=36, sections=48), z=104)
    parts = [_paint(body, c), _paint(nose, (200, 40, 50))]
    for ang in (0, 120, 240):
        fin = trimesh.creation.box(extents=(4, 26, 30))
        fin = _at(fin, y=22, z=32)
        fin.apply_transform(trimesh.transformations.rotation_matrix(np.radians(ang), [0, 0, 1]))
        parts.append(_paint(fin, (200, 40, 50)))
    return trimesh.util.concatenate(parts)


def _tree(c):
    trunk = _at(trimesh.creation.cylinder(radius=7, height=40, sections=24), z=20)
    leaves = [
        _at(trimesh.creation.cone(radius=36, height=50, sections=32), z=35),
        _at(trimesh.creation.cone(radius=28, height=46, sections=32), z=62),
        _at(trimesh.creation.cone(radius=20, height=40, sections=32), z=86),
    ]
    return trimesh.util.concatenate([_paint(trunk, (110, 75, 45))] + [_paint(l, (50, 130, 70)) for l in leaves])


def _blob(c):
    m = trimesh.creation.icosphere(subdivisions=4, radius=45)
    rng = np.random.default_rng(7)
    noise = rng.normal(size=(8, 3))
    for i, v in enumerate(m.vertices):
        n = v / np.linalg.norm(v)
        m.vertices[i] = v * (1 + 0.18 * np.sin(3 * n[0] + noise[0, 0]) * np.cos(2 * n[1] + noise[1, 1]) + 0.1 * n[2])
    return _paint(_at(m, z=48), c)


SHAPES = [
    (("vase", "urn", "pot"), _vase), (("bottle", "flask"), _bottle), (("cup", "mug", "tea"), _cup),
    (("sphere", "ball", "globe", "orb"), _sphere), (("cube", "box", "block", "dice"), _cube),
    (("cylinder", "can", "pillar", "column"), _cylinder), (("pyramid",), _pyramid), (("cone", "hat"), _cone),
    (("torus", "donut", "doughnut", "ring", "bagel"), _torus), (("chair", "stool", "seat"), _chair),
    (("table", "desk"), _table), (("house", "home", "hut", "cabin"), _house),
    (("rocket", "spaceship", "missile"), _rocket), (("tree", "pine", "plant"), _tree),
]


def procedural_from_prompt(prompt: str) -> tuple[trimesh.Trimesh, str, list[str]]:
    words = re.findall(r"[a-z]+", prompt.lower())
    color = next((COLORS[w] for w in words if w in COLORS), DEFAULT_COLOR)
    for keys, fn in SHAPES:
        hit = next((w for w in words if w in keys), None)
        if hit:
            return fn(color), hit, [f"Procedural generator matched keyword '{hit}'."]
    return _blob(color), "sculpture", ["No known keyword - generated an abstract sculpture."]


_t2i = None


def _text_to_image(prompt: str) -> Optional[Image.Image]:
    global _t2i
    if not settings.enable_text2img:
        import io
        from urllib.parse import quote
        import httpx

        styled = f"{prompt.strip()}, 3d product render, isolated on clean white background, studio lighting"
        try:
            url = f"https://image.pollinations.ai/prompt/{quote(styled)}?width=768&height=768&nologo=true"
            with httpx.Client(timeout=45.0, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0"}) as client:
                res = client.get(url)
                res.raise_for_status()
                return Image.open(io.BytesIO(res.content)).convert("RGB")
        except Exception as exc:  # noqa: BLE001
            log.warning("Pollinations text-to-image failed (%s); trying HF FLUX", exc)
        try:
            from gradio_client import Client

            c = Client("black-forest-labs/FLUX.1-schnell")
            res = c.predict(prompt=styled, seed=0, randomize_seed=True, width=768, height=768, num_inference_steps=4, api_name="/infer")
            img_path = res[0] if isinstance(res, (list, tuple)) else res
            return Image.open(img_path).convert("RGB")
        except Exception as exc:  # noqa: BLE001
            log.warning("HF FLUX text-to-image failed (%s); falling back to procedural", exc)
            return None
    try:
        import torch
        from diffusers import AutoPipelineForText2Image  # type: ignore

        if _t2i is None:
            dev = "cuda" if torch.cuda.is_available() else "cpu"
            dtype = torch.float16 if dev == "cuda" else torch.float32
            _t2i = AutoPipelineForText2Image.from_pretrained(settings.text2img_model, torch_dtype=dtype).to(dev)
        full = f"{prompt}, single object, centered, plain white background, studio lighting, product photo"
        return _t2i(prompt=full, num_inference_steps=4, guidance_scale=0.0).images[0]
    except Exception as exc:  # noqa: BLE001
        log.warning("text-to-image unavailable: %s", exc)
        return None


def generate_from_text(prompt: str, quality: str = "medium") -> tuple[recon.ReconResult, str, Optional[Image.Image]]:
    image = _text_to_image(prompt)
    if image is not None:
        result = recon.reconstruct([image], None, quality)
        result.notes.insert(0, "Text -> image (diffusion) -> 3D reconstruction.")
        return result, prompt.strip()[:60], image
    mesh, label, notes = procedural_from_prompt(prompt)
    notes.append("Enable ENABLE_TEXT2IMG=true with diffusers installed for photoreal text-to-3D.")
    return recon.ReconResult(mesh=mesh, backend="procedural", notes=notes), label, None

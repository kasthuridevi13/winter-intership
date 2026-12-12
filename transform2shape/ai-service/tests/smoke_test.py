"""End-to-end smoke test for the AI engine (no GPU needed).

Run from ai-service/:   python tests/smoke_test.py
"""
import io
import sys
from pathlib import Path

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import settings  # noqa: E402
from app.main import app  # noqa: E402

H = {"x-api-key": settings.api_key}


def make_image() -> bytes:
    img = Image.new("RGB", (480, 480), (235, 232, 228))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((150, 60, 330, 420), radius=60, fill=(128, 24, 48))
    d.ellipse((190, 120, 290, 220), fill=(214, 179, 112))
    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


def main() -> None:
    c = TestClient(app)
    png = make_image()

    assert c.get("/health").json()["status"] == "ok"
    assert c.post("/v1/detect", files={"images": ("a.png", png, "image/png")}).status_code == 401

    r = c.post("/v1/detect", headers=H, files={"images": ("a.png", png, "image/png")}, data={"hint": "vase"})
    r.raise_for_status()
    det = r.json()
    print("detect:", det["label"], det["bbox"], det["method"])

    r = c.post(
        "/v1/reconstruct", headers=H, files=[("images", ("a.png", png, "image/png"))],
        data={"quality": "medium", "bbox": ",".join(map(str, det["bbox"])), "label": det["label"]},
    )
    r.raise_for_status()
    rec = r.json()
    print("reconstruct:", rec["backend"], rec["vertices"], "verts", rec["faces"], "faces", rec["timing_s"], "s")

    r = c.post("/v1/postprocess", headers=H, json={"job_id": rec["job_id"], "label": "vase", "real_size_cm": 25})
    r.raise_for_status()
    out = r.json()
    print("files:", {k: v["bytes"] for k, v in out["files"].items()})
    print("mesh:", out["mesh"])
    print("dims:", out["dimensions"])
    print("orientation:", out["orientation"])
    p = out["printability"]
    print("print:", p["score"], p["grade"], p["print_time_label"], p["filament_g"], "g", p["cost"])
    for i in p["issues"]:
        print("  -", i)
    assert out["mesh"]["watertight"], "relief mesh should be watertight"
    assert abs(out["dimensions"]["height_mm"] - 250) < 1, "height should be 250 mm"

    for fmt in ("glb", "stl", "obj"):
        f = c.get(f"/v1/files/{rec['job_id']}/model.{fmt}", headers=H)
        assert f.status_code == 200 and len(f.content) > 1000, fmt
    assert c.get(f"/v1/files/{rec['job_id']}/../../etc/passwd", headers=H).status_code in (400, 404)

    raw = c.get(f"/v1/files/{rec['job_id']}/raw.ply", headers=H).content
    r = c.post("/v1/postprocess/upload", headers=H, files={"raw": ("raw.ply", raw)},
               data={"params": '{"label":"vase","target_height_mm":120,"material":"PETG","infill_percent":40}'})
    r.raise_for_status()
    print("resize:", r.json()["dimensions"]["height_mm"], "mm,", r.json()["printability"]["material"])

    for prompt in ("a red vase", "gold coffee mug", "blue rocket", "wooden chair", "tiny house", "banana"):
        r = c.post("/v1/text", headers=H, data={"prompt": prompt})
        r.raise_for_status()
        t = r.json()
        r2 = c.post("/v1/postprocess", headers=H, json={"job_id": t["job_id"], "label": t["label"]})
        r2.raise_for_status()
        pr = r2.json()
        print(f"text '{prompt}' ->", t["label"], "| watertight:", pr["mesh"]["watertight"], "| score:", pr["printability"]["score"])

    r = c.post("/v1/reconstruct", headers=H, files=[("images", ("x.png", b"notanimage", "image/png"))])
    assert r.status_code == 400
    print("ALL OK")


if __name__ == "__main__":
    main()

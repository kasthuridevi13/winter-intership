"""Optional G-code slicing through the PrusaSlicer CLI (set PRUSA_SLICER_BIN)."""
from __future__ import annotations

import subprocess
from pathlib import Path

from ..config import settings


class SlicerUnavailable(RuntimeError):
    pass


def slicer_available() -> bool:
    return bool(settings.slicer_bin) and Path(settings.slicer_bin).exists()


def slice_stl(stl: Path, out: Path, layer_height: float = 0.2, infill_percent: int = 20) -> Path:
    if not slicer_available():
        raise SlicerUnavailable("PRUSA_SLICER_BIN is not configured on the AI service")
    cmd = [settings.slicer_bin, "--export-gcode", "--layer-height", str(layer_height),
           "--fill-density", f"{int(infill_percent)}%", "--output", str(out)]
    if settings.slicer_config:
        cmd += ["--load", settings.slicer_config]
    cmd.append(str(stl))
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=300, check=False)  # noqa: S603
    if proc.returncode != 0 or not out.exists():
        raise RuntimeError(f"Slicer failed: {(proc.stderr or proc.stdout)[-400:]}")
    return out

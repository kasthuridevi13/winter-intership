"""Job directory helpers (path-traversal safe)."""
from __future__ import annotations

import re
import shutil
import time
import uuid
from pathlib import Path

from ..config import settings

JOB_RE = re.compile(r"^[a-f0-9]{32}$")
ALLOWED_FILES = {"model.glb", "model.obj", "model.stl", "model.gcode", "raw.ply"}


def new_job_id() -> str:
    return uuid.uuid4().hex


def job_dir(job_id: str, create: bool = False) -> Path:
    if not JOB_RE.match(job_id or ""):
        raise ValueError("Invalid job id")
    path = settings.storage_dir / "jobs" / job_id
    if create:
        path.mkdir(parents=True, exist_ok=True)
    return path


def job_file(job_id: str, filename: str) -> Path:
    if filename not in ALLOWED_FILES:
        raise ValueError("File not allowed")
    return job_dir(job_id) / filename


def delete_job(job_id: str) -> None:
    shutil.rmtree(job_dir(job_id), ignore_errors=True)


def cleanup_old_jobs() -> int:
    root = settings.storage_dir / "jobs"
    if not root.exists():
        return 0
    cutoff = time.time() - settings.job_ttl_hours * 3600
    removed = 0
    for child in root.iterdir():
        try:
            if child.is_dir() and child.stat().st_mtime < cutoff:
                shutil.rmtree(child, ignore_errors=True)
                removed += 1
        except OSError:
            continue
    return removed

"""Subject / person cut-outs and face landmarks.

Backend order:
  1. Apple Vision (macOS 14+): bin/vision, compiled from bin/vision.swift by setup.sh. Hair-accurate, offline.
  2. rembg (any OS): `pip install rembg` — used automatically when the Vision helper is missing.
Face boxes come from Vision; without it a centred-face guess is used (fine for normal selfies).
Results are cached next to the source as <name>.<mode>.png / <name>.face.json.
"""
from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path

from PIL import Image, ImageOps

SKILL = Path(__file__).resolve().parent.parent
VISION = Path(os.environ.get("STOPMO_VISION", SKILL / "bin" / "vision"))


def _cache(src: Path, suffix: str, cache_dir=None) -> Path:
    d = Path(cache_dir) if cache_dir else src.parent / ".stopmo-cache"
    d.mkdir(parents=True, exist_ok=True)
    return d / f"{src.stem}.{suffix}"


def _vision_ok() -> bool:
    return VISION.exists() and os.access(VISION, os.X_OK)


def cutout(path, mode="person", cache_dir=None) -> Image.Image:
    """RGBA cut-out at the source resolution. mode: 'person' (largest face's person) or 'subject' (everything
    in the foreground: props, a person holding things, a chef hat)."""
    src = Path(path)
    out = _cache(src, f"{mode}.png", cache_dir)
    if not out.exists():
        if _vision_ok():
            subprocess.run([str(VISION), mode, str(src), str(out)], check=True, capture_output=True)
        else:
            try:
                from rembg import remove
            except ImportError as e:
                raise RuntimeError("No cut-out backend: run setup.sh on macOS (Apple Vision) or "
                                   "`pip install rembg`") from e
            remove(ImageOps.exif_transpose(Image.open(src)).convert("RGB")).save(out)
    return Image.open(out).convert("RGBA")


def face(path, cache_dir=None) -> dict:
    """Largest face: {'cx','cy','h','chin_y','roll','smile','mouth_open'} in source pixels (EXIF-upright)."""
    src = Path(path)
    out = _cache(src, "face.json", cache_dir)
    if out.exists():
        return json.loads(out.read_text())
    info = None
    if _vision_ok():
        res = subprocess.run([str(VISION), "faceinfo", str(src)], capture_output=True, text=True)
        if res.returncode == 0:
            faces = json.loads(res.stdout).get("faces", [])
            if faces:
                f = max(faces, key=lambda f: f["bbox"][2])
                x, y, w, h = f["bbox"]
                info = {"cx": f["center"][0], "cy": f["center"][1], "h": h, "w": w,
                        "chin_y": f.get("chin_y", y + h), "roll": f.get("roll", 0.0),
                        "smile": bool(f.get("smile", False)), "mouth_open": f.get("mouth_open", 0.0)}
    if info is None:   # fallback: assume a centred selfie face
        im = ImageOps.exif_transpose(Image.open(src))
        h = 0.3 * min(im.size)
        info = {"cx": im.width / 2, "cy": im.height * 0.42, "h": h, "w": h, "chin_y": im.height * 0.42 + h / 2,
                "roll": 0.0, "smile": False, "mouth_open": 0.0, "guessed": True}
    out.write_text(json.dumps(info, indent=1))
    return info

"""Selfies -> paper heads: the core of the stop-motion head effect.

Each selfie becomes a scissor-cut head (hair included, cut just under the chin) with a white paper edge,
optionally photocopy black-and-white. All heads of a set share one canvas with the face centre pinned to the
same point and the same face size, so swapping them frame to frame reads as ONE head changing expression.
"""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

from .core import die_cut, paper_grain, rng, shadow
from .cutout import cutout, face


def _photocopy(rgb: Image.Image, contrast=1.35, brightness=1.04) -> Image.Image:
    g = ImageOps.grayscale(rgb)
    g = ImageOps.autocontrast(g, cutoff=1)
    g = ImageEnhance.Contrast(g).enhance(contrast)
    g = ImageEnhance.Brightness(g).enhance(brightness)
    return g.convert("RGB")


def paper_head(path, face_px=260, bw=True, edge=9, chin_cut=0.14, side=1.18, top=1.22, level=True,
               rough=0.5, cache_dir=None, seed=0, with_shadow=True):
    """One selfie -> RGBA paper head on a standard canvas (face centre at 50% x, 52% y).

    face_px   face height in output pixels (sets the head size)
    chin_cut  scissor line, in face heights below the chin (hair below it is trimmed off)
    side/top  crop extents in face heights from the face centre
    level     rotate so the eyes are level (Vision roll)
    """
    src = Path(path)
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    cut = cutout(src, "person", cache_dir)
    if cut.size != im.size:
        cut = cut.resize(im.size, Image.LANCZOS)
    f = face(src, cache_dir)
    fh, cx, cy = f["h"], f["cx"], f["cy"]
    k = face_px / fh

    # crop a generous box round the head, then scissor-cut along a slightly wavy line under the chin
    x0, x1 = int(cx - side * 1.2 * fh), int(cx + side * 1.2 * fh)
    y0, y1 = int(cy - top * 1.15 * fh), int(f["chin_y"] + (chin_cut + 0.2) * fh)
    box = (max(0, x0), max(0, y0), min(im.width, x1), min(im.height, y1))
    rgb = im.crop(box)
    a = cut.getchannel("A").crop(box)
    # scissor shape: a superellipse round head + hair, its bottom running just under the jaw.
    # Fingers, straws and shoulders outside it are cut away, like cutting a head out of a printout.
    ys, xs = np.mgrid[0:a.height, 0:a.width].astype(np.float32)
    bottom = f["chin_y"] + chin_cut * fh - box[1]
    ecx, etop = cx - box[0], cy - top * fh - box[1]
    ecy = (bottom + etop) / 2
    rx, ry = side * fh, (bottom - etop) / 2
    r = rng("scissor", str(src), seed)
    wob = np.zeros_like(xs)
    for kx in range(2, 6):     # a few low-frequency wobbles: hand-cut, not vector-perfect
        wob += float(r.uniform(-0.012, 0.012)) * np.sin(np.arctan2(ys - ecy, xs - ecx) * kx + float(r.uniform(0, 6.28)))
    taper = 1.0 - 0.22 * np.clip((ys - ecy) / ry, 0, 1) ** 1.5      # egg shape: narrower at the jaw
    e = (np.abs((xs - ecx) / (rx * taper)) ** 2.6 + np.abs((ys - ecy) / ry) ** 2.2) ** (1 / 2.4) + wob
    m = Image.fromarray((np.clip((1.0 - e) * 400, 0, 1) * 255).astype(np.uint8))
    a = Image.fromarray(np.minimum(np.array(a), np.array(m)))
    o = max(3, int(0.035 * fh) | 1)
    a = Image.fromarray(np.minimum(np.array(a), np.array(a.filter(ImageFilter.MinFilter(o)).filter(ImageFilter.MaxFilter(o + 2)))))
    a = _largest_piece(a, (cx - box[0], cy - box[1]))
    rgb = _photocopy(rgb) if bw else ImageEnhance.Color(rgb).enhance(1.05)
    head = rgb.convert("RGBA")
    head.putalpha(a)

    # standard canvas: face centre pinned at (0.5, 0.52)
    head = head.resize((max(1, round(head.width * k)), max(1, round(head.height * k))), Image.LANCZOS)
    fcx, fcy = (cx - box[0]) * k, (cy - box[1]) * k
    if level and abs(f.get("roll", 0.0)) > 0.02:
        # Vision roll is radians; rotate about the face centre so the eyes sit level
        deg = -math.degrees(f["roll"])
        head = head.rotate(deg, resample=Image.BICUBIC, center=(fcx, fcy), expand=False)
    cw, ch = round(face_px * 3.0), round(face_px * 3.3)
    canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    canvas.alpha_composite(head, (round(cw * 0.5 - fcx), round(ch * 0.52 - fcy))) if \
        (cw * 0.5 - fcx) >= 0 and (ch * 0.52 - fcy) >= 0 else _paste_any(canvas, head, cw * 0.5 - fcx, ch * 0.52 - fcy)
    out = die_cut(canvas, width=edge, rough=rough, seed=seed)
    out = paper_grain(out, 7, seed)
    out = shadow(out, blur=8, dx=5, dy=9, opacity=0.35) if with_shadow else out
    return out


def _largest_piece(a: Image.Image, seed_xy) -> Image.Image:
    """Keep only the paper piece connected to the face (drops stray fingertips and background islands)."""
    b = a.point(lambda v: 255 if v > 100 else 0)
    x, y = int(seed_xy[0]), int(seed_xy[1])
    if not (0 <= x < b.width and 0 <= y < b.height) or b.getpixel((x, y)) == 0:
        return a
    ImageDraw.floodfill(b, (x, y), 128, thresh=0)
    keep = b.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(5))
    return Image.fromarray(np.minimum(np.array(a), np.array(keep)))


def _paste_any(canvas, im, x, y):
    x, y = round(x), round(y)
    l, t = max(0, -x), max(0, -y)
    r, b = min(im.width, canvas.width - x), min(im.height, canvas.height - y)
    if r > l and b > t:
        canvas.alpha_composite(im.crop((l, t, r, b)), (x + l, y + t))


def head_set(paths, face_px=260, bw=True, **kw):
    """All selfies as aligned paper heads (same canvas, same face size)."""
    return [paper_head(p, face_px=face_px, bw=bw, seed=i, **kw) for i, p in enumerate(paths)]


def color_head(path, face_px=260, **kw):
    return paper_head(path, face_px=face_px, bw=False, **kw)

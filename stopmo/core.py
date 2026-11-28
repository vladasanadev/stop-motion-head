"""Core of the stop-motion compositor: canvas, fonts, the stop-motion clock, paper physics.

Everything is plain PIL + numpy. A reel is a list of timed elements (El) drawn back to front on each output
frame. Motion is quantised to a low animation rate (default 10 fps, "on threes" at 30 fps output) so every
element moves the way a hand-placed paper cut-out moves: in small discrete jumps, never smoothly.
"""
from __future__ import annotations

import hashlib
import math
import os
import shutil
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Callable, Optional, Union

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
FPS = 30
ANIM_FPS = 10            # stop-motion step rate; 8-12 reads as hand-animated
SAFE_TOP, SAFE_BOTTOM = 220, 1480   # Instagram/TikTok UI covers the top ~220 px and the bottom ~440 px

# ------------------------------------------------------------------ fonts
# macOS system fonts first; any missing face falls back to the next candidate, then to DejaVu / PIL default.
_FONT_CANDIDATES = {
    "serif_bold": ["/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
                   "/System/Library/Fonts/Supplemental/Georgia Bold.ttf", "DejaVuSerif-Bold.ttf"],
    "serif": ["/System/Library/Fonts/Supplemental/Times New Roman.ttf",
              "/System/Library/Fonts/Supplemental/Georgia.ttf", "DejaVuSerif.ttf"],
    "script": ["/System/Library/Fonts/Supplemental/SignPainter.ttc",
               "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf", "DejaVuSans-Bold.ttf"],
    "hand": ["/System/Library/Fonts/Noteworthy.ttc", "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf",
             "DejaVuSans.ttf"],
    "chalk": ["/System/Library/Fonts/Supplemental/Chalkduster.ttf",
              "/System/Library/Fonts/Supplemental/ChalkboardSE.ttc", "DejaVuSans.ttf"],
    "round_hand": ["/System/Library/Fonts/Supplemental/ChalkboardSE.ttc", "/System/Library/Fonts/MarkerFelt.ttc",
                   "DejaVuSans-Bold.ttf"],
    "stamp": ["/System/Library/Fonts/Supplemental/Rockwell.ttc", "/System/Library/Fonts/Supplemental/Impact.ttf",
              "DejaVuSans-Bold.ttf"],
    "sans": ["/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/Helvetica.ttc", "DejaVuSans.ttf"],
}
_FONT_INDEX = {"ChalkboardSE.ttc": 2, "Noteworthy.ttc": 1, "Rockwell.ttc": 1, "SignPainter.ttc": 0,
               "MarkerFelt.ttc": 1}


@lru_cache(None)
def font(kind: str, size: int) -> ImageFont.FreeTypeFont:
    for path in _FONT_CANDIDATES.get(kind, []) + _FONT_CANDIDATES["serif"]:
        try:
            return ImageFont.truetype(path, int(size), index=_FONT_INDEX.get(os.path.basename(path), 0))
        except OSError:
            continue
    return ImageFont.load_default()


# ------------------------------------------------------------------ helpers
def rng(*key) -> np.random.Generator:
    """Deterministic random stream per key, so re-renders are frame-identical."""
    h = hashlib.md5(repr(key).encode()).hexdigest()
    return np.random.default_rng(int(h[:12], 16))


def ffmpeg() -> str:
    exe = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    if exe:
        return exe
    import imageio_ffmpeg  # bundled static build, installed by setup.sh
    return imageio_ffmpeg.get_ffmpeg_exe()


def fit(im: Image.Image, w=None, h=None) -> Image.Image:
    """Resize keeping aspect so the result is w wide or h tall (or fits inside both)."""
    k = min((w / im.width) if w else 1e9, (h / im.height) if h else 1e9)
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)


def trim(im: Image.Image, pad=0) -> Image.Image:
    bb = im.getchannel("A").getbbox()
    if not bb:
        return im
    x0, y0, x1, y1 = bb
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def pad(im: Image.Image, m: int) -> Image.Image:
    out = Image.new("RGBA", (im.width + 2 * m, im.height + 2 * m), (0, 0, 0, 0))
    out.alpha_composite(im.convert("RGBA"), (m, m))
    return out


def shadow(im: Image.Image, blur=9, dx=6, dy=10, opacity=0.38, color=(20, 14, 10)) -> Image.Image:
    """Soft paper drop shadow; grows the canvas so nothing clips."""
    m = blur * 2 + max(abs(dx), abs(dy))
    base = pad(im, m)
    a = Image.new("L", base.size, 0)
    a.paste(im.getchannel("A"), (m + dx, m + dy))
    sh = Image.new("RGBA", base.size, color + (0,))
    sh.putalpha(a.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: round(v * opacity)))
    sh.alpha_composite(base)
    return sh


def die_cut(im: Image.Image, width=10, color=(250, 248, 242), rough=0.0, seed=0) -> Image.Image:
    """White scissor-cut paper edge round any RGBA cut-out. rough>0 makes the edge hand-cut (wobbly)."""
    im = pad(im.convert("RGBA"), width + 8)
    a = im.getchannel("A")
    k = 2  # dilate at half resolution: fast and naturally rounded
    small = a.resize((max(1, a.width // k), max(1, a.height // k)), Image.BILINEAR)
    r = max(1, width // k)
    dil = small.filter(ImageFilter.MaxFilter(2 * r + 1)).filter(ImageFilter.GaussianBlur(0.8))
    dil = dil.resize(a.size, Image.BILINEAR)
    if rough:
        # wobble the edge with low-frequency noise: threshold a noisy version of the dilated mask
        g = rng("edge", seed).standard_normal((a.height // 24 + 2, a.width // 24 + 2)).astype(np.float32)
        noise = np.array(Image.fromarray(g).resize(a.size, Image.BICUBIC), dtype=np.float32)
        d = np.array(dil.filter(ImageFilter.GaussianBlur(width * 0.6)), dtype=np.float32)
        d = d + noise * 60 * rough * np.clip(d / 90.0, 0, 1)   # wobble only near the edge: no specks
        dil = Image.fromarray(np.clip((d - 90) * 6, 0, 255).astype(np.uint8))
    edge = Image.new("RGBA", im.size, color + (0,))
    edge.putalpha(dil.point(lambda v: 255 if v > 110 else round(v * 2.3)))
    edge.alpha_composite(im)
    return edge


def paper_grain(im: Image.Image, amount=10, seed=0) -> Image.Image:
    """Fine paper texture over opaque areas (keeps alpha)."""
    arr = np.array(im.convert("RGBA"), dtype=np.int16)
    n = rng("grain", seed, im.size).normal(0, amount, im.size[::-1]).astype(np.int16)
    n = np.array(Image.fromarray(np.clip(n + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)),
                 dtype=np.int16) - 128
    arr[..., :3] = np.clip(arr[..., :3] + n[..., None], 0, 255)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def place(canvas: Image.Image, im: Image.Image, cx, cy, scale=1.0, rot=0.0, alpha=1.0):
    """Paste im centred at (cx, cy) with scale / rotation (degrees, CCW) / alpha, clipped to the canvas."""
    if scale <= 0.01 or alpha <= 0.01:
        return
    if abs(scale - 1.0) > 1e-3:
        im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.BICUBIC)
    if abs(rot) > 0.05:
        im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    if alpha < 0.999:
        im = im.copy()
        im.putalpha(im.getchannel("A").point(lambda v: round(v * alpha)))
    x, y = round(cx - im.width / 2), round(cy - im.height / 2)
    l, t = max(0, -x), max(0, -y)
    r, b = min(im.width, canvas.width - x), min(im.height, canvas.height - y)
    if r > l and b > t:
        canvas.alpha_composite(im.crop((l, t, r, b)), (x + l, y + t))


# ------------------------------------------------------------------ the stop-motion clock
def step(t: float, fps=ANIM_FPS) -> int:
    return int(math.floor(t * fps + 1e-6))


def boil(key, k: int, amp=1.0):
    """Hand-placement jitter for stop-motion step k: (dx, dy, drot). Same key + step -> same jitter."""
    if amp <= 0:
        return 0.0, 0.0, 0.0
    r = rng("boil", key, k)
    return (float(r.uniform(-2.6, 2.6) * amp), float(r.uniform(-2.6, 2.6) * amp), float(r.uniform(-0.9, 0.9) * amp))


# stop-motion entrances: one value per animation step (no tweening between them)
ENTER = {
    "pop":   [0.55, 1.14, 0.96, 1.0],      # paper snaps in, overshoots, settles
    "drop":  [1.35, 0.92, 1.04, 1.0],      # slammed down onto the table
    "cut":   [1.0],
    "grow":  [0.3, 0.6, 0.88, 1.06, 1.0],
}


@dataclass
class El:
    """One timed piece of paper.

    img      a PIL RGBA image, or a callable(t, k) -> image for animated pieces (head sequences, typing UIs)
    t0, t1   on-screen interval in seconds
    x, y     centre in output pixels
    enter    'pop' | 'drop' | 'grow' | 'cut' | 'slide:<dx>,<dy>' (stepped slide from an offset)
    boil     jitter amplitude (0 for UI that must stay pin-sharp)
    move     optional callable(t) -> (dx, dy, drot) scripted motion, applied on the stop-motion grid
    z        draw order (low first)
    sfx      sound key played at t0 (see sfx.py roles); sfx_at overrides the time
    """
    img: Union[Image.Image, Callable]
    t0: float
    t1: float
    x: float
    y: float
    scale: float = 1.0
    rot: float = 0.0
    enter: str = "pop"
    exit: str = "cut"
    boil: float = 1.0
    move: Optional[Callable] = None
    z: int = 0
    sfx: Optional[str] = None
    sfx_at: Optional[float] = None
    key: str = ""
    clip: Optional[tuple] = None          # (x0, y0, x1, y1) region the piece is confined to (split screens)
    meta: dict = field(default_factory=dict)

    def __post_init__(self):
        if not self.key:
            self.key = f"el{id(self)}"

    def live(self, t: float) -> bool:
        return self.t0 <= t < self.t1


def _entrance(el: El, t: float):
    """(scale_mul, dx, dy, alpha) from the stop-motion entrance/exit."""
    i = step(t - el.t0)
    if el.enter.startswith("slide:"):
        dx, dy = (float(v) for v in el.enter[6:].split(","))
        n = 4
        p = min(1.0, i / n)
        p = 1 - (1 - p) ** 2
        return 1.0, dx * (1 - p), dy * (1 - p), 1.0
    seq = ENTER.get(el.enter, ENTER["cut"])
    s = seq[min(i, len(seq) - 1)]
    if el.exit == "pop" and el.t1 - t < 2 / ANIM_FPS:
        s *= 0.6 if el.t1 - t < 1 / ANIM_FPS else 1.1
    return s, 0.0, 0.0, 1.0


def draw(canvas: Image.Image, els, t: float):
    """Draw every live element at time t (stop-motion quantised), back to front."""
    tq = step(t) / ANIM_FPS                 # the stop-motion grid time
    for el in sorted((e for e in els if e.live(t)), key=lambda e: e.z):
        k = step(t)
        img = el.img(t, k) if callable(el.img) else el.img
        if img is None:
            continue
        s, ex, ey, a = _entrance(el, t)
        bx, by, br = boil(el.key, k, el.boil)
        mx = my = mr = 0.0
        if el.move:
            mx, my, mr = el.move(tq)
        if el.clip:
            layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
            place(layer, img, el.x + bx + ex + mx, el.y + by + ey + my, el.scale * s, el.rot + br + mr, a)
            x0, y0, x1, y1 = el.clip
            m = Image.new("L", canvas.size, 0)
            ImageDraw.Draw(m).rectangle((x0, y0, x1 - 1, y1 - 1), fill=255)
            la = layer.getchannel("A")
            layer.putalpha(Image.fromarray(np.minimum(np.array(la), np.array(m))))
            canvas.alpha_composite(layer)
        else:
            place(canvas, img, el.x + bx + ex + mx, el.y + by + ey + my, el.scale * s, el.rot + br + mr, a)


def sequence(frames, hold=3, start=0.0, order=None, seed=0):
    """Animated image source that swaps between `frames` every `hold` stop-motion steps (the swapping-heads
    effect). order: explicit index list to cycle, else a shuffled-without-immediate-repeat cycle."""
    n = len(frames)
    if order is None:
        r = rng("seq", seed)
        order, last = [], -1
        for _ in range(64):
            c = int(r.integers(n))
            if c == last:
                c = (c + 1) % n
            order.append(c)
            last = c

    def src(t, k):
        i = max(0, step(t - start)) // max(1, hold)
        return frames[order[i % len(order)]]

    return src

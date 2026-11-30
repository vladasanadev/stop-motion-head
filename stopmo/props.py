"""Procedural paper-collage props. No stock images, no licences: every prop is drawn here.

Backdrop, cutting mat, silver platter, serving cloche, tray, pot, wooden bowl and spoon, sticky note, show sign,
tape label, chalk menu board, stars, sparkles and a hand-drawn arrow. Each returns an RGBA image sized to
its content (with a soft shadow where a real object would cast one).
"""
from __future__ import annotations

import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from .core import H, W, font, paper_grain, rng, shadow

SS = 2  # supersampling for vector props


def _noise(h, w, scale, seed, octaves=4, stretch=(1.0, 1.0)):
    """Fractal value noise in 0..1 (numpy + PIL bicubic upsampling)."""
    r = rng("noise", seed, h, w, scale)
    acc = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        s = scale / (2 ** o)
        gh, gw = max(2, int(h / (s * stretch[1])) + 2), max(2, int(w / (s * stretch[0])) + 2)
        g = r.random((gh, gw)).astype(np.float32)
        acc += amp * np.array(Image.fromarray(g).resize((w, h), Image.BICUBIC), np.float32)
        tot += amp
        amp *= 0.5
    acc /= tot
    return (acc - acc.min()) / max(1e-6, acc.max() - acc.min())


# ------------------------------------------------------------------ backdrop
def sky_field(w=W, h=H, horizon=0.56, seed=0, scanlines=True) -> Image.Image:
    """Bright blue sky with wispy diagonal clouds over a rolling green hill (the cooking-show backdrop)."""
    y = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    hz = horizon
    top, mid = np.array([22, 84, 205], np.float32), np.array([120, 176, 238], np.float32)
    sky = top + (mid - top) * np.clip(y / hz, 0, 1)[..., None] ** 1.3
    sky = np.broadcast_to(sky, (h, w, 3)).copy()
    # wispy clouds: stretched noise, rotated so the streaks run diagonally like a windy day
    big = int(max(w, h) * 1.5)
    n = _noise(big, big, 260, seed, 5, stretch=(3.2, 0.7))
    n = np.array(Image.fromarray((n * 255).astype(np.uint8)).rotate(-28, resample=Image.BICUBIC), np.float32) / 255
    o = (big - w) // 2, (big - h) // 2
    n = n[o[1]:o[1] + h, o[0]:o[0] + w]
    wisp = np.clip((n - 0.52) * 3.2, 0, 1) ** 1.4
    puff = _noise(h, w, 90, seed + 1, 4)
    puffs = np.clip((puff - 0.62) * 4.5, 0, 1) * np.clip((y - hz + 0.22) * 6, 0, 1)   # puffy clouds near the hill
    c = np.clip(wisp * 0.85 + puffs, 0, 1)[..., None]
    sky = sky * (1 - c) + np.array([248, 250, 255], np.float32) * c
    # hill: a gentle rolling horizon
    xs = np.linspace(0, 1, w, dtype=np.float32)
    hy = (hz + 0.025 * np.sin(xs * 3.1 + 0.6) - 0.018 * np.sin(xs * 7.3 + 1.7)) * h
    yy = np.arange(h, dtype=np.float32)[:, None]
    land = (yy > hy[None, :]).astype(np.float32)
    soft = np.clip((yy - hy[None, :]) / 2.5, 0, 1)
    d = np.clip((yy - hy[None, :]) / (h - hy.min()), 0, 1)
    g_top, g_bot = np.array([104, 186, 48], np.float32), np.array([28, 112, 18], np.float32)
    green = g_top + (g_bot - g_top) * (d ** 0.8)[..., None]
    grass = _noise(h, w, 14, seed + 2, 3, stretch=(0.35, 2.4))[..., None]
    green = green * (0.86 + 0.26 * grass)
    patches = _noise(h, w, 220, seed + 3, 3)[..., None]
    green = green * (0.9 + 0.2 * patches)
    img = sky * (1 - soft[..., None] * land[..., None]) + green * (soft[..., None] * land[..., None])
    if scanlines:   # faint TV scanlines, like a photo of a screen
        img[::3] *= 0.955
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


# ------------------------------------------------------------------ cutting mat
def cutting_mat(w=520, h=620, color=(62, 132, 104), seed=0) -> Image.Image:
    """A self-healing green cutting mat: fine grid, bold every 5, ruler ticks on two edges."""
    s = SS
    im = Image.new("RGBA", (w * s, h * s), color + (255,))
    d = ImageDraw.Draw(im)
    step = 24 * s
    light = tuple(min(255, c + 70) for c in color) + (150,)
    strong = tuple(min(255, c + 95) for c in color) + (210,)
    for i, x in enumerate(range(30 * s, w * s, step)):
        d.line((x, 0, x, h * s), fill=strong if i % 5 == 0 else light, width=s * (2 if i % 5 == 0 else 1))
    for i, y in enumerate(range(30 * s, h * s, step)):
        d.line((0, y, w * s, y), fill=strong if i % 5 == 0 else light, width=s * (2 if i % 5 == 0 else 1))
    f = font("sans", 11 * s)
    for i, x in enumerate(range(30 * s, w * s, step)):
        d.line((x, 0, x, (12 if i % 5 == 0 else 7) * s), fill=(235, 245, 238, 230), width=s)
        if i % 5 == 0:
            d.text((x + 3 * s, 12 * s), str(i), font=f, fill=(235, 245, 238, 220))
    for i, y in enumerate(range(30 * s, h * s, step)):
        d.line((w * s - (12 if i % 5 == 0 else 7) * s, y, w * s, y), fill=(235, 245, 238, 230), width=s)
    im = im.resize((w, h), Image.LANCZOS)
    arr = np.array(im, np.float32)
    n = _noise(h, w, 40, seed, 3)[..., None]
    arr[..., :3] *= 0.93 + 0.12 * n
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
    return shadow(paper_grain(im, 5, seed), blur=10, dx=6, dy=12, opacity=0.4)


# ------------------------------------------------------------------ metal
def _metal_shade(h, w, cx, cy, rx, ry, rings, seed, base=(196, 199, 204)):
    """Polished-silver shading for an ellipse: radial banding, a sky reflection band and grain."""
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    rr = np.sqrt(((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2)
    v = np.zeros_like(rr)
    for r0, r1, a, b in rings:
        m = (rr >= r0) & (rr < r1)
        p = np.clip((rr - r0) / max(1e-6, r1 - r0), 0, 1)
        v = np.where(m, a + (b - a) * p, v)
    ang = np.arctan2(ys - cy, xs - cx)
    v += (0.18 * np.cos(ang * 2 + 0.8) + 0.08 * np.cos(ang * 5 + 1.3)) * np.clip(rr * 1.6, 0, 1)
    v += 0.06 * (_noise(h, w, 18, seed, 2) - 0.5)
    col = np.array(base, np.float32)[None, None, :] * (0.55 + 0.6 * v[..., None])
    return np.clip(col, 0, 255), rr


def platter(d=760, seed=0) -> Image.Image:
    """Round silver serving platter, top view, with an embossed (gadrooned) rim."""
    s = SS
    n = d * s
    col, rr = _metal_shade(n, n, n / 2, n / 2, n / 2, n / 2,
                           [(0, 0.70, 0.85, 0.65), (0.70, 0.73, 0.35, 0.95), (0.73, 0.97, 0.9, 0.5),
                            (0.97, 1.0, 0.4, 0.2)], seed)
    ys, xs = np.mgrid[0:n, 0:n].astype(np.float32)
    ang = np.arctan2(ys - n / 2, xs - n / 2)
    rim = (rr > 0.74) & (rr < 0.96)
    flute = 0.5 + 0.5 * np.cos(ang * 64 + rr * 9)     # embossed fluting round the rim
    col = np.clip(np.where(rim[..., None], col * (0.7 + 0.55 * flute[..., None]), col), 0, 255)
    a = np.clip((1.0 - rr) * n * 0.5, 0, 1) * 255
    im = Image.fromarray(np.dstack([col, a]).astype(np.uint8), "RGBA").resize((d, d), Image.LANCZOS)
    return shadow(im, blur=16, dx=8, dy=18, opacity=0.45)


def tray(w=560, seed=0) -> Image.Image:
    """Oval silver tray seen at a low angle (the one a waiter carries)."""
    h = int(w * 0.16)
    s = SS
    col, rr = _metal_shade(h * s, w * s, w * s / 2, h * s / 2, w * s / 2, h * s / 2,
                           [(0, 0.82, 0.35, 0.75), (0.82, 0.9, 1.0, 0.6), (0.9, 1.0, 0.5, 0.25)], seed)
    a = np.clip((1.0 - rr) * h * s * 0.4, 0, 1) * 255
    im = Image.fromarray(np.dstack([col, a]).astype(np.uint8), "RGBA").resize((w, h), Image.LANCZOS)
    return shadow(im, blur=12, dx=4, dy=16, opacity=0.4)


def cloche(w=420, seed=0, tilt=0) -> Image.Image:
    """Silver serving dome (cloche) with a knob, side view."""
    s = SS
    W2, H2 = w * s, int(w * 0.72) * s
    ys, xs = np.mgrid[0:H2, 0:W2].astype(np.float32)
    cx, base = W2 / 2, H2 * 0.92
    rx, ry = W2 * 0.48, H2 * 0.78
    inside = (((xs - cx) / rx) ** 2 + ((ys - base) / ry) ** 2 <= 1) & (ys <= base)
    u = (xs - cx) / rx
    vv = (base - ys) / ry
    shade = 0.62 + 0.35 * np.cos((u + 0.35) * 2.4) * (0.7 + 0.3 * vv) + 0.25 * np.exp(-((u + 0.45) ** 2) * 30)
    shade += 0.05 * (_noise(H2, W2, 30, seed, 2) - 0.5)
    col = np.array([200, 203, 208], np.float32) * np.clip(shade, 0.2, 1.35)[..., None]
    a = inside.astype(np.float32) * 255
    im = Image.fromarray(np.dstack([np.clip(col, 0, 255), a]).astype(np.uint8), "RGBA")
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((cx - rx - 6 * s, base - 4 * s, cx + rx + 6 * s, base + 10 * s), radius=7 * s,
                        fill=(168, 172, 178, 255))
    kw = W2 * 0.07
    d.ellipse((cx - kw, base - ry - kw * 0.9, cx + kw, base - ry + kw * 0.6), fill=(185, 188, 194, 255))
    d.ellipse((cx - kw * 0.5, base - ry - kw * 0.75, cx - kw * 0.05, base - ry - kw * 0.3), fill=(245, 246, 248, 255))
    im = im.resize((w, int(w * 0.72)), Image.LANCZOS)
    if tilt:
        im = im.rotate(tilt, resample=Image.BICUBIC, expand=True)
    return shadow(im, blur=12, dx=6, dy=14, opacity=0.35)


def pot(d=340, seed=0) -> Image.Image:
    """Steel cooking pot, top view, with two side handles."""
    s = SS
    n = d * s
    col, rr = _metal_shade(n, n, n / 2, n / 2, n * 0.4, n * 0.4,
                           [(0, 0.88, 0.75, 0.45), (0.88, 0.94, 1.0, 0.8), (0.94, 1.0, 0.55, 0.3)], seed)
    a = np.clip((1.0 - rr) * n * 0.4, 0, 1) * 255
    body = Image.fromarray(np.dstack([col, a]).astype(np.uint8), "RGBA")
    im = Image.new("RGBA", (int(n * 1.3), n), (0, 0, 0, 0))
    hd = ImageDraw.Draw(im)
    for side in (-1, 1):
        x = im.width / 2 + side * n * 0.47
        hd.rounded_rectangle((x - n * 0.09, n * 0.44, x + n * 0.09, n * 0.56), radius=n * 0.05,
                             outline=(150, 154, 160, 255), width=int(n * 0.025))
    im.alpha_composite(body, ((im.width - n) // 2, 0))
    im = im.resize((int(d * 1.3), d), Image.LANCZOS)
    return shadow(im, blur=12, dx=6, dy=14, opacity=0.4)


def wood(h, w, seed, base=(196, 140, 84)):
    n = _noise(h, w, 22, seed, 3, stretch=(4.0, 0.3))
    grain = 0.5 + 0.5 * np.sin(n * 26)
    return np.array(base, np.float32)[None, None, :] * (0.78 + 0.28 * grain[..., None])


def bowl(w=420, seed=0) -> Image.Image:
    """Wooden mixing bowl, three-quarter view."""
    s = SS
    W2, H2 = w * s, int(w * 0.62) * s
    ys, xs = np.mgrid[0:H2, 0:W2].astype(np.float32)
    cx, ry_top = W2 / 2, H2 * 0.2
    rim = ((xs - cx) / (W2 * 0.49)) ** 2 + ((ys - ry_top) / (H2 * 0.18)) ** 2 <= 1
    body = (((xs - cx) / (W2 * 0.49)) ** 2 + ((ys - ry_top) / (H2 * 0.78)) ** 2 <= 1) & (ys >= ry_top)
    inner = ((xs - cx) / (W2 * 0.45)) ** 2 + ((ys - ry_top) / (H2 * 0.155)) ** 2 <= 1
    col = wood(H2, W2, seed)
    u = (xs - cx) / (W2 * 0.49)
    col *= (0.72 + 0.4 * np.cos(u * 1.4 + 0.4))[..., None]
    col = np.where(inner[..., None], col * 0.62, col)
    a = ((rim | body).astype(np.float32)) * 255
    im = Image.fromarray(np.dstack([np.clip(col, 0, 255), a]).astype(np.uint8), "RGBA")
    im = im.filter(ImageFilter.SMOOTH).resize((w, int(w * 0.62)), Image.LANCZOS)
    return shadow(im, blur=12, dx=6, dy=14, opacity=0.4)


def spoon(length=420, seed=0, angle=35) -> Image.Image:
    """Wooden spoon."""
    s = SS
    L = length * s
    im = Image.new("RGBA", (L, int(L * 0.3)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    h = im.height
    d.rounded_rectangle((0, h / 2 - L * 0.025, L * 0.7, h / 2 + L * 0.025), radius=L * 0.025, fill=(255, 255, 255, 255))
    d.ellipse((L * 0.62, h / 2 - L * 0.1, L * 0.995, h / 2 + L * 0.1), fill=(255, 255, 255, 255))
    a = im.getchannel("A")
    col = wood(im.height, im.width, seed, (206, 150, 92))
    ys = np.mgrid[0:im.height, 0:im.width][0].astype(np.float32)
    col *= (1.08 - 0.35 * np.abs(ys - h / 2) / (L * 0.1))[..., None].clip(0.6, 1.1)
    out = Image.fromarray(np.dstack([np.clip(col, 0, 255), np.array(a)]).astype(np.uint8), "RGBA")
    out = out.resize((length, int(length * 0.3)), Image.LANCZOS).rotate(angle, resample=Image.BICUBIC, expand=True)
    return shadow(out, blur=8, dx=5, dy=10, opacity=0.35)


# ------------------------------------------------------------------ paper goods
def torn_poly(w, h, jag=7, seed=0, inset=0):
    """Polygon for a torn paper patch of w x h."""
    r = rng("torn", seed, w, h)
    pts = []
    for side in range(4):
        n = max(3, int((w if side % 2 == 0 else h) / 26))
        for i in range(n):
            p = i / n
            j = r.uniform(-jag, jag)
            if side == 0:
                pts.append((inset + p * (w - 2 * inset), inset + abs(j)))
            elif side == 1:
                pts.append((w - inset - abs(j), inset + p * (h - 2 * inset)))
            elif side == 2:
                pts.append((w - inset - p * (w - 2 * inset), h - inset - abs(j)))
            else:
                pts.append((inset + abs(j), h - inset - p * (h - 2 * inset)))
    return pts


def sticky_note(w=380, title="Step 1:", lines=(), seed=0, title_color=(232, 72, 120)) -> Image.Image:
    """Yellow sticky note with a handwritten step list."""
    s = SS
    im = Image.new("RGBA", (w * s, w * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, w * s, w * s), fill=(252, 238, 128, 255))
    arr = np.array(im, np.float32)
    g = np.linspace(1.0, 0.9, w * s)[:, None]
    arr[..., :3] *= g[..., None]
    im = Image.fromarray(arr.astype(np.uint8), "RGBA")
    d = ImageDraw.Draw(im)
    ft, fl = font("hand", int(w * 0.105) * s), font("hand", int(w * 0.095) * s)
    y = int(w * 0.09) * s
    d.text((int(w * 0.08) * s, y), title, font=ft, fill=title_color + (255,))
    y += int(w * 0.15) * s
    for ln in lines:
        d.text((int(w * 0.07) * s, y), ln, font=fl, fill=(24, 22, 30, 255))
        y += int(w * 0.13) * s
    im = im.resize((w, w), Image.LANCZOS)
    return shadow(paper_grain(im, 5, seed), blur=10, dx=6, dy=12, opacity=0.35)


def tape_label(text, size=56, color=(250, 214, 64), seed=0, text_color=(255, 255, 255), outline=(20, 16, 16),
               kind="serif_bold") -> Image.Image:
    """A strip of coloured masking tape with outlined serif text ("Today's menu:", "Episode 1")."""
    f = font(kind, size)
    tw = int(ImageDraw.Draw(Image.new("L", (1, 1))).textlength(text, font=f))
    w, h = tw + int(size * 0.9), int(size * 1.45)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon(torn_poly(w, h, 5, seed), fill=color + (240,))
    d.text((w / 2, h / 2), text, font=f, fill=text_color, anchor="mm", stroke_width=max(2, size // 14),
           stroke_fill=outline)
    return shadow(paper_grain(im, 6, seed), blur=6, dx=3, dy=6, opacity=0.3)


def show_sign(line1="Cooking", line2="with", accent="Claude", w=520, seed=0) -> Image.Image:
    """Green oval show sign with a rough white paper border: 'Cooking / with <Accent>'."""
    s = SS
    h = int(w * 0.56)
    im = Image.new("RGBA", (w * s, h * s), (0, 0, 0, 0))
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).ellipse((10 * s, 10 * s, w * s - 10 * s, h * s - 10 * s), fill=255)
    big = m.filter(ImageFilter.MaxFilter(2 * 7 * s + 1))
    white = Image.new("RGBA", im.size, (250, 248, 240, 255))
    white.putalpha(big)
    im.alpha_composite(white)
    green = Image.new("RGBA", im.size, (92, 140, 44, 255))
    green.putalpha(m)
    im.alpha_composite(green)
    d = ImageDraw.Draw(im)
    f1 = font("round_hand", int(w * 0.15) * s)
    f2 = font("round_hand", int(w * 0.15) * s)
    d.text((w * s * 0.5, h * s * 0.36), line1, font=f1, fill=(255, 255, 255, 255), anchor="mm")
    lw = d.textlength(line2 + " ", font=f2)
    aw = d.textlength(accent, font=f2)
    x0 = w * s * 0.5 - (lw + aw) / 2
    d.text((x0, h * s * 0.64), line2 + " ", font=f2, fill=(255, 255, 255, 255), anchor="lm")
    d.text((x0 + lw, h * s * 0.64), accent, font=f2, fill=(255, 214, 72, 255), anchor="lm")
    im = im.resize((w, h), Image.LANCZOS)
    return shadow(paper_grain(im, 6, seed), blur=10, dx=6, dy=12, opacity=0.35)


def chalkboard(w=520, h=640, lines=(), title=None, seed=0) -> Image.Image:
    """Slate menu board in a wooden frame with chalk handwriting."""
    s = SS
    im = Image.new("RGBA", (w * s, h * s), (0, 0, 0, 0))
    fr = int(w * 0.07) * s
    wd = wood(h * s, w * s, seed, (150, 92, 48))
    frame = Image.fromarray(np.dstack([wd, np.full((h * s, w * s), 255, np.float32)]).astype(np.uint8), "RGBA")
    im.alpha_composite(frame)
    n = _noise(h * s - 2 * fr, w * s - 2 * fr, 60, seed, 3)
    slate = np.array([42, 50, 48], np.float32) * (0.85 + 0.35 * n[..., None])
    chalk_dust = np.clip((_noise(h * s - 2 * fr, w * s - 2 * fr, 25, seed + 1, 2) - 0.6) * 0.6, 0, 1)
    slate = slate + 120 * chalk_dust[..., None]
    im.paste(Image.fromarray(np.clip(slate, 0, 255).astype(np.uint8), "RGB"), (fr, fr))
    d = ImageDraw.Draw(im)
    y = fr + int(h * 0.06) * s
    if title:
        f = font("chalk", int(w * 0.13) * s)
        d.text((w * s / 2, y), title, font=f, fill=(242, 242, 236, 255), anchor="mt")
        y += int(w * 0.18) * s
        d.line((w * s * 0.25, y - int(w * 0.03) * s, w * s * 0.75, y - int(w * 0.03) * s), fill=(235, 235, 230, 200),
               width=3 * s)
    f = font("chalk", int(w * 0.062) * s)
    for ln in lines:
        d.text((fr + int(w * 0.06) * s, y), ln, font=f, fill=(236, 236, 230, 240))
        y += int(w * 0.09) * s
    im = im.resize((w, h), Image.LANCZOS)
    return shadow(im, blur=12, dx=6, dy=14, opacity=0.4)


def star(d=70, color=(255, 205, 60), seed=0) -> Image.Image:
    """Gold paper star with a light facet."""
    s = 4
    n = d * s
    pts, hi = [], []
    for k in range(10):
        r = n / 2 if k % 2 == 0 else n / 2 * 0.46
        a = math.radians(-90 + 36 * k)
        pts.append((n / 2 + r * math.cos(a), n / 2 + r * math.sin(a)))
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    dr.polygon(pts, fill=color + (255,))
    dark = tuple(int(c * 0.78) for c in color) + (255,)
    for k in range(0, 10, 2):    # facet: shade the right half of each arm
        dr.polygon([(n / 2, n / 2), pts[k], pts[(k + 1) % 10]], fill=dark)
    return shadow(im.resize((d, d), Image.LANCZOS), blur=4, dx=2, dy=4, opacity=0.3)


def sparkle(d=60, color=(255, 255, 255)) -> Image.Image:
    """Four-point twinkle."""
    s = 4
    n = d * s
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    c = n / 2
    for a in (0, 90):
        ra = math.radians(a)
        p = [(c + math.cos(ra) * c, c + math.sin(ra) * c), (c + math.cos(ra + 1.5708) * c * 0.12,
             c + math.sin(ra + 1.5708) * c * 0.12), (c - math.cos(ra) * c, c - math.sin(ra) * c),
             (c - math.cos(ra + 1.5708) * c * 0.12, c - math.sin(ra + 1.5708) * c * 0.12)]
        dr.polygon(p, fill=color + (255,))
    return im.resize((d, d), Image.LANCZOS)


def arrow(w=300, color=(250, 248, 240), seed=0, flip=False) -> Image.Image:
    """Hand-drawn brush arrow (curved shaft + two strokes for the head)."""
    s = 3
    im = Image.new("RGBA", (w * s, int(w * 0.5) * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = rng("arrow", seed)
    pts = []
    for i in range(30):
        p = i / 29
        x = (0.08 + 0.86 * p) * w * s
        y = (0.62 - 0.32 * math.sin(p * math.pi * 0.9) + r.uniform(-0.006, 0.006)) * w * 0.5 * s
        pts.append((x, y))
    lw = int(w * 0.045) * s
    d.line(pts, fill=color + (255,), width=lw, joint="curve")
    hx, hy = pts[0]
    d.line((hx, hy, hx + w * 0.16 * s, hy - w * 0.1 * s), fill=color + (255,), width=lw)
    d.line((hx, hy, hx + w * 0.17 * s, hy + w * 0.06 * s), fill=color + (255,), width=lw)
    im = im.resize((w, int(w * 0.5)), Image.LANCZOS)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return shadow(im, blur=4, dx=2, dy=4, opacity=0.35)


def mustache(w=300, color=(22, 18, 16), hair=0.0) -> Image.Image:
    """Curly handlebar moustache (vector): a thick tapering stroke each side ending in a curl.
    hair>0 adds fine strand texture and a lighter sheen (realistic brown look)."""
    s = 4
    W2, H2 = w * s, int(w * 0.42) * s
    im = Image.new("RGBA", (W2, H2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for side in (-1, 1):
        n = 140
        for i in range(n):
            p = i / (n - 1)
            if p < 0.72:                      # body: out and slightly down
                q = p / 0.72
                x = W2 / 2 + side * q * W2 * 0.36
                y = H2 * (0.38 + 0.2 * math.sin(q * math.pi * 0.9))
                r = H2 * (0.2 * (1 - q) ** 0.6 + 0.05)
            else:                             # tip: curl outward, up and back in
                q = (p - 0.72) / 0.28
                rad = H2 * 0.13
                ex = W2 / 2 + side * W2 * 0.36
                ey = H2 * (0.38 + 0.2 * math.sin(math.pi * 0.9))
                a = math.radians(90 - q * 250)
                x = ex + side * rad * math.cos(a)
                y = ey - rad + rad * math.sin(a)
                r = H2 * 0.05 * (1 - 0.45 * q)
            d.ellipse((x - r, y - r, x + r, y + r), fill=color + (255,))
    if hair:
        arr = np.array(im).astype(np.float32)
        strands = _noise(H2, W2, 3, 7, 2, stretch=(6.0, 0.25))
        sheen = np.clip(1.0 - np.abs(np.linspace(-1, 1, H2))[:, None] * 1.4, 0, 1)
        arr[..., :3] *= (0.72 + 0.55 * hair * strands[..., None]) * (0.9 + 0.35 * sheen[..., None])
        im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
    return shadow(im.resize((w, int(w * 0.42)), Image.LANCZOS), blur=3, dx=2, dy=3, opacity=0.3)


def burst(d=360, color=(252, 214, 40), points=11, inner=0.55, seed=0) -> Image.Image:
    """A flat paper starburst (comic 'pow' shape) to put behind a key word or head."""
    r = rng("burst", seed)
    s = 3
    n = d * s
    pts = []
    for k in range(points * 2):
        rad = n / 2 * (1.0 if k % 2 == 0 else inner * r.uniform(0.9, 1.1))
        a = math.pi * k / points + r.uniform(-0.05, 0.05)
        pts.append((n / 2 + rad * math.cos(a), n / 2 + rad * math.sin(a)))
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(im).polygon(pts, fill=color + (255,))
    return shadow(paper_grain(im.resize((d, d), Image.LANCZOS), 5, seed), blur=6, dx=3, dy=6, opacity=0.25)


def arrow_clean(w=300, color=(255, 255, 255), curve=0.35, thickness=None, flip=False) -> Image.Image:
    """A clean hand-drawn arrow: one smooth curved stroke with round caps and a two-stroke head."""
    s = 4
    h = int(w * 0.55)
    im = Image.new("RGBA", (w * s, h * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    lw = (thickness or max(6, w // 26)) * s
    pts = []
    for i in range(80):
        p = i / 79
        x = (0.1 + 0.8 * p) * w * s
        y = (0.7 - curve * math.sin(p * math.pi)) * h * s
        pts.append((x, y))
    d.line(pts, fill=color + (255,), width=lw, joint="curve")
    for (x, y) in (pts[0], pts[-1]):
        d.ellipse((x - lw / 2, y - lw / 2, x + lw / 2, y + lw / 2), fill=color + (255,))
    hx, hy = pts[0]
    tx, ty = pts[4]
    ang = math.atan2(ty - hy, tx - hx)
    for da in (0.55, -0.55):
        ex, ey = hx + math.cos(ang + da) * w * 0.13 * s, hy + math.sin(ang + da) * w * 0.13 * s
        d.line((hx, hy, ex, ey), fill=color + (255,), width=lw)
        d.ellipse((ex - lw / 2, ey - lw / 2, ex + lw / 2, ey + lw / 2), fill=color + (255,))
    d.ellipse((hx - lw / 2, hy - lw / 2, hx + lw / 2, hy + lw / 2), fill=color + (255,))
    im = im.resize((w, h), Image.LANCZOS)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return shadow(im, blur=4, dx=0, dy=3, opacity=0.28)


def road(path, widths, progress=1.0, size=(990, 1588), asphalt=(74, 74, 80)) -> Image.Image:
    """A winding paper-collage road along `path` (list of (x, y), near end first) drawn up to `progress` (0..1)
    of its length: asphalt, white edge lines and a dashed yellow centre line. widths: (near, far) in px."""
    s = 2
    W2, H2 = size[0] * s, size[1] * s
    pts = [(x * s, y * s) for x, y in path]
    # Catmull-Rom smoothing
    sm = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for k in range(12):
            t = k / 12
            t2, t3 = t * t, t * t * t
            sm.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                   + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    sm.append(pts[-1])
    n = max(2, int(len(sm) * max(0.0, min(1.0, progress))))
    sm = sm[:n]
    im = Image.new("RGBA", (W2, H2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    w0, w1 = widths[0] * s, widths[1] * s
    total = len(path) * 12
    for layer in ("edge", "asphalt", "dash"):
        for i in range(len(sm) - 1):
            f = i / total
            w = w0 + (w1 - w0) * f
            if layer == "edge":
                d.line((sm[i], sm[i + 1]), fill=(236, 236, 232, 255), width=int(w + 2 * s * max(1.0, w / 30)))
            elif layer == "asphalt":
                d.line((sm[i], sm[i + 1]), fill=asphalt + (255,), width=int(w))
            elif (i // 3) % 2 == 0:
                d.line((sm[i], sm[i + 1]), fill=(240, 196, 60, 255), width=max(1, int(w * 0.07)))
    for (x, y), w in ((sm[0], w0), (sm[-1], w0 + (w1 - w0) * (len(sm) / total))):
        d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=asphalt + (255,))
    return im.resize(size, Image.LANCZOS)


def stopwatch(d=170, angle=0.0) -> Image.Image:
    """A little chrome stopwatch: white dial, tick marks, crown and side button, a red hand at `angle` degrees."""
    s = 4
    n = d * s
    H2 = int(n * 1.22)
    im = Image.new("RGBA", (n, H2), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    cx, cy, r = n / 2, H2 - n / 2, n * 0.46
    # crown + side button
    dr.rounded_rectangle((cx - n * 0.07, cy - r - n * 0.17, cx + n * 0.07, cy - r - n * 0.06), radius=n * 0.02,
                         fill=(175, 178, 184, 255))
    dr.rounded_rectangle((cx - n * 0.12, cy - r - n * 0.21, cx + n * 0.12, cy - r - n * 0.15), radius=n * 0.02,
                         fill=(150, 153, 160, 255))
    bx, by = cx + r * 0.78, cy - r * 0.78
    dr.ellipse((bx - n * 0.06, by - n * 0.06, bx + n * 0.06, by + n * 0.06), fill=(160, 163, 170, 255))
    # case and dial
    dr.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(120, 124, 132, 255))
    dr.ellipse((cx - r * 0.93, cy - r * 0.93, cx + r * 0.93, cy + r * 0.93), fill=(210, 213, 218, 255))
    dr.ellipse((cx - r * 0.86, cy - r * 0.86, cx + r * 0.86, cy + r * 0.86), fill=(252, 251, 247, 255))
    for k in range(60):
        a = math.radians(k * 6 - 90)
        r0 = r * (0.72 if k % 5 == 0 else 0.78)
        dr.line((cx + r0 * math.cos(a), cy + r0 * math.sin(a), cx + r * 0.83 * math.cos(a), cy + r * 0.83 * math.sin(a)),
                fill=(30, 30, 34, 255), width=int(s * (2.2 if k % 5 == 0 else 1)))
    a = math.radians(angle - 90)
    dr.line((cx - r * 0.12 * math.cos(a), cy - r * 0.12 * math.sin(a), cx + r * 0.7 * math.cos(a),
             cy + r * 0.7 * math.sin(a)), fill=(222, 44, 50, 255), width=int(s * 3))
    dr.ellipse((cx - n * 0.035, cy - n * 0.035, cx + n * 0.035, cy + n * 0.035), fill=(222, 44, 50, 255))
    # a little glare
    dr.arc((cx - r * 0.8, cy - r * 0.8, cx + r * 0.8, cy + r * 0.8), 200, 250, fill=(255, 255, 255, 170),
           width=int(s * 3))
    return shadow(im.resize((d, int(d * 1.22)), Image.LANCZOS), blur=5, dx=3, dy=6, opacity=0.35)

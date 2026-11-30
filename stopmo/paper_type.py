"""Collage type: words that look cut out of magazines and notebooks.

ransom()   black condensed serif on a torn white paper scrap ("This" "stop-motion" "trend?")
lined()    the same on a torn scrap of ruled notebook paper ("I'm")
script()   pink brush script with a dark outline on a torn scrap (the name)
tag()      a pink paper tag with a dark serif ("a creator")
caption()  white serif with a black outline, no paper (one-word captions under the host)
stamp()    chunky stamp lettering on a torn scrap ("ORDER UP")
"""
from __future__ import annotations

from PIL import Image, ImageDraw

from .core import font, paper_grain, shadow
from .props import torn_poly

INK = (18, 16, 18)
PAPER = (246, 244, 238)
PINK = (238, 128, 170)


def _measure(text, f):
    d = ImageDraw.Draw(Image.new("L", (1, 1)))
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    return l, t, r, b


def _word_img(text, f, fill, stroke=0, stroke_fill=None, condense=1.0):
    l, t, r, b = _measure(text, f)
    m = stroke + 4
    im = Image.new("RGBA", (r - l + 2 * m, b - t + 2 * m), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((m - l, m - t), text, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    if condense != 1.0:
        im = im.resize((max(1, round(im.width * condense)), im.height), Image.LANCZOS)
    return im


def _on_scrap(word: Image.Image, padx, pady, paper=PAPER, seed=0, jag=6, ruled=False, grain=7, shadowed=True):
    w, h = word.width + 2 * padx, word.height + 2 * pady
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon(torn_poly(w, h, jag, seed), fill=paper + (255,))
    if ruled:   # notebook paper: blue rules + a red margin
        for y in range(int(h * 0.18), h, max(10, h // 6)):
            d.line((0, y, w, y), fill=(150, 176, 222, 255), width=2)
        d.line((int(w * 0.1), 0, int(w * 0.1), h), fill=(226, 120, 120, 255), width=2)
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).polygon(torn_poly(w, h, jag, seed), fill=255)
        im.putalpha(mask)
    im = paper_grain(im, grain, seed)
    im.alpha_composite(word, (padx, pady))
    return shadow(im, blur=5, dx=3, dy=6, opacity=0.33) if shadowed else im


def ransom(text, size=96, seed=0, condense=0.8, paper=PAPER, ink=INK, shadowed=True) -> Image.Image:
    f = font("serif_bold", size)
    w = _word_img(text, f, ink, condense=condense)
    return _on_scrap(w, int(size * 0.16), int(size * 0.1), paper, seed, shadowed=shadowed)


def lined(text, size=110, seed=0) -> Image.Image:
    f = font("serif_bold", size)
    w = _word_img(text, f, INK, condense=0.82)
    return _on_scrap(w, int(size * 0.25), int(size * 0.14), (248, 248, 246), seed, ruled=True)


def script(text, size=150, color=PINK, outline=(40, 24, 34), seed=0) -> Image.Image:
    f = font("script", size)
    w = _word_img(text, f, color + (255,), stroke=max(3, size // 26), stroke_fill=outline + (255,))
    return _on_scrap(w, int(size * 0.14), int(size * 0.02), PAPER, seed, jag=9)


def tag(text, size=60, bg=PINK, ink=(40, 20, 30), seed=0) -> Image.Image:
    f = font("serif", size)
    w = _word_img(text, f, ink + (255,), condense=0.86)
    pw, ph = w.width + int(size * 0.5), w.height + int(size * 0.3)
    im = Image.new("RGBA", (pw, ph), bg + (255,))
    im = paper_grain(im, 6, seed)
    im.alpha_composite(w, ((pw - w.width) // 2, (ph - w.height) // 2))
    return shadow(im, blur=4, dx=3, dy=5, opacity=0.3)


def caption(text, size=64, fill=(255, 255, 255), outline=INK, condense=0.88) -> Image.Image:
    f = font("serif", size)
    return _word_img(text, f, fill + (255,), stroke=max(2, size // 13), stroke_fill=outline + (255,),
                     condense=condense)


def stamp(text, size=92, seed=0, ink=INK) -> Image.Image:
    f = font("stamp", size)
    w = _word_img(text, f, ink + (255,), condense=0.92)
    return _on_scrap(w, int(size * 0.3), int(size * 0.18), PAPER, seed, jag=10, grain=10)


def clean(text, size=72, fill=(255, 255, 255), weight=None, shadow_opacity=0.22) -> Image.Image:
    """Clean caption: light italic sans, white, NO outline (a faint soft shadow keeps it legible on sky)."""
    f = font("clean_italic", size, weight)
    w = _word_img(text, f, fill + (255,))
    return shadow(w, blur=max(3, size // 14), dx=0, dy=max(1, size // 30), opacity=shadow_opacity) \
        if shadow_opacity else w


def round_caption(text, size=72, fill=(255, 255, 255), weight=600, shadow_opacity=0.3) -> Image.Image:
    """Rounder, easier-to-read serif caption (New York semibold), white, no outline."""
    f = font("round_serif", size, weight)
    w = _word_img(text, f, fill + (255,))
    return shadow(w, blur=max(3, size // 12), dx=0, dy=max(1, size // 26), opacity=shadow_opacity)


_LETTER_FONTS = ["serif_bold", "stamp", "serif", "serif_bold", "stamp"]


def ransom_letters(text, size=90, seed=0) -> Image.Image:
    """A ransom-note word: every letter cut from a different scrap (mixed fonts, sizes, tilts, paper tones)."""
    from .core import rng
    r = rng("letters", text, seed)
    pieces = []
    for i, ch in enumerate(text):
        if ch == " ":
            pieces.append(None)
            continue
        kind = _LETTER_FONTS[int(r.integers(len(_LETTER_FONTS)))]
        sz = int(size * r.uniform(0.82, 1.08))
        inverted = r.random() < 0.25
        ink, paper = ((246, 244, 238), (22, 20, 22)) if inverted else (INK, (246, 244, 238) if r.random() < 0.7
                                                                         else (236, 228, 205))
        w = _word_img(ch, font(kind, sz), ink + (255,))
        scrap = _on_scrap(w, int(sz * 0.1), int(sz * 0.06), paper, seed * 31 + i, jag=4, shadowed=False)
        pieces.append(scrap.rotate(float(r.uniform(-9, 9)), resample=Image.BICUBIC, expand=True))
    gap = int(size * 0.01)
    W = sum(p.width if p else int(size * 0.3) for p in pieces) + gap * len(pieces)
    H = max(p.height for p in pieces if p) + int(size * 0.2)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    x = 0
    for i, p in enumerate(pieces):
        if p is None:
            x += int(size * 0.3)
            continue
        out.alpha_composite(p, (x, int((H - p.height) / 2 + r.uniform(-size * 0.06, size * 0.06))))
        x += p.width - int(size * 0.06) + gap
    return shadow(out.crop(out.getchannel("A").getbbox()), blur=5, dx=3, dy=6, opacity=0.33)

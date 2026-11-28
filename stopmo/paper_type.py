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


def _on_scrap(word: Image.Image, padx, pady, paper=PAPER, seed=0, jag=6, ruled=False, grain=7):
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
    return shadow(im, blur=5, dx=3, dy=6, opacity=0.33)


def ransom(text, size=96, seed=0, condense=0.8, paper=PAPER, ink=INK) -> Image.Image:
    f = font("serif_bold", size)
    w = _word_img(text, f, ink, condense=condense)
    return _on_scrap(w, int(size * 0.16), int(size * 0.1), paper, seed)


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

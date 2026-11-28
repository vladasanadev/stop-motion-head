"""A dark AI-chat home screen for the split-screen opener: greeting, input box, attached selfies, a prompt
typing itself, model pill, mic and send buttons. Drawn at 3x and downsampled so every edge is clean.

No vendor branding is bundled. Pass your own `logo` image (the app you are demoing) if you want one.
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SS = 3
BG = (22, 19, 21)
BOX_BORDER = (54, 50, 55)
BOX_FILL = (25, 22, 24)
PILL = (40, 37, 41)
TEXT = (238, 234, 238)
TEXT_DIM = (146, 141, 149)
GREET = (214, 208, 198)
ACCENT = (201, 100, 66)
WHITE = (246, 244, 246)
SERIF = ["/System/Library/Fonts/Supplemental/Charter.ttc", "/System/Library/Fonts/Supplemental/Georgia.ttf",
         "DejaVuSerif.ttf"]
SANS = ["/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/Helvetica.ttc", "DejaVuSans.ttf"]


@lru_cache(None)
def _font(cands: tuple, size: int, weight=None):
    for p in cands:
        try:
            f = ImageFont.truetype(p, int(size))
            if weight and p.endswith("SFNS.ttf"):
                f.set_variation_by_axes([100, 96, 400, weight])
            return f
        except OSError:
            continue
    return ImageFont.load_default()


@lru_cache(None)
def _logo(path: str, size: int):
    im = Image.open(path).convert("RGBA")
    im = im.crop(im.getbbox())
    return im.resize((size, size), Image.LANCZOS)


def _circle(d, cx, cy, r, fill):
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=fill)


def _mic(d, cx, cy, s, color):
    w = int(3.2 * s)
    d.rounded_rectangle((cx - 7 * s, cy - 16 * s, cx + 7 * s, cy + 4 * s), radius=7 * s, outline=color, width=w)
    d.arc((cx - 12 * s, cy - 10 * s, cx + 12 * s, cy + 11 * s), 0, 180, fill=color, width=w)
    d.line((cx, cy + 11 * s, cx, cy + 17 * s), fill=color, width=w)


def panel(w=1080, h=960, greeting="Evening", logo=None, thumbs=(), text="", caret=True, model=("Model", "Medium"),
          pressed=False, accent=ACCENT, text_size=46, thumb_size=170, wrap=980) -> Image.Image:
    """One frame of the chat home screen (RGB, w x h). thumbs: list of PIL images shown as attachments.
    text_size / thumb_size (design units at 1080 wide) enlarge the input box contents for small windows."""
    s = SS
    k = w / 1080
    img = Image.new("RGB", (w * s, h * s), BG)
    d = ImageDraw.Draw(img)
    S = lambda v: int(round(v * k * s))  # noqa: E731  (design units -> supersampled pixels)

    line_h = text_size * 1.3
    box_h = 20 + thumb_size + 30 + 2 * line_h + 24 + 110
    box_top, box_bot = h / k - 24 - box_h, h / k - 24
    ly = max(120, box_top * 0.36)
    gy = ly + 120
    if logo:
        lg = _logo(str(logo), S(90))
        img.paste(lg, (S(540) - lg.width // 2, S(ly) - lg.height // 2), lg)
    f = _font(tuple(SERIF), S(60))
    d.text((S(540), S(gy)), greeting, font=f, fill=GREET, anchor="mm")

    d.rounded_rectangle((S(22), S(box_top), S(1058), S(box_bot)), radius=S(52), fill=BOX_FILL, outline=BOX_BORDER,
                        width=S(2))
    by = box_bot - 62
    _circle(d, S(85), S(by), S(45), PILL)
    d.line((S(70), S(by), S(100), S(by)), fill=WHITE, width=S(3))
    d.line((S(85), S(by - 15), S(85), S(by + 15)), fill=WHITE, width=S(3))
    fm = _font(tuple(SANS), S(34), 450)
    m1, m2 = model
    pw = d.textlength(f"{m1} {m2}", font=fm) / s / k + 84
    d.rounded_rectangle((S(150), S(by - 45), S(150 + pw), S(by + 45)), radius=S(45), fill=PILL)
    d.text((S(192), S(by)), m1, font=fm, fill=TEXT, anchor="lm")
    d.text((S(192) + d.textlength(m1 + " ", font=fm), S(by)), m2, font=fm, fill=TEXT_DIM, anchor="lm")
    _circle(d, S(885), S(by), S(45), PILL)
    _mic(d, S(885), S(by), max(1, int(s * k)), WHITE)
    r = 45 * (0.86 if pressed else 1.0)
    _circle(d, S(995), S(by), S(r), accent)
    for (x0, y0, x1, y1) in ((995, by + 17, 995, by - 17), (980, by - 2, 995, by - 17), (1010, by - 2, 995, by - 17)):
        d.line((S(x0), S(y0), S(x1), S(y1)), fill=WHITE, width=S(3.6))

    # attachments: a row of rounded thumbnails, newest last
    tx = 40
    for th in thumbs:
        sz = thumb_size
        t = th.convert("RGB")
        side = min(t.size)
        t = t.crop(((t.width - side) // 2, (t.height - side) // 3, (t.width + side) // 2, (t.height - side) // 3 + side))
        t = t.resize((S(sz), S(sz)), Image.LANCZOS)
        m = Image.new("L", t.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, t.width - 1, t.height - 1), radius=S(28), fill=255)
        img.paste(t, (S(tx), S(box_top + 20)), m)
        tx += sz + 16
        if tx + sz > 1050:
            break
    ty = box_top + 20 + thumb_size + 30 + line_h / 2
    ft = _font(tuple(SANS), S(text_size), 400)
    # wrap typed text to two lines inside the box
    lines, cur = [], ""
    for word in text.split(" "):
        test = (cur + " " + word).strip()
        if d.textlength(test, font=ft) > S(wrap) and cur:
            lines.append(cur)
            cur = word
        else:
            cur = test
    lines.append(cur)
    lines = lines[-2:]
    y0 = ty
    for i, ln in enumerate(lines):
        d.text((S(52), S(y0 + i * line_h)), ln, font=ft, fill=TEXT, anchor="lm")
    if caret:
        cx = S(52) + d.textlength(lines[-1], font=ft) + S(5)
        cy = y0 + (len(lines) - 1) * line_h
        d.rectangle((cx, S(cy - text_size * 0.6), cx + S(3), S(cy + text_size * 0.6)), fill=(200, 196, 202))
    return img.resize((w, h), Image.LANCZOS)


def typing(text: str, t0: float, cps=16.0):
    """Characters of `text` visible at time t (typing at `cps` characters per second, starting at t0)."""
    def at(t):
        n = int(max(0.0, t - t0) * cps)
        return text[:n]
    return at

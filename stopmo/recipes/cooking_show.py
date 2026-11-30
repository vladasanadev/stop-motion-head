"""Recipe: "Cooking with <App>", a paper stop-motion cooking show that teaches a trend in ~25 s.

Scenes (pick per beat with "scene"):
  split_hook   top: chat app home screen, selfies attach, the prompt types itself, send.
               bottom: the host's paper body (expressions swapping) holding a prop on its palm, a school-board
               cutting mat, ransom-note words on their spoken words, a burst word, then on "wait" a dropped prop
               and an animated collage card (layers slide in smoothly, the line lands in its text box).
               Without a card it falls back to a tray + mat with the swapping head and a "make it in" sticker.
  intro_title  host body + "I'm" + <name>, then the show sign (an image or drawn), episode label, stars and a
               pot or bowl with the app badge.
  menu         "Today's menu:" tape, host head, a pot holding a head (image or swapping paper heads), caption
               + a clean hand-drawn arrow.
  step         silver platter with a window (chat UI or a cutting mat with a print sequence), a sticky note, the
               host in the corner with a spoon, one-word captions. content: attach | prompt | nudge | serve
  cta          host head, "Comment", a stamped keyword, the line and a sign-off.

Every element is cued to a word of the beat's `say` text (see timing.py), so the same spec renders before the
voiceover exists (estimated pace) and re-times itself when the audio is added.

Named images: put any picture under assets.images ({"cake": "props/cake.png"}) and refer to it by name in beats
(held prop, dropped prop, sign, pot, cards, print frames, card layers). Cut-outs: give an already-transparent
PNG, or add "cut": "subject" | "person" to cut it out automatically: {"cake": {"path": "cake.jpg", "cut": "subject"}}.
"""
from __future__ import annotations

import glob
import hashlib
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

from .. import chatui, paper_type as ty, props as pr
from ..core import ANIM_FPS, H, W, El, ease_back, ease_out, fit, place, sequence, shadow, step, trim
from ..cutout import cutout
from ..heads import head_set
from ..render import Reel, q
from ..timing import Cues, norm, transcribe, words_of

SPLIT = 900                       # height of the chat panel in the split-screen opener
POPS = ["pop", "pop2", "pop3"]    # rotate pops so repeated snaps never sound identical


# ====================================================================== assets
class Assets:
    def __init__(self, spec, root: Path):
        a = spec["assets"]
        self.spec = spec
        self.root = root
        self.cache = root / ".stopmo-cache"
        self.cache.mkdir(exist_ok=True)
        self.selfies = sorted(glob.glob(str(root / a["selfies"])))
        if len(self.selfies) < 2:
            raise SystemExit(f"need at least 2 photos (the more the better), found {len(self.selfies)} at "
                             f"{a['selfies']}")
        self.logo = (root / a["logo"]) if a.get("logo") else None
        self.host_head_src = (root / a["host_head"]) if a.get("host_head") else None
        self.host_body_src = (root / a["host_body"]) if a.get("host_body") else None
        self.images = a.get("images", {})
        style = spec.get("style", {})
        self.bw = style.get("bw_heads", False)

    def _png(self, key, make):
        h = hashlib.md5(key.encode()).hexdigest()[:10]
        p = self.cache / f"{h}.png"
        if p.exists():
            return Image.open(p).convert("RGBA")
        im = make()
        im.save(p)
        return im

    @lru_cache(None)
    def img(self, name):
        """A named image from assets.images (or a path), trimmed to its content; cut out if asked."""
        ent = self.images.get(name, name)
        cut = None
        if isinstance(ent, dict):
            ent, cut = ent["path"], ent.get("cut")
        path = self.root / ent
        if cut:
            return self._png(f"img:{path}:{cut}", lambda: trim(cutout(path, cut, self.cache)))
        im = ImageOps.exif_transpose(Image.open(path)).convert("RGBA")
        return trim(im) if im.getchannel("A").getextrema()[0] < 255 else im

    def has(self, name):
        return bool(name) and (name in self.images or (self.root / str(name)).exists())

    def ingredient_paths(self):
        """Photo files behind spec['ingredients'] (names or paths); falls back to the selfies."""
        names = self.spec.get("ingredients")
        if not names:
            return tuple(self.selfies)
        out = []
        for n in names:
            ent = self.images.get(n, n)
            out.append(str(self.root / (ent["path"] if isinstance(ent, dict) else ent)))
        return tuple(out)

    @lru_cache(None)
    def heads(self, bw=None, paths=None):
        """Aligned paper heads, one per photo (default: the ingredient selfies), cached as PNGs."""
        bw = self.bw if bw is None else bw
        paths = list(paths or self.ingredient_paths())
        key = "heads" + str(bw) + "|".join(paths)
        out, built = [], None
        for i, s in enumerate(paths):
            p = self.cache / f"{hashlib.md5((key + str(i)).encode()).hexdigest()[:10]}.png"
            if not p.exists():
                built = built or head_set(paths, face_px=220, bw=bw, cache_dir=self.cache)
                built[i].save(p)
            out.append(Image.open(p).convert("RGBA"))
        return out

    @lru_cache(None)
    def card_back(self, w, h):
        """The back of a print (shown while a card flips over)."""
        im = Image.new("RGBA", (w, h), (238, 233, 222, 255))
        from ..core import paper_grain
        return paper_grain(im, 8, w)

    @lru_cache(None)
    def host_head(self):
        """The host's floating head (chef hat, moustache...). Falls back to the first selfie as a colour head."""
        if not self.host_head_src:
            return head_set(self.selfies[:1], face_px=220, bw=False, cache_dir=self.cache)[0]

        def make():
            im = trim(cutout(self.host_head_src, "subject", self.cache))
            arr = np.array(im)
            r, g, b = arr[..., 0].astype(int), arr[..., 1].astype(int), arr[..., 2].astype(int)
            arr[..., 1] = np.minimum(g, np.maximum(r, b)).astype(np.uint8)       # green-screen spill off the hair
            return Image.fromarray(arr, "RGBA")
        return self._png("host_head" + str(self.host_head_src), make)

    @lru_cache(None)
    def host_body(self):
        if not self.host_body_src:
            return None
        return self._png("host_body" + str(self.host_body_src),
                         lambda: trim(cutout(self.host_body_src, "subject", self.cache)))

    @lru_cache(None)
    def print_card(self, name, h=300, border=None):
        """Any image printed as a photo with a white border and a soft shadow."""
        im = self.img(name).convert("RGB") if self.has(name) else self.thumb(int(name)).convert("RGB")
        im = fit(im, h=h)
        b = border or max(8, h // 30)
        card = Image.new("RGBA", (im.width + 2 * b, im.height + 2 * b), (250, 249, 245, 255))
        card.paste(im, (b, b))
        return shadow(card, blur=7, dx=4, dy=8, opacity=0.35)

    @lru_cache(None)
    def selfie_card(self, i, size=250):
        """A colour selfie printed as a square photo with a white border."""
        im = ImageOps.exif_transpose(Image.open(self.selfies[i])).convert("RGB")
        side = min(im.size)
        im = im.crop(((im.width - side) // 2, (im.height - side) // 4, (im.width + side) // 2,
                      (im.height - side) // 4 + side)).resize((size, size), Image.LANCZOS)
        b = max(8, size // 18)
        card = Image.new("RGBA", (size + 2 * b, size + 3 * b), (250, 249, 245, 255))
        card.paste(im, (b, b))
        return shadow(card, blur=7, dx=4, dy=8, opacity=0.35)

    @lru_cache(None)
    def thumb(self, i):
        return ImageOps.exif_transpose(Image.open(self.selfies[i])).convert("RGB")

    @lru_cache(None)
    def logo_badge(self, d=150):
        """The app logo on a white paper circle."""
        im = Image.new("RGBA", (d, d), (0, 0, 0, 0))
        ImageDraw.Draw(im).ellipse((0, 0, d - 1, d - 1), fill=(250, 248, 244, 255))
        if self.logo and Path(self.logo).exists():
            lg = Image.open(self.logo).convert("RGBA")
            lg = fit(lg.crop(lg.getbbox()), int(d * 0.62), int(d * 0.62))
            im.alpha_composite(lg, ((d - lg.width) // 2, (d - lg.height) // 2))
        return shadow(im, blur=6, dx=3, dy=6, opacity=0.35)


def _style(spec, key, default):
    return spec.get("style", {}).get(key, default)


def caption(spec, text, size, strong=False):
    """Caption in the spec's caption style: 'clean' (white italic sans, no outline) or 'outline' (serif).
    strong: a deeper soft shadow for busy collage backgrounds (still no outline)."""
    if _style(spec, "captions", "clean") == "clean":
        return ty.clean(text, size, shadow_opacity=0.5 if strong else 0.22)
    return ty.caption(text, size)


# ====================================================================== shared pieces
def _round(im: Image.Image, r=36):
    im = im.convert("RGBA")
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=r, fill=255)
    im.putalpha(m)
    return im


def _window(im: Image.Image, w):
    return shadow(_round(fit(im, w=w), 30), blur=10, dx=5, dy=12, opacity=0.4)


def _chat(assets, spec, w, h, thumbs_at, text_fn, send_at=None, scale_w=None, text_size=46, thumb_size=170,
          wrap=980, thumbs=None):
    """Animated chat panel source: thumbnails appear at thumbs_at[i], text from text_fn(t), send pressed at send_at.
    thumbs: images to attach (default: the selfies)."""
    op = spec.get("opener", {})
    greeting = op.get("greeting", "Hello")
    model = tuple(op.get("model", ["Model", "Medium"]))
    pics = thumbs if thumbs is not None else [assets.thumb(i) for i in range(len(thumbs_at))]

    @lru_cache(None)
    def frame(n, text, pressed, caret):
        im = chatui.panel(w, h, greeting, assets.logo, pics[:n], text, caret, model, pressed, text_size=text_size,
                          thumb_size=thumb_size, wrap=wrap)
        return _window(im, scale_w) if scale_w else im.convert("RGBA")

    def src(t, k):
        n = sum(1 for x in thumbs_at if t >= x)
        pressed = send_at is not None and send_at <= t < send_at + 0.25
        caret = (step(t) // 5) % 2 == 0 and not pressed
        return frame(n, text_fn(t), pressed, caret)
    return src


def _head_seq(assets, hold=3, seed=0, start=0.0):
    return sequence(assets.heads(), hold=hold, start=start, seed=seed)


def _clean(word):
    return word.strip(".,:;!?\"'—") if word not in ("?", "!") else word


def _palm(im: Image.Image):
    """Fingertip of the presenting hand: the right-most opaque point in the 45-65% height band (x, y)."""
    a = np.array(im.getchannel("A")) > 128
    h = a.shape[0]
    best = (0, int(h * 0.55))
    for y in range(int(h * 0.45), int(h * 0.65)):
        xs = np.where(a[y])[0]
        if len(xs) and xs.max() > best[0]:
            best = (int(xs.max()), y)
    return best


def _bodies(A: Assets, spec, beat, height):
    """Host body images for the swap (all aligned on palm + feet), and the shared palm point offset from centre.
    Returns (frames, (palm_dx, palm_dy)) where palm offsets are relative to the frame centre."""
    names = beat.get("bodies") or spec.get("host", {}).get("bodies")
    ims = [A.img(n) for n in names] if names else ([A.host_body()] if A.host_body() is not None else [])
    if not ims:
        return [], (0, 0)
    base = fit(ims[0], h=height)
    bpx, bpy = _palm(base)
    lift = base.height - bpy                      # palm-to-feet distance of the first body
    frames = []
    for im in ims:
        px, py = _palm(im)
        k = lift / max(1, im.height - py)          # same palm-to-feet distance -> same body scale
        im2 = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        px2, py2 = round(px * k), round(py * k)
        # pin palm x and feet to the first body's
        c = Image.new("RGBA", (base.width + 200, max(base.height, im2.height) + 40), (0, 0, 0, 0))
        ox, oy = bpx + 100 - px2, c.height - 20 - im2.height
        c.alpha_composite(im2, (max(0, ox), max(0, oy)))
        frames.append(shadow(c, 8, 5, 10, 0.3))
    fw, fh = frames[0].size
    m = 8 * 2 + 10            # shadow margin
    palm = (bpx + 100 + m - fw / 2, (fh - 2 * m - 20 - base.height) + bpy + m - fh / 2)
    return frames, palm


# ---------------------------------------------------------------------- the animated collage card
class Card:
    """A collage card whose layers animate in smoothly (road draws, clouds slide in, the person slides in) and
    whose text box fills with paper words on their spoken times. Coordinates are in the card art's pixels."""

    def __init__(self, A: Assets, cfg, t0, word_times, width):
        self.A, self.cfg, self.t0 = A, cfg, t0
        bg = A.img(cfg["bg"]).convert("RGBA")
        self.k = width / bg.width
        self.size = (round(bg.width * self.k), round(bg.height * self.k))
        self.bg = bg.resize(self.size, Image.LANCZOS)
        self.layers = []
        for L in cfg.get("layers", []):
            im = A.img(L["img"])
            im = im.resize((max(1, round(im.width * self.k)), max(1, round(im.height * self.k))), Image.LANCZOS)
            self.layers.append((L, im))
        self.road = cfg.get("road")
        self.box = cfg.get("box")
        self.words = []                            # (time, scrap image, x, y) in card pixels
        if self.box and cfg.get("text"):
            self._layout_words(cfg["text"], word_times)

    @lru_cache(None)
    def _road(self, p):
        r = self.road
        return pr.road(r["path"], r.get("widths", (70, 18)), p, (round(self.bg.width / self.k),
                                                                   round(self.bg.height / self.k))).resize(
            self.size, Image.LANCZOS)

    def _layout_words(self, lines, times):
        x0, y0, x1, y1 = [v * self.k for v in self.box]
        size = self.cfg.get("text_size", 60) * self.k
        for _ in range(8):                         # shrink until the widest line fits the box (with padding)
            rows, i = [], 0
            for line in lines:
                scraps = []
                for w in line.split():
                    scraps.append((times[i] if i < len(times) else self.t0 + 0.4 + 0.15 * i,
                                   ty.ransom(w, int(size), seed=40 + i, shadowed=False)))
                    i += 1
                rows.append(scraps)
            gap = size * 0.12
            widest = max(sum(s.width for _, s in sc) + gap * (len(sc) - 1) for sc in rows)
            if widest <= (x1 - x0) * 0.9:
                break
            size *= (x1 - x0) * 0.9 / widest
        lh = (y1 - y0) / max(1, len(rows))
        for r, scraps in enumerate(rows):
            tw = sum(s.width for _, s in scraps) + gap * (len(scraps) - 1)
            x = (x0 + x1) / 2 - tw / 2
            cy = y0 + lh * (r + 0.5)
            for (t, s) in scraps:
                tilt = (-1) ** len(self.words) * 2.5
                self.words.append((t, shadow(s.rotate(tilt, resample=Image.BICUBIC, expand=True), 4, 2, 4, 0.3),
                                   x + s.width / 2, cy + (-1) ** len(self.words) * 3))
                x += s.width + gap

    def __call__(self, t, k):
        c = self.bg.copy()
        rel = t - self.t0
        if self.road:
            p = ease_out((rel - self.road.get("delay", 0.1)) / self.road.get("dur", 0.45))
            if p > 0:
                c.alpha_composite(self._road(round(p * 20) / 20))
        if self.box:
            bp = (rel - self.cfg.get("box_delay", 0.05)) / 0.25
            if bp > 0:
                x0, y0, x1, y1 = [v * self.k for v in self.box]
                s = 0.3 + 0.7 * ease_back(min(1.0, bp), 1.2)
                box = Image.new("RGBA", (round(x1 - x0), round(y1 - y0)), (0, 0, 0, 0))
                ImageDraw.Draw(box).rounded_rectangle((0, 0, box.width - 1, box.height - 1), radius=round(30 * self.k),
                                                      fill=(252, 251, 248, 255))
                place(c, shadow(box, 6, 0, 4, 0.18), (x0 + x1) / 2, (y0 + y1) / 2, s)
        for L, im in self.layers:
            x, y = L["at"][0] * self.k, L["at"][1] * self.k
            start = (L["on"] - self.t0) if "on" in L else L.get("delay", 0.0)
            if "until" in L and rel >= L["until"]:
                continue
            p = (rel - start) / L.get("dur", 0.4 if "on" not in L else 0.25)
            if p <= 0:
                continue
            enter = L.get("enter", "pop" if "on" in L else "slide_right")
            e = ease_out(p)
            dx = dy = 0.0
            sc = 1.0
            dist = L.get("dist")                     # optional: slide only this far (px of card art)
            if enter == "slide_right":
                dx = (dist * self.k if dist else self.size[0] - x + im.width / 2 + 10) * (1 - e)
            elif enter == "slide_left":
                dx = -(dist * self.k if dist else x + im.width / 2 + 10) * (1 - e)
            elif enter == "slide_up":
                dy = (dist * self.k if dist else self.size[1] - y + im.height / 2 + 10) * (1 - e)
            elif enter == "slide_down":
                dy = -(dist * self.k if dist else y + im.height / 2 + 10) * (1 - e)
            elif enter == "pop":
                sc = 0.6 + 0.4 * ease_back(min(1.0, p))
            elif enter == "grow":
                sc = max(0.02, ease_back(min(1.0, p), 1.3))
            place(c, im, x + dx, y + dy, sc, L.get("rot", 0.0) * (1 - e) if enter == "grow" else 0.0)
        for (wt, s, x, y) in self.words:
            if t >= wt:
                place(c, s, x, y, 0.6 + 0.4 * ease_back((t - wt) / 0.22))
        return shadow(c, 10, 4, 10, 0.35) if self.cfg.get("shadow", True) else c


# ====================================================================== scenes
def split_hook(R: Reel, A: Assets, spec, beat, cues: Cues):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: cues.word(bid, w)  # noqa: E731
    # --- top: chat app
    n = min(5, len(A.selfies))
    thumbs_at = [t0 + 0.1 + 0.18 * i for i in range(n)]
    prompt = spec.get("opener", {}).get("prompt", "/stop-motion-head")
    ty0 = thumbs_at[-1] + 0.35
    cps = 14.0
    send = wt(beat["send_on"]) if beat.get("send_on") else t1 - 0.5
    text_fn = lambda t: prompt[: int(max(0.0, t - ty0) * cps)]  # noqa: E731
    ing = spec.get("ingredients")
    pics = [A.img(n).convert("RGB") for n in ing] if ing else None
    R.add(El(_chat(A, spec, W, SPLIT, thumbs_at, text_fn, send, thumbs=pics), t0, t1, W / 2, SPLIT / 2, enter="cut",
             boil=0, z=50))
    for i, x in enumerate(thumbs_at):
        R.sound(x, POPS[i % 3])
    R.typing(ty0, ty0 + len(prompt) / cps)
    R.sound(send, "click")
    # --- bottom: the paper world
    clip = (0, SPLIT, W, H)
    bh = H - SPLIT
    R.add(El(pr.sky_field(W, bh, horizon=0.42, seed=11), t0, t1, W / 2, SPLIT + bh / 2, enter="cut", boil=0, z=-10))
    wait = wt(beat.get("wait", "Wait"))
    card_cfg = beat.get("card")

    # host body, expressions swapping, holding a prop on the palm
    bodies, (pdx, pdy) = _bodies(A, spec, beat, 900)
    BX, BY = beat.get("body_at", (215, 1395))
    if bodies:
        R.add(El(sequence(bodies, hold=beat.get("body_hold", 6), order=list(range(len(bodies)))), t0, t1, BX, BY,
                 enter="cut", boil=0.6, z=5, clip=clip, key="body"))
    if beat.get("held") and bodies:
        held = fit(A.img(beat["held"]), h=beat.get("held_h", 420))
        hx = BX + pdx + held.width * 0.32
        hy = BY + pdy - held.height * 0.47
        h_end = wait + beat["held_until_wait"] if beat.get("card") and "held_until_wait" in beat else t1
        R.add(El(shadow(held, 8, 5, 12, 0.35), t0, h_end, hx, hy, rot=beat.get("held_rot", -8), enter="cut", boil=0.7,
                 z=9, clip=clip, key="held"))

    # the board (a big cutting mat) or the classic tray + mat + swapping head
    if beat.get("board"):
        b = beat["board"]
        bw, bh2 = b.get("w", 820), b.get("h", 760)
        R.add(El(pr.cutting_mat(bw, bh2, seed=2), t0, t1, b.get("x", 700), b.get("y", 1300), enter="cut", boil=0.25,
                 z=3, clip=clip, key="board"))
        for i, (sx, sy, d) in enumerate(b.get("stars", [(1010, 965, 56), (395, 1150, 46)])):
            R.add(El(pr.star(d, seed=60 + i), t0, t1, sx, sy, rot=i * 14, enter="cut", boil=1.0, z=4, clip=clip))
    else:
        R.add(El(pr.tray(560), t0, t1, 625, 1490, enter="cut", boil=0.5, z=6, clip=clip, key="tray"))
        R.add(El(pr.cutting_mat(430, 500, seed=2), t0, t1, 630, 1235, enter="cut", rot=-2, boil=0.7, z=7, clip=clip,
                 key="mat"))
        R.add(El(_head_seq(A, 3, 1, t0), t0, t1, 630, 1245, scale=0.74, enter="cut", boil=1.6, z=8, clip=clip,
                 key="hookhead"))

    # ransom words on their spoken words, cleared on "wait"
    layout = beat.get("sticker_layout") or [(470, 975, -4), (770, 980, 3), (640, 1065, -2), (930, 1170, 5)]
    for i, word in enumerate(beat.get("stickers", [])):
        text, cue = (word, word) if isinstance(word, str) else (word[0], word[1])   # ["animation", "stop-motion"]
        x, y, r = layout[i % len(layout)]
        R.add(El(ty.ransom(text, 84, seed=i), wt(cue), wait, x, y, rot=r, z=20, clip=clip, sfx=POPS[i % 3]))
    if beat.get("burst_word"):
        bwd = beat["burst_word"]
        bx, by = beat.get("burst_at", (800, 1150))
        R.add(El(pr.burst(330, seed=3), wt(bwd), wait, bx, by, rot=8, z=18, clip=clip, enter="grow", sfx="swish"))
        R.add(El(ty.ransom_letters(bwd.rstrip("?!.").lower(), 96, seed=5), wt(bwd) + 0.05, wait, bx, by, rot=-3,
                 z=19, clip=clip, sfx="pop"))

    if card_cfg:
        # the card slides up smoothly on "wait"; its layers animate inside it
        cw = card_cfg.get("width", 700)
        word_list = " ".join(card_cfg.get("text", [])).split()
        bw_words = words_of(beat["say"])
        start_i = next((i for i, w in enumerate(bw_words) if norm(w) == norm(word_list[0])), 0) if word_list else 0
        times = [cues.word(bid, start_i + j) for j in range(len(word_list))]
        for L in card_cfg.get("layers", []):
            if L.get("on_word"):
                L["on"] = cues.word(bid, L["on_word"])
        card = Card(A, card_cfg, wait, times, cw)
        cx, top = card_cfg.get("x", 720), card_cfg.get("top", 1000)
        R.add(El(card, wait, t1, cx, top + card.size[1] / 2, enter="slide:0,260", smooth=True, dur=0.3, z=30,
                 clip=clip, sfx="swish"))
        R.sound(wait + card_cfg.get("road", {}).get("delay", 0.1), "paper")
        for L in card_cfg.get("layers", []):
            if "on" in L:
                R.sound(L["on"], "twinkle")
            else:
                R.sound(wait + L.get("delay", 0.0) + 0.1, "swish")
        for j, tw in enumerate(times):
            R.sound(tw, POPS[j % 3])
    if beat.get("drop"):
        dx, dy = beat.get("drop_at", (430, 985))
        R.add(El(fit(A.img(beat["drop"]), h=beat.get("drop_h", 170)), wait, t1, dx, dy, rot=-10, enter="slide:0,-140",
                 smooth=True, dur=0.28, z=40, clip=clip, sfx="boing"))
    R.add(El(ty.ransom(beat.get("wait_sticker", "ok, wait"), 86, seed=9), wait, t1,
             *beat.get("wait_at", (830, 1000)), rot=5, z=41, clip=clip, enter="pop", smooth=bool(card_cfg), dur=0.25,
             sfx=None if card_cfg else "boing"))
    if beat.get("cloche", True):
        R.add(El(pr.cloche(330), wait + 0.15, t1, 960, 1090, rot=-18, z=25, clip=clip, enter="slide:120,-160",
                 smooth=bool(card_cfg), dur=0.35))
    if not card_cfg:
        make = beat.get("make", "You can make it in")
        R.add(El(ty.ransom(make, 80, seed=12), wt(make.split()[0]), t1, 500, 1560, rot=-2, z=22, clip=clip, sfx="pop"))
        brand = spec.get("show", {}).get("brand", "")
        bt = wt(brand) if brand else t1 - 0.4
        R.add(El(A.logo_badge(170), bt, t1, 890, 1540, z=23, clip=clip, enter="grow", sfx="magic"))


def intro_title(R: Reel, A: Assets, spec, beat, cues: Cues):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: cues.word(bid, w)  # noqa: E731
    show = spec.get("show", {})
    name = show.get("name", "")
    tm = wt(beat.get("title_on", "and"))
    R.sound(t0, "whoosh")
    # part A: host body + I'm <name>
    bodies, _ = _bodies(A, spec, beat, 1180)
    if bodies:
        R.add(El(sequence(bodies, hold=beat.get("body_hold", 5), order=list(range(len(bodies)))), t0, tm, 540, 1120,
                 enter="cut", boil=0.6, z=5))
    R.add(El(ty.lined("I'm", 120, seed=4), wt("I'm"), tm, 300, 400, rot=-7, z=20, sfx="pop"))
    R.add(El(ty.script(name, 160, seed=5), wt(name), tm, 690, 380, rot=-9, z=21, enter="drop", sfx="kiss"))
    for i, (x, y, d) in enumerate([(160, 610, 54), (930, 560, 60), (880, 960, 44), (190, 1240, 50), (960, 1350, 40)]):
        R.add(El(pr.star(d, seed=i), wt(name) + 0.1 * (i + 1), tm, x, y, rot=i * 13, z=15, boil=1.4))
    R.sound(wt(name) + 0.15, "twinkle")
    # part B: the show title card
    R.sound(tm, "whoosh")
    hd = fit(A.host_head(), h=620)
    R.add(El(shadow(hd, 10, 5, 12, 0.3), tm, t1, 540, 1030, enter="cut", boil=0.7, z=10, key="host"))
    brand = show.get("brand", "")
    sign_on = wt(beat.get("sign_on", "Cooking"))
    if beat.get("sign"):
        sign = shadow(fit(A.img(beat["sign"]), w=beat.get("sign_w", 640)), 10, 6, 14, 0.35)
        R.add(El(sign, sign_on, t1, 540, beat.get("sign_y", 470), rot=-3, z=30, enter="drop", sfx="paper"))
    else:
        R.add(El(pr.show_sign("Cooking", "with", brand, w=660, seed=2), sign_on, t1, 540, 500, rot=-4, z=30,
                 enter="drop", sfx="paper"))
    for i, (x, y) in enumerate([(300, 760), (410, 722), (540, 705), (670, 722), (780, 760)]):
        R.add(El(pr.star(58 if i == 2 else 46, seed=i + 7), wt("with") + 0.08 * i, t1, x, y, rot=i * 17, z=12,
                 boil=1.3))
    R.sound(wt("with"), "twinkle")
    ep = show.get("episode", "Episode 1")
    ep_t = wt(brand) if brand else tm + 0.6
    ep_im = ty.ransom(ep, 54, seed=3) if beat.get("episode_style", _style(spec, "episode", "paper")) == "paper" \
        else pr.tape_label(ep, 52, seed=3)
    R.add(El(ep_im, ep_t, t1, 810, beat.get("episode_y", 690), rot=-4, z=31, sfx="pop2"))
    if beat.get("pot"):
        pot = shadow(fit(A.img(beat["pot"]), w=beat.get("pot_w", 430)), 10, 5, 14, 0.35)
        R.add(El(pr.spoon(300, seed=2, angle=60), tm + 0.4, t1, 720, 1440, z=13, boil=0.8))
        R.add(El(pot, tm + 0.3, t1, 610, 1580, z=14, boil=0.6, sfx="pop3"))
        if beat.get("pot_badge"):
            R.add(El(fit(A.img(beat["pot_badge"]), w=200), tm + 0.5, t1, 420, 1660, z=15, rot=-12, boil=0.9,
                     enter="grow", sfx="magic"))
    else:
        R.add(El(pr.bowl(380, seed=1), tm + 0.3, t1, 640, 1560, z=14, boil=0.6, sfx="pop3"))
        R.add(El(A.logo_badge(120), tm + 0.5, t1, 640, 1530, z=15, rot=-8, boil=0.8))
        R.add(El(pr.spoon(300, seed=2, angle=60), tm + 0.4, t1, 760, 1440, z=13, boil=0.8))


def menu(R: Reel, A: Assets, spec, beat, cues: Cues):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: cues.word(bid, w)  # noqa: E731
    R.sound(t0, "whoosh")
    R.add(El(pr.tape_label(beat.get("label", "Today's menu:"), 64, seed=6), t0, t1, 380, 520, rot=-4, z=30,
             enter="drop", sfx="paper"))
    hd = fit(A.host_head(), h=560)
    R.add(El(shadow(hd, 10, 5, 12, 0.3), t0, t1, 640, 930, enter="cut", boil=0.7, z=10, key="host"))
    pot_on = wt(beat.get("pot_on", "a"))
    R.add(El(pr.pot(400, seed=3), pot_on, t1, 320, 1290, z=12, enter="drop", boil=0.5, sfx="pop"))
    if beat.get("pot_head"):
        ph = fit(A.img(beat["pot_head"]), w=300, h=300)
        R.add(El(ph, pot_on + 0.1, t1, 320, 1290, z=13, boil=1.4, enter="pop"))
    else:
        R.add(El(_head_seq(A, 3, 4, pot_on), pot_on, t1, 320, 1290, scale=0.5, z=13, boil=1.6))
    cap = beat.get("caption", ["a stop-motion", "paper head"])
    style = beat.get("caption_style", _style(spec, "menu_caption", "round"))
    mk = (lambda s: ty.round_caption(s, 72)) if style == "round" else (lambda s: ty.caption(s, 74))
    c1 = wt(cap[0].split()[-1].split("-")[0])
    R.add(El(mk(cap[0]), c1, t1, 770, 1265, z=20, sfx="notif"))
    if len(cap) > 1:
        R.add(El(mk(cap[1]), wt(cap[1].split()[0]), t1, 790, 1350, z=20))
    arrow = pr.arrow_clean(250, curve=0.32) if _style(spec, "arrow", "clean") == "clean" else pr.arrow(280, seed=5)
    R.add(El(arrow, c1 + 0.3, t1, 620, 1440, rot=6, z=19, sfx="swish"))


def _step_frame(R, A, t0, t1, note, seed):
    """Platter, sticky note, host head with spoon (shared by every step)."""
    R.add(El(pr.platter(900, seed=1), t0, t1, 540, 1000, enter="cut", boil=0.3, z=1, key="platter"))
    R.add(El(pr.sticky_note(360, note[0], note[1:], seed=seed), t0, t1, 240, 470, rot=-5, z=40, enter="drop",
             sfx="paper"))
    hd = fit(A.host_head(), h=380)
    R.add(El(shadow(hd, 8, 4, 10, 0.3), t0, t1, 870, 1260, enter="cut", boil=0.7, z=45, key="host"))
    R.add(El(pr.spoon(330, seed=4, angle=55), t0, t1, 980, 1380, enter="cut", boil=0.8, z=44, key="spoon"))


def _captions(R, spec, beat, cues: Cues, x=860, y=1460, size=84, until=None):
    bid = beat["id"]
    ws = words_of(beat["say"])
    for i, w in enumerate(ws):
        s = q(cues.word(bid, i))
        e = q(cues.word(bid, i + 1)) if i + 1 < len(ws) else cues.span(bid)[1]
        if until is not None:
            e = min(e, until)
        if e > s:
            R.add(El(caption(spec, _clean(w), size), s, e, x, y, enter="cut", boil=0.5, z=60), sound=False)


def _print_seq(A, names, h, hold=3, start=0.0):
    return sequence([A.print_card(n, h) for n in names], hold=hold, start=start, order=list(range(len(names))))


def step_scene(R: Reel, A: Assets, spec, beat, cues: Cues, first=False):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: cues.word(bid, w)  # noqa: E731
    if first:
        R.sound(t0, "whoosh")
    _step_frame(R, A, t0, t1, beat.get("note", ["Step:"]), seed=hash(bid) % 97)
    served_at = wt(beat.get("reveal_on", "video")) if beat.get("served") else None
    _captions(R, spec, beat, cues, until=served_at)
    content = beat.get("content", "attach")
    cards = spec.get("ingredients")            # images that stand in for "your selfies" in the steps
    pics = [A.img(c).convert("RGB") for c in cards] if cards else None
    n = min(6, len(cards) if cards else len(A.selfies))        # up to 6 prints fit the plate
    WX, WY, WW = 520, 1000, 720
    big = dict(text_size=74, thumb_size=184, wrap=800)
    if content == "attach":
        drop = wt(beat.get("drop_on", "Drop"))
        thumbs_at = [drop + 0.12 * i for i in range(n)]
        R.add(El(_chat(A, spec, 1080, 1180, thumbs_at, lambda t: "", None, WW, thumbs=pics, **big), t0, t1, WX, WY,
                 enter="cut", boil=0, z=5))
        spots = beat.get("card_spots") or [(330, 850, -12), (560, 800, 5), (770, 860, 11), (420, 1090, -7),
                                           (680, 1110, 8), (540, 960, -3)]
        ws = [norm(w) for w in words_of(beat["say"])]
        drop_i = next((j for j, w in enumerate(ws) if w == norm(beat.get("drop_on", "Drop"))), len(ws))
        cue_words = beat.get("card_words")
        used = set()
        for i in range(n):
            if cue_words:
                target = norm(cue_words[i % len(cue_words)])
                idx = next((j for j, w in enumerate(ws) if w == target and j not in used), 0)
            else:                                   # spread the prints evenly over the words before "drop"
                idx = min(max(0, drop_i - 1), round(i * max(1, drop_i) / max(1, n)))
            used.add(idx)
            x, y, r = spots[i]
            card = A.print_card(cards[i], 290) if cards else A.selfie_card(i, 230)
            flip = beat.get("flip", True)
            back = shadow(A.card_back(card.width - 30, card.height - 30), 7, 4, 8, 0.35) if flip else None
            R.add(El(card, q(cues.word(bid, idx)), thumbs_at[i], x, y, rot=r, z=20 + i,
                     enter="flip" if flip else "drop", sfx=POPS[i % 3], meta={"back": back}))
            R.sound(thumbs_at[i], "click")
    elif content == "prompt":
        text = beat.get("prompt", "")
        ts, te = wt(beat.get("type_from", 0)), cues.word(bid, -1, end=True)
        cps = max(10.0, len(text) / max(0.5, te - ts))
        thumbs_at = [t0 - 1] * n
        R.add(El(_chat(A, spec, 1080, 1180, thumbs_at, lambda t: text[: int(max(0.0, t - ts) * cps)], te + 0.1, WW,
                       thumbs=pics, **big), t0, t1, WX, WY, enter="cut", boil=0, z=5))
        R.typing(ts, ts + len(text) / cps)
        R.sound(te + 0.1, "click")
        R.sound(te + 0.25, "magic")
    elif content in ("nudge", "serve"):
        R.add(El(pr.cutting_mat(600, 700, seed=5), t0, t1, WX, WY, enter="cut", rot=-1.5, boil=0.4, z=5, key="mat2"))
        frames = beat.get("frames")
        if frames:
            after = beat.get("frames_after")
            pt = wt(beat.get("prop_on", "mustache")) if content == "serve" and after else None
            seq_a = _print_seq(A, frames, 600, 3, t0)
            seq_b = _print_seq(A, after, 600, 3, pt) if pt else None
            src = (lambda t, k: seq_b(t, k) if (seq_b and t >= pt) else seq_a(t, k))
            amp = 1.6 if content == "nudge" else 1.0
            R.add(El(src, t0, t1, WX, WY - 5, enter="cut", boil=amp, z=8, key="head_" + bid))
            if pt:
                R.sound(pt, "boing")
        else:
            sv = wt(beat.get("serve_on", "serves")) if content == "serve" else t1
            head = _head_seq(A, 3, 7 if content == "nudge" else 8, t0)
            R.add(El(head, t0, sv, WX, WY - 10, scale=0.9, enter="cut", boil=2.4 if content == "nudge" else 1.4, z=8,
                     key="head_" + bid))
            if content == "serve":
                mt = wt(beat.get("prop_on", "mustache"))
                must = pr.mustache(180, (88, 56, 38), hair=1.0) if beat.get("prop_style", "real") == "real" \
                    else pr.mustache(190)
                R.add(El(must, mt, sv, WX, WY - 10 + 0.32 * 220 * 0.9, z=9, enter="pop", boil=1.4,
                         key="head_" + bid, sfx="boing"))
        if content == "nudge":
            nt = wt(beat.get("nudge_on", "nudge"))
            mk = (lambda f: pr.arrow_clean(210, curve=0.3, flip=f)) if _style(spec, "arrow", "clean") == "clean" else \
                (lambda f: pr.arrow(200, seed=8, flip=f))
            R.add(El(mk(False), nt, t1, 235, 1000, rot=-4, z=20, sfx="swish"))
            R.add(El(mk(True), nt + 0.2, t1, 805, 1000, rot=4, z=20))
            for i in range(int((t1 - nt) * ANIM_FPS / 3) + 1):     # frame counter ticking with each swap
                a, b = nt + i * 0.3, min(t1, nt + (i + 1) * 0.3)
                if b > a:
                    R.add(El(ty.ransom(f"frame {i + 1}", 54, seed=20 + i), a, b, WX, 650, rot=(-1) ** i * 3,
                             z=22, enter="cut", sfx="click" if i < 6 else None), sound=i < 6)
        else:
            _serve(R, A, spec, beat, cues, t0, t1, WX, WY)


def _steam(seed, start, dur=0.85):
    """A puff of steam for a smooth element: a soft white blob that swells and fades in, then out."""
    from PIL import ImageFilter
    from ..core import rng as _rng
    r = _rng("steam", seed)
    base = Image.new("RGBA", (240, 240), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    for _ in range(6):
        cx, cy, rad = r.uniform(70, 170), r.uniform(70, 170), r.uniform(35, 70)
        d.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(255, 255, 255, 140))
    base = base.filter(ImageFilter.GaussianBlur(14))
    alpha = np.array(base.getchannel("A")).astype(np.float32)

    def src(t, k):
        p = min(1.0, max(0.0, (t - start) / dur))
        a = math.sin(math.pi * p)
        im = base.copy()
        im.putalpha(Image.fromarray((alpha * a).astype(np.uint8)))
        sc = 0.7 + 0.6 * p
        return im.resize((max(1, round(im.width * sc)), max(1, round(im.height * sc))), Image.BILINEAR)
    return src


def _serve(R: Reel, A: Assets, spec, beat, cues: Cues, t0, t1, WX, WY):
    """The cloche drops, then lifts off fast (spin + fly up) with steam, a flash of sparkles and the result print;
    then, optionally, the full-screen "served" collage assembles."""
    bid = beat["id"]
    wt = lambda w: cues.word(bid, w)  # noqa: E731
    cl = wt(beat.get("cloche_on", "Claude"))
    sv = wt(beat.get("serve_on", "serves"))
    vd = wt(beat.get("reveal_on", "video"))
    cloche = pr.cloche(660)
    R.add(El(cloche, cl, sv, WX, WY - 60, z=30, enter="drop", boil=0.5, sfx="swish"))
    R.sound(cl + 0.05, "boing")

    def lift(t):
        p = max(0.0, (t - sv) / 0.5)
        return 240.0 * p, -1250.0 * p * p - 60 * p, -38.0 * p
    R.add(El(cloche, sv, sv + 0.55, WX, WY - 60, z=31, enter="cut", smooth=True, dur=0.0, move=lift))
    R.sound(sv, "whoosh")
    R.sound(sv + 0.05, "ding")
    R.sound(sv + 0.12, "magic")
    for i in range(4):                                  # steam rising from the plate
        puff = _steam(i, sv + 0.05 * i)
        dx0 = (-150, -40, 70, 170)[i]

        def rise(t, i=i, dx0=dx0):
            p = max(0.0, (t - sv) / 0.9)
            return dx0 + 30 * math.sin(p * 4 + i), -480 * ease_out(p) - 40 * i, 0.0
        R.add(El(puff, sv + 0.05 * i, sv + 0.05 * i + 0.85, WX, WY + 120, z=29, enter="cut", smooth=True, dur=0.0,
                 move=rise))
    end = vd if beat.get("served") else t1
    if beat.get("result"):
        R.add(El(A.print_card(beat["result"], 560), sv + 0.05, end, WX, WY - 5, z=12, enter="pop", smooth=True,
                 dur=0.3, sfx="pop2"))
    for i, (x, y) in enumerate([(240, 760), (800, 820), (250, 1230), (790, 1240), (520, 640), (180, 1000),
                                (860, 1040)]):
        R.add(El(pr.sparkle(80 if i % 2 else 56), sv + 0.06 * i, end, x, y, z=32, boil=2.0, enter="grow"))
    if beat.get("served"):
        cfg = dict(beat["served"])
        cfg.setdefault("shadow", False)
        card = Card(A, cfg, vd, [], W)
        R.add(El(card, vd, R.duration, W / 2, card.size[1] / 2, z=70, enter="cut", smooth=True, dur=0.0))
        R.sound(vd, "whoosh")
        for L in cfg.get("layers", []):
            for j, s in enumerate([L["sfx"]] if isinstance(L.get("sfx"), str) else L.get("sfx", [])):
                R.sound(vd + L.get("delay", 0.0) + 0.04 * j, s)


def cta(R: Reel, A: Assets, spec, beat, cues: Cues):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: cues.word(bid, w)  # noqa: E731
    over = beat.get("over_served", False)          # text sits on the served collage from the previous beat
    z = 80 if over else 30
    if not over:
        R.sound(t0, "whoosh")
        hd = fit(A.host_head(), h=620)
        R.add(El(shadow(hd, 10, 5, 12, 0.3), t0, t1, 540, 1000, enter="cut", boil=0.7, z=10, key="host"))
    R.add(El(caption(spec, "Comment", 100, over), wt("Comment"), t1, *beat.get("comment_at", (540, 470)), z=z,
             sfx="notif"))
    kw = beat.get("keyword", "ORDER UP")
    R.add(El(ty.stamp(f'"{kw}"', 96, seed=4), wt(kw.split()[0]), t1, *beat.get("keyword_at", (540, 600)), rot=-2,
             z=z + 1, enter="drop", sfx="flash"))
    line = beat.get("line", "for the skill")
    R.add(El(caption(spec, line, 86, over), wt(line.split()[-1]), t1, *beat.get("line_at", (400, 1385)), z=z + 2,
             sfx="pop"))
    sign = beat.get("signoff", "Bon appétit!")
    R.add(El(caption(spec, sign, 86, over), wt(sign.split()[0]), t1, *beat.get("signoff_at", (690, 1475)), z=z + 3,
             sfx="kiss"))
    if not over:
        for i, (x, y, d) in enumerate([(170, 760, 50), (920, 720, 60), (150, 1180, 44), (940, 1160, 48)]):
            R.add(El(pr.star(d, seed=30 + i), wt(sign.split()[0]) + 0.08 * i, t1, x, y, rot=i * 11, z=15, boil=1.4))
    R.sound(wt(sign.split()[0]) + 0.2, "twinkle")


def stopwatch(R: Reel, spec, cues: Cues):
    """spec.stopwatch = {"from": [beat, word], "to": [beat, word], "at": [x, y], "size": 170, "tick": 0.25}:
    a little stopwatch whose hand races round, with a soft tick-tock, then a ding when it stops."""
    sw = spec.get("stopwatch")
    if not sw:
        return
    t0 = cues.word(*sw["from"]) + sw.get("delay", 0.0)
    t1 = cues.word(*sw["to"])
    d = sw.get("size", 170)
    x, y = sw.get("at", (880, 470))
    frames = {}

    def src(t, k):
        a = (step(t - t0) * sw.get("deg_per_step", 36)) % 360      # a full lap every second: "super fast"
        if a not in frames:
            frames[a] = pr.stopwatch(d, a)
        return frames[a]
    R.add(El(src, t0, t1 + 0.4, x, y, rot=-8, z=48, enter="pop", boil=0.8, sfx="pop2"))
    iv = sw.get("tick", 0.25)
    n = 0
    tt = t0 + 0.1
    while tt < t1:
        R.sound(tt, "tick" if n % 2 == 0 else "tock")
        tt += iv
        n += 1
    R.sound(t1, "ding")


SCENES = {"split_hook": split_hook, "intro_title": intro_title, "menu": menu, "step": step_scene, "cta": cta}


# ====================================================================== build
def build(spec_path, voice=None, transcript_model="small"):
    spec_path = Path(spec_path)
    root = spec_path.parent
    spec = json.loads(spec_path.read_text())
    A = Assets(spec, root)
    vo = voice or spec["assets"].get("voiceover")
    tr = None
    if vo:
        vo = root / vo if not Path(vo).is_absolute() else Path(vo)
        words_json = spec["assets"].get("voiceover_words")
        if words_json:                     # a ready word-timing file ({"words": [{"w","s","e"}]})
            tr = json.loads((root / words_json).read_text())
        else:
            tr = transcribe(vo, A.cache / f"transcript_{hashlib.md5(str(vo).encode()).hexdigest()[:8]}.json",
                            transcript_model)
        fx = spec["assets"].get("voice_fx")
        if fx:                             # pauses / deeper / warmer voice; word times follow the edit
            from ..voice import prepare, shift_words
            tr = {"words": shift_words(tr["words"], fx.get("pauses", []), fx.get("cuts", []))}
            vo = prepare(vo, A.cache, fx)
    cues = Cues(spec["beats"], tr)
    R = Reel(cues.duration)
    R.mix = spec.get("mix", {})
    R.add(El(pr.sky_field(seed=spec.get("seed", 3)), 0, R.duration, W / 2, H / 2, enter="cut", boil=0, z=-100))
    seen_step = False
    for beat in spec["beats"]:
        fn = SCENES[beat["scene"]]
        if beat["scene"] == "step":
            fn(R, A, spec, beat, cues, first=not seen_step)
            seen_step = True
        else:
            fn(R, A, spec, beat, cues)
    stopwatch(R, spec, cues)
    return R, cues, vo, spec

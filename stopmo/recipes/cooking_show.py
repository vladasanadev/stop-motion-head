"""Recipe: "Cooking with <App>", a paper stop-motion cooking show that teaches a trend in ~25 s.

Scenes (pick per beat with "scene"):
  split_hook   top: chat app home screen, selfies attach, the prompt types itself, send.
               bottom: the host's paper body serving a tray with a cutting mat where the stop-motion head swaps;
               ransom-note words land on their spoken word, "ok, wait", "You can make it in <logo>".
  intro_title  host body + "I'm" + <name> in script, then the show sign, episode tape, stars and a bowl.
  menu         "Today's menu:" tape, host head, a pot holding the stop-motion head, caption + arrow.
  step         silver platter with a window (chat UI or cutting mat), a sticky note, the host in the corner with a
               spoon, one-word captions. content: attach | prompt | nudge | serve
  cta          host head, "Comment", a stamped keyword, the line and a sign-off.

Every element is cued to a word of the beat's `say` text (see timing.py), so the same spec renders before the
voiceover exists (estimated pace) and re-times itself when the audio is added.
"""
from __future__ import annotations

import glob
import hashlib
import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

from .. import chatui, paper_type as ty, props as pr
from ..core import ANIM_FPS, H, W, El, fit, rng, sequence, shadow, step, trim
from ..cutout import cutout
from ..heads import head_set
from ..render import Reel, q
from ..timing import Cues, transcribe

SPLIT = 900                       # height of the chat panel in the split-screen opener
POPS = ["pop", "pop2", "pop3"]    # rotate pops so repeated snaps never sound identical


# ====================================================================== assets
class Assets:
    def __init__(self, spec, root: Path):
        a = spec["assets"]
        self.root = root
        self.cache = root / ".stopmo-cache"
        self.cache.mkdir(exist_ok=True)
        self.selfies = sorted(glob.glob(str(root / a["selfies"])))
        if len(self.selfies) < 3:
            raise SystemExit(f"need at least 3 selfies, found {len(self.selfies)} at {a['selfies']}")
        self.logo = (root / a["logo"]) if a.get("logo") else None
        self.host_head_src = (root / a["host_head"]) if a.get("host_head") else None
        self.host_body_src = (root / a["host_body"]) if a.get("host_body") else None

    def _png(self, key, make):
        h = hashlib.md5(key.encode()).hexdigest()[:10]
        p = self.cache / f"{h}.png"
        if p.exists():
            return Image.open(p).convert("RGBA")
        im = make()
        im.save(p)
        return im

    @lru_cache(None)
    def heads(self, bw=True):
        """Aligned paper heads, one per selfie (cached as PNGs)."""
        key = "heads" + str(bw) + "|".join(self.selfies)
        out = []
        built = None
        for i, s in enumerate(self.selfies):
            p = self.cache / f"{hashlib.md5((key + str(i)).encode()).hexdigest()[:10]}.png"
            if not p.exists():
                built = built or head_set(self.selfies, face_px=220, bw=bw, cache_dir=self.cache)
                built[i].save(p)
            out.append(Image.open(p).convert("RGBA"))
        return out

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
          wrap=980):
    """Animated chat panel source: thumbnails appear at thumbs_at[i], text from text_fn(t), send pressed at send_at."""
    op = spec.get("opener", {})
    greeting = op.get("greeting", "Hello")
    model = tuple(op.get("model", ["Model", "Medium"]))

    @lru_cache(None)
    def frame(n, text, pressed, caret):
        th = [assets.thumb(i) for i in range(n)]
        im = chatui.panel(w, h, greeting, assets.logo, th, text, caret, model, pressed, text_size=text_size,
                          thumb_size=thumb_size, wrap=wrap)
        return _window(im, scale_w) if scale_w else im.convert("RGBA")

    def src(t, k):
        n = sum(1 for x in thumbs_at if t >= x)
        pressed = send_at is not None and send_at <= t < send_at + 0.25
        caret = (step(t) // 5) % 2 == 0 and not pressed
        return frame(n, text_fn(t), pressed, caret)
    return src


def _head_seq(assets, hold=3, seed=0, start=0.0):
    return sequence(assets.heads(True), hold=hold, start=start, seed=seed)


def _clean(word):
    return word.strip(".,:;!?\"'—") if word not in ("?", "!") else word


# ====================================================================== scenes
def split_hook(R: Reel, A: Assets, spec, beat, cues: Cues):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: q(cues.word(bid, w))  # noqa: E731
    # --- top: chat app
    n = min(5, len(A.selfies))
    thumbs_at = [t0 + 0.1 + 0.18 * i for i in range(n)]
    prompt = spec.get("opener", {}).get("prompt", "/stop-motion-head")
    ty0 = thumbs_at[-1] + 0.35
    cps = 14.0
    send = wt(beat.get("send_on", -1)) if beat.get("send_on") else q(t1 - 0.5)
    text_fn = lambda t: prompt[: int(max(0.0, t - ty0) * cps)]  # noqa: E731
    R.add(El(_chat(A, spec, W, SPLIT, thumbs_at, text_fn, send), t0, t1, W / 2, SPLIT / 2, enter="cut", boil=0, z=50))
    for i, x in enumerate(thumbs_at):
        R.sound(x, POPS[i % 3])
    R.typing(ty0, ty0 + len(prompt) / cps)
    R.sound(send, "click")
    # --- bottom: the paper world
    clip = (0, SPLIT, W, H)
    bh = H - SPLIT
    R.add(El(pr.sky_field(W, bh, horizon=0.42, seed=11), t0, t1, W / 2, SPLIT + bh / 2, enter="cut", boil=0, z=-10))
    body = A.host_body()
    if body is not None:
        b = fit(body, h=900)
        R.add(El(shadow(b, 8, 5, 10, 0.3), t0, t1, 215, 1395, enter="cut", boil=0.6, z=5, clip=clip, key="body"))
    R.add(El(pr.tray(560), t0, t1, 625, 1490, enter="cut", boil=0.5, z=6, clip=clip, key="tray"))
    R.add(El(pr.cutting_mat(430, 500, seed=2), t0, t1, 630, 1235, enter="cut", rot=-2, boil=0.7, z=7, clip=clip,
             key="mat"))
    R.add(El(_head_seq(A, 3, 1, t0), t0, t1, 630, 1245, scale=0.74, enter="cut", boil=1.6, z=8, clip=clip,
             key="hookhead"))
    # ransom words on their spoken words, cleared on "wait"
    wait = wt(beat.get("wait", "Wait"))
    layout = beat.get("sticker_layout") or [(470, 975, -4), (770, 980, 3), (640, 1065, -2), (930, 1170, 5)]
    for i, word in enumerate(beat.get("stickers", [])):
        x, y, r = layout[i % len(layout)]
        R.add(El(ty.ransom(word, 84, seed=i), wt(word), wait, x, y, rot=r, z=20, clip=clip, sfx=POPS[i % 3]))
    if len(beat.get("stickers", [])) >= 4:
        R.add(El(pr.arrow(170, seed=3, flip=True), wt(beat["stickers"][-1]) + 0.2, wait, 905, 1275, rot=-35, z=19,
                 clip=clip, sfx="swish"))
    R.add(El(ty.ransom("ok, wait", 86, seed=9), wait, t1, 830, 1000, rot=5, z=21, clip=clip, enter="drop", sfx="boing"))
    R.add(El(pr.cloche(330), wait + 0.2, t1, 900, 1110, rot=-18, z=4, clip=clip, enter="slide:120,-160", sfx="swish"))
    make = beat.get("make", "You can make it in")
    mt = wt(make.split()[0])
    R.add(El(ty.ransom(make, 80, seed=12), mt, t1, 500, 1560, rot=-2, z=22, clip=clip, sfx="pop"))
    brand = spec.get("show", {}).get("brand", "")
    bt = wt(brand) if brand else q(t1 - 0.4)
    R.add(El(A.logo_badge(170), bt, t1, 890, 1540, z=23, clip=clip, enter="grow", sfx="magic"))


def intro_title(R: Reel, A: Assets, spec, beat, cues: Cues):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: q(cues.word(bid, w))  # noqa: E731
    show = spec.get("show", {})
    name = show.get("name", "")
    split_word = beat.get("title_on", "and")
    tm = wt(split_word)
    R.sound(t0, "whoosh")
    # part A: host body + I'm <name>
    body = A.host_body()
    if body is not None:
        R.add(El(shadow(fit(body, h=1180), 8, 5, 10, 0.3), t0, tm, 540, 1120, enter="cut", boil=0.6, z=5))
    R.add(El(ty.lined("I'm", 120, seed=4), wt("I'm"), tm, 300, 400, rot=-7, z=20, sfx="pop"))
    R.add(El(ty.script(name, 160, seed=5), wt(name), tm, 690, 380, rot=-9, z=21, enter="drop", sfx="kiss"))
    for i, (x, y, d) in enumerate([(160, 610, 54), (930, 560, 60), (880, 960, 44), (190, 1240, 50), (960, 1350, 40)]):
        R.add(El(pr.star(d, seed=i), wt(name) + 0.1 * (i + 1), tm, x, y, rot=i * 13, z=15, boil=1.4))
    R.sound(wt(name) + 0.15, "twinkle")
    # part B: the show title card
    R.sound(tm, "whoosh")
    hd = fit(A.host_head(), h=640)
    R.add(El(shadow(hd, 10, 5, 12, 0.3), tm, t1, 540, 1040, enter="cut", boil=0.7, z=10, key="host"))
    brand = show.get("brand", "")
    R.add(El(pr.show_sign("Cooking", "with", brand, w=660, seed=2), wt(beat.get("sign_on", "Cooking")), t1, 540, 500,
             rot=-4, z=30, enter="drop", sfx="paper"))
    for i, (x, y) in enumerate([(300, 730), (410, 690), (540, 672), (670, 690), (780, 730)]):
        R.add(El(pr.star(58 if i == 2 else 46, seed=i + 7), wt("with") + 0.08 * i, t1, x, y, rot=i * 17, z=12,
                 boil=1.3))
    R.sound(wt("with"), "twinkle")
    R.add(El(pr.tape_label(show.get("episode", "Episode 1"), 52, seed=3), wt(brand) if brand else tm + 0.6, t1, 790,
             680, rot=-3, z=31, sfx="pop2"))
    R.add(El(pr.bowl(380, seed=1), tm + 0.3, t1, 640, 1560, z=14, boil=0.6, sfx="pop3"))
    R.add(El(A.logo_badge(120), tm + 0.5, t1, 640, 1530, z=15, rot=-8, boil=0.8))
    R.add(El(pr.spoon(300, seed=2, angle=60), tm + 0.4, t1, 760, 1440, z=13, boil=0.8))


def menu(R: Reel, A: Assets, spec, beat, cues: Cues):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: q(cues.word(bid, w))  # noqa: E731
    R.sound(t0, "whoosh")
    R.add(El(pr.tape_label(beat.get("label", "Today's menu:"), 64, seed=6), t0, t1, 380, 520, rot=-4, z=30,
             enter="drop", sfx="paper"))
    hd = fit(A.host_head(), h=560)
    R.add(El(shadow(hd, 10, 5, 12, 0.3), t0, t1, 640, 930, enter="cut", boil=0.7, z=10, key="host"))
    pot_on = wt(beat.get("pot_on", "a"))
    R.add(El(pr.pot(400, seed=3), pot_on, t1, 320, 1290, z=12, enter="drop", boil=0.5, sfx="pop"))
    R.add(El(_head_seq(A, 3, 4, pot_on), pot_on, t1, 320, 1290, scale=0.5, z=13, boil=1.6))
    cap = beat.get("caption", ["a stop-motion", "paper head"])
    R.add(El(ty.caption(cap[0], 74), wt(cap[0].split()[-1]), t1, 760, 1265, z=20, sfx="notif"))
    if len(cap) > 1:
        R.add(El(ty.caption(cap[1], 74), wt(cap[1].split()[0]), t1, 780, 1345, z=20))
    R.add(El(pr.arrow(280, seed=5), wt(cap[0].split()[-1]) + 0.3, t1, 640, 1445, rot=8, z=19, sfx="swish"))


def _step_frame(R, A, t0, t1, note, seed):
    """Platter, sticky note, host head with spoon (shared by every step)."""
    R.add(El(pr.platter(900, seed=1), t0, t1, 540, 1000, enter="cut", boil=0.3, z=1, key="platter"))
    R.add(El(pr.sticky_note(360, note[0], note[1:], seed=seed), t0, t1, 240, 470, rot=-5, z=40, enter="drop",
             sfx="paper"))
    hd = fit(A.host_head(), h=380)
    R.add(El(shadow(hd, 8, 4, 10, 0.3), t0, t1, 870, 1260, enter="cut", boil=0.7, z=45, key="host"))
    R.add(El(pr.spoon(330, seed=4, angle=55), t0, t1, 980, 1380, enter="cut", boil=0.8, z=44, key="spoon"))


def _captions(R, beat, cues: Cues, x=860, y=1455, size=80):
    from ..timing import words_of
    bid = beat["id"]
    ws = words_of(beat["say"])
    for i, w in enumerate(ws):
        s = q(cues.word(bid, i))
        e = q(cues.word(bid, i + 1)) if i + 1 < len(ws) else cues.span(bid)[1]
        if e > s:
            R.add(El(ty.caption(_clean(w), size), s, e, x, y, enter="cut", boil=0.5, z=60), sound=False)


def step_scene(R: Reel, A: Assets, spec, beat, cues: Cues, first=False):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: q(cues.word(bid, w))  # noqa: E731
    if first:
        R.sound(t0, "whoosh")
    _step_frame(R, A, t0, t1, beat.get("note", ["Step:"]), seed=hash(bid) % 97)
    _captions(R, beat, cues)
    content = beat.get("content", "attach")
    n = min(5, len(A.selfies))
    WX, WY, WW = 520, 1000, 720
    big = dict(text_size=74, thumb_size=184, wrap=800)
    if content == "attach":
        drop = wt(beat.get("drop_on", "Drop"))
        thumbs_at = [drop + 0.12 * i for i in range(n)]
        R.add(El(_chat(A, spec, 1080, 1180, thumbs_at, lambda t: "", None, WW, **big), t0, t1, WX, WY, enter="cut",
                 boil=0, z=5))
        spots = [(330, 840, -12), (560, 800, 5), (770, 860, 11), (420, 1080, -7), (680, 1100, 8)]
        cue_words = beat.get("card_words") or [w for w in ("Ingredients", "five", "selfies", "five", "faces")]
        # each card lands on its word; "five" twice -> the 2nd occurrence
        from ..timing import norm, words_of
        ws = [norm(w) for w in words_of(beat["say"])]
        used = set()
        for i in range(n):
            target = norm(cue_words[i % len(cue_words)])
            idx = next((j for j, w in enumerate(ws) if w == target and j not in used), 0)
            used.add(idx)
            x, y, r = spots[i]
            R.add(El(A.selfie_card(i, 230), q(cues.word(bid, idx)), thumbs_at[i], x, y, rot=r, z=20 + i,
                     enter="drop", sfx=POPS[i % 3]))
            R.sound(thumbs_at[i], "click")
    elif content == "prompt":
        text = beat.get("prompt", "")
        ts, te = wt(beat.get("type_from", 0)), q(cues.word(bid, -1, end=True))
        cps = max(10.0, len(text) / max(0.5, te - ts))
        thumbs_at = [t0 - 1] * n
        R.add(El(_chat(A, spec, 1080, 1180, thumbs_at, lambda t: text[: int(max(0.0, t - ts) * cps)], te + 0.1, WW,
                       **big),
                 t0, t1, WX, WY, enter="cut", boil=0, z=5))
        R.typing(ts, ts + len(text) / cps)
        R.sound(te + 0.1, "click")
        R.sound(te + 0.25, "magic")
    elif content in ("nudge", "serve"):
        R.add(El(pr.cutting_mat(560, 660, seed=5), t0, t1, WX, WY, enter="cut", rot=-1.5, boil=0.4, z=5, key="mat2"))
        head = _head_seq(A, 3, 7 if content == "nudge" else 8, t0)
        amp = 2.4 if content == "nudge" else 1.4
        R.add(El(head, t0, t1, WX, WY - 10, scale=0.9, enter="cut", boil=amp, z=8, key="head_" + bid))
        if content == "nudge":
            nt = wt(beat.get("nudge_on", "nudge"))
            R.add(El(pr.arrow(200, seed=8), nt, t1, 250, 1010, rot=0, z=20, sfx="swish"))
            R.add(El(pr.arrow(200, seed=9, flip=True), nt + 0.2, t1, 830, 1010, rot=0, z=20))
            # a frame counter that ticks with every swap: frame 1, 2, 3 ...
            for i in range(int((t1 - nt) * ANIM_FPS / 3) + 1):
                a, b = nt + i * 0.3, min(t1, nt + (i + 1) * 0.3)
                if b > a:
                    R.add(El(ty.ransom(f"frame {i + 1}", 54, seed=20 + i), a, b, WX, 700, rot=(-1) ** i * 3,
                             z=22, enter="cut", sfx="click" if i < 6 else None), sound=i < 6)
        else:
            mt = wt(beat.get("prop_on", "mustache"))
            R.add(El(pr.mustache(190), mt, t1, WX, WY - 10 + 0.32 * 220 * 0.9, z=9, enter="pop", boil=1.4,
                     key="head_" + bid, sfx="boing"))
            sv, vd = wt(beat.get("serve_on", "serves")), wt(beat.get("reveal_on", "video"))
            lift = lambda t: (0.0, -min(6, max(0, step(t - vd))) * 95.0, -min(6, max(0, step(t - vd))) * 4.0)  # noqa
            R.add(El(pr.cloche(640), sv, t1, WX, WY - 60, z=30, enter="drop", boil=0.5, move=lift, sfx="swish"))
            R.sound(vd, "ding")
            R.sound(vd + 0.1, "magic")
            for i, (x, y) in enumerate([(300, 760), (790, 820), (330, 1210), (760, 1240), (540, 690)]):
                R.add(El(pr.sparkle(70 if i % 2 else 50), vd + 0.1 * i, t1, x, y, z=31, boil=2.0, enter="grow"))


def cta(R: Reel, A: Assets, spec, beat, cues: Cues):
    bid = beat["id"]
    t0, t1 = cues.span(bid)
    wt = lambda w: q(cues.word(bid, w))  # noqa: E731
    R.sound(t0, "whoosh")
    hd = fit(A.host_head(), h=620)
    R.add(El(shadow(hd, 10, 5, 12, 0.3), t0, t1, 540, 1000, enter="cut", boil=0.7, z=10, key="host"))
    R.add(El(ty.caption("Comment", 96), wt("Comment"), t1, 540, 470, z=30, sfx="notif"))
    kw = beat.get("keyword", "ORDER UP")
    R.add(El(ty.stamp(f'"{kw}"', 96, seed=4), wt(kw.split()[0]), t1, 540, 600, rot=-2, z=31, enter="drop",
             sfx="flash"))
    line = beat.get("line", "for the skill")
    R.add(El(ty.caption(line, 80), wt(line.split()[-1]), t1, 400, 1385, z=32, sfx="pop"))
    sign = beat.get("signoff", "Bon appétit!")
    R.add(El(ty.caption(sign, 80), wt(sign.split()[0]), t1, 690, 1470, z=33, sfx="kiss"))
    for i, (x, y, d) in enumerate([(170, 760, 50), (920, 720, 60), (150, 1180, 44), (940, 1160, 48)]):
        R.add(El(pr.star(d, seed=30 + i), wt(sign.split()[0]) + 0.08 * i, t1, x, y, rot=i * 11, z=15, boil=1.4))
    R.sound(wt(sign.split()[0]) + 0.2, "twinkle")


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
        tr = transcribe(vo, A.cache / f"transcript_{hashlib.md5(str(vo).encode()).hexdigest()[:8]}.json",
                        transcript_model)
    cues = Cues(spec["beats"], tr)
    R = Reel(cues.duration)
    R.add(El(pr.sky_field(seed=spec.get("seed", 3)), 0, R.duration, W / 2, H / 2, enter="cut", boil=0, z=-100))
    seen_step = False
    for beat in spec["beats"]:
        fn = SCENES[beat["scene"]]
        if beat["scene"] == "step":
            fn(R, A, spec, beat, cues, first=not seen_step)
            seen_step = True
        else:
            fn(R, A, spec, beat, cues)
    return R, cues, vo, spec

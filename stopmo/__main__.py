"""stop-motion-head command line.

  python -m stopmo doctor                               check ffmpeg, cut-out backend, fonts
  python -m stopmo heads  "selfies/*.jpg" out_dir       export aligned paper heads as PNGs (use them anywhere)
  python -m stopmo loop   "selfies/*.jpg" loop.mp4      the trend itself: a swapping paper head on a cutting mat
  python -m stopmo episode episode.json                 a full "Cooking with <App>" reel from a spec
       [--voice vo.m4a] [--stills] [--out out.mp4] [--sfx-dir DIR --sfx-map map.json]
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import shutil
import sys
import time
from pathlib import Path

from .core import ANIM_FPS, H, W, El, ffmpeg, rng, sequence

SKILL = Path(__file__).resolve().parent.parent


def _lib(args):
    from .sfx import Library
    sfx_dir = args.sfx_dir or os.environ.get("STOPMO_SFX_DIR")
    sfx_map = args.sfx_map or os.environ.get("STOPMO_SFX_MAP")
    return Library(sfx_dir, sfx_map)


def cmd_doctor(args):
    from .cutout import VISION, _vision_ok
    from .core import _FONT_CANDIDATES
    ok = True
    try:
        print("ffmpeg      ", ffmpeg())
    except Exception as e:  # noqa: BLE001
        ok = False
        print("ffmpeg       MISSING:", e)
    if _vision_ok():
        print("cut-outs     Apple Vision", VISION)
    else:
        try:
            import rembg  # noqa: F401
            print("cut-outs     rembg")
        except ImportError:
            ok = False
            print("cut-outs     MISSING: run setup.sh on macOS, or pip install rembg")
    for k, cands in _FONT_CANDIDATES.items():
        hit = next((c for c in cands if os.path.exists(c)), None)
        print(f"font {k:<11}", hit or "fallback (install the fonts listed in core.py for the full look)")
    try:
        import faster_whisper  # noqa: F401
        print("transcribe   faster-whisper")
    except ImportError:
        print("transcribe   not installed (pip install faster-whisper) -> timings are estimated from the script")
    sys.exit(0 if ok else 1)


def cmd_heads(args):
    from .heads import head_set
    paths = sorted(glob.glob(os.path.expanduser(args.selfies)))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    heads = head_set(paths, face_px=args.face_px, bw=args.bw, cache_dir=out / ".stopmo-cache")
    for p, im in zip(paths, heads):
        im.save(out / f"{Path(p).stem}_head.png")
    print(f"{len(heads)} paper heads -> {out}")


def cmd_loop(args):
    from . import props as pr
    from .heads import head_set
    from .render import Reel
    paths = sorted(glob.glob(os.path.expanduser(args.selfies)))
    if len(paths) < 2:
        sys.exit("need at least 2 selfies")
    cache = Path(args.out).parent / ".stopmo-cache"
    heads = head_set(paths, face_px=args.face_px, bw=args.bw, cache_dir=cache)
    R = Reel(args.seconds)
    if args.surface == "sky":
        bg = pr.sky_field(seed=4)
    else:
        bg = pr.cutting_mat(W + 120, H + 120, seed=1)
    R.add(El(bg, 0, R.duration, W / 2, H / 2, enter="cut", boil=0.4 if args.surface != "sky" else 0, z=-10))
    R.add(El(sequence(heads, hold=args.hold, seed=2), 0, R.duration, W / 2, H * 0.47, enter="cut", boil=args.boil,
             z=5, key="loophead"))
    if args.props:
        t = 1.2
        r = rng("loop-props")
        for name in args.props.split(","):
            if name == "mustache":
                R.add(El(pr.mustache(int(args.face_px * 0.9)), t, R.duration, W / 2,
                         H * 0.47 + 0.33 * args.face_px, z=6, key="loophead", sfx="boing"))
            elif name == "stars":
                for i in range(5):
                    R.add(El(pr.star(60, seed=i), t + 0.15 * i, R.duration, float(r.uniform(140, 940)),
                             float(r.uniform(300, 1500)), z=7, boil=1.5, sfx="twinkle" if i == 0 else None))
            t += 1.0
    for i in range(int(R.duration * ANIM_FPS / args.hold)):     # a soft paper tick on every swap
        R.sound(i * args.hold / ANIM_FPS, "pop3" if i % 2 else "pop2", 0.12)
    _finish(R, args, voice=None)


def _finish(R, args, voice):
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    wav = out.with_suffix(".mix.wav")
    mix = getattr(R, "mix", {}) or {}
    log = R.render_sfx(wav, _lib(args), voice=voice, voice_gain_db=mix.get("voice_gain_db", 0.0),
                       sfx_gain_db=mix.get("sfx_gain_db", 0.0), duck_db=mix.get("duck_db", 0.0))
    t = time.time()
    R.render(out, audio=wav)
    print(f"rendered {out} ({R.duration:.1f}s, {len(log)} sounds) in {time.time() - t:.0f}s")


def cmd_episode(args):
    from .recipes.cooking_show import build
    spec = Path(args.spec).resolve()
    R, cues, vo, _ = build(spec, voice=args.voice, transcript_model=args.model)
    print(f"timing from {cues.source}; {R.duration:.1f}s; {len(R.els)} paper pieces")
    print(cues.report())
    out = Path(args.out) if args.out else spec.parent / "out" / (spec.stem + ".mp4")
    if args.stills:
        times = []
        for b in json.loads(spec.read_text())["beats"]:
            s, e = cues.span(b["id"])
            times += [s + 0.35, (s + e) / 2, e - 0.15]
        p = out.with_name(out.stem + "_stills.jpg")
        R.stills(times, p, cols=6, scale=0.3)
        print("stills ->", p)
        return
    args.out = str(out)
    _finish(R, args, voice=vo)


def main(argv=None):
    ap = argparse.ArgumentParser(prog="stopmo", description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("doctor")
    h = sub.add_parser("heads")
    h.add_argument("selfies")
    h.add_argument("out")
    h.add_argument("--bw", action="store_true", help="photocopy black-and-white heads (default: colour)")
    h.add_argument("--face-px", type=int, default=260)
    lp = sub.add_parser("loop")
    lp.add_argument("selfies")
    lp.add_argument("out")
    lp.add_argument("--seconds", type=float, default=6.0)
    lp.add_argument("--hold", type=int, default=3, help="stop-motion steps per face (10 steps = 1 s)")
    lp.add_argument("--boil", type=float, default=1.8, help="hand-placement jitter")
    lp.add_argument("--face-px", type=int, default=330)
    lp.add_argument("--bw", action="store_true", help="photocopy black-and-white heads (default: colour)")
    lp.add_argument("--surface", choices=["mat", "sky"], default="mat")
    lp.add_argument("--props", default="mustache,stars")
    ep = sub.add_parser("episode")
    ep.add_argument("spec")
    ep.add_argument("--voice")
    ep.add_argument("--out")
    ep.add_argument("--stills", action="store_true")
    ep.add_argument("--model", default="small", help="faster-whisper model for word timings")
    for p in (lp, ep):
        p.add_argument("--sfx-dir")
        p.add_argument("--sfx-map")
    args = ap.parse_args(argv)
    {"doctor": cmd_doctor, "heads": cmd_heads, "loop": cmd_loop, "episode": cmd_episode}[args.cmd](args)


if __name__ == "__main__":
    main()

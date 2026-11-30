"""Reel container + renderer.

All motion lives on the stop-motion grid (ANIM_FPS), so only ANIM_FPS unique frames per second are drawn; ffmpeg
repeats each one to the 30 fps output. Frames render in parallel (fork workers) and pipe straight into x264.
"""
from __future__ import annotations

import multiprocessing as mp
import os
import subprocess
from pathlib import Path

from PIL import Image

from .core import ANIM_FPS, FPS, H, W, El, draw, ffmpeg, smooth_live, step


def q(t: float) -> float:
    """Snap a time onto the stop-motion grid."""
    return round(t * ANIM_FPS) / ANIM_FPS


class Reel:
    def __init__(self, duration: float, size=(W, H)):
        self.duration = q(duration)
        self.size = size
        self.els: list[El] = []
        self.sounds: list[tuple] = []        # (t, role, length)
        self.typing_spans: list[tuple] = []
        self.mix: dict = {}                  # {"sfx_gain_db": -3, "voice_gain_db": 0} from the spec

    # ------------------------------------------------------------ building
    def add(self, el: El, sound=True) -> El:
        if el.smooth:      # smooth pieces keep frame accuracy; stop-motion pieces snap to the step grid
            el.t0, el.t1 = round(el.t0 * FPS) / FPS, round(min(el.t1, self.duration) * FPS) / FPS
        else:
            el.t0, el.t1 = q(el.t0), q(min(el.t1, self.duration))
        if el.t1 <= el.t0:
            return el
        self.els.append(el)
        if sound and el.sfx:
            self.sounds.append((el.sfx_at if el.sfx_at is not None else el.t0, el.sfx, None))
        return el

    def sound(self, t, role, length=None):
        self.sounds.append((t, role, length))

    def typing(self, t0, t1):
        self.typing_spans.append((q(t0), q(t1)))

    # ------------------------------------------------------------ drawing
    def frame(self, t: float) -> Image.Image:
        c = Image.new("RGBA", self.size, (0, 0, 0, 255))
        draw(c, self.els, t + 1e-4)
        return c.convert("RGB")

    def stills(self, times, path, cols=4, scale=0.36, label=True):
        from PIL import ImageDraw
        ims = [self.frame(q(t)) for t in times]
        w, h = round(self.size[0] * scale), round(self.size[1] * scale)
        rows = (len(ims) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * w, rows * (h + 26)), "white")
        d = ImageDraw.Draw(sheet)
        for i, (t, im) in enumerate(zip(times, ims)):
            x, y = (i % cols) * w, (i // cols) * (h + 26)
            sheet.paste(im.resize((w, h), Image.LANCZOS), (x, y + 26))
            if label:
                d.text((x + 6, y + 6), f"{t:.2f}s", fill="black")
        sheet.save(path, quality=88)
        return path

    # ------------------------------------------------------------ output
    def render_sfx(self, path, library, voice=None, voice_gain_db=0.0, sfx_gain_db=0.0, duck_db=0.0):
        from .sfx import Track
        tr = Track(self.duration, library, sfx_gain_db)
        for t, role, length in sorted(self.sounds, key=lambda s: s[0]):
            tr.add(role, t, length)
        for t0, t1 in self.typing_spans:
            tr.typing(t0, t1)
        tr.write(path, voice=voice, voice_gain_db=voice_gain_db, duck_db=duck_db)
        return tr.log

    def render(self, out, audio=None, workers=None, crf=17):
        """Render at the full FPS. Frames inside one stop-motion step with no smooth motion are identical, so
        each such run is drawn once and written several times; smooth moments are drawn every frame."""
        n = int(round(self.duration * FPS))
        out = Path(out)
        out.parent.mkdir(parents=True, exist_ok=True)
        cmd = [ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
               "-s", f"{self.size[0]}x{self.size[1]}", "-framerate", str(FPS), "-i", "-"]
        if audio:
            cmd += ["-i", str(audio)]
        cmd += ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
                "-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-colorspace", "bt709",
                "-color_primaries", "bt709", "-color_trc", "bt709"]
        if audio:
            cmd += ["-c:a", "aac", "-b:a", "256k", "-shortest"]
        cmd += ["-movflags", "+faststart", str(out)]
        runs = []                       # (time to draw, how many output frames show it)
        for i in range(n):
            t = i / FPS
            key = ("s", i) if smooth_live(self.els, t) else ("k", step(t))
            if runs and runs[-1][0] == key:
                runs[-1][2] += 1
            else:
                runs.append([key, t, 1])
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        global _REEL
        _REEL = self
        workers = workers or max(1, (os.cpu_count() or 4) - 1)
        times = [r[1] for r in runs]
        written = 0
        try:
            ctx = mp.get_context("fork")
            with ctx.Pool(workers) as pool:
                for (key, _, count), buf in zip(runs, pool.imap(_frame_bytes, times, chunksize=2)):
                    for _ in range(count):
                        p.stdin.write(buf)
                    written += count
                    if written % 150 < count:
                        print(f"  frame {written}/{n}", flush=True)
        except (ValueError, OSError):      # no fork (Windows): render serially
            for (key, t, count) in runs:
                buf = _frame_bytes(t)
                for _ in range(count):
                    p.stdin.write(buf)
        p.stdin.close()
        if p.wait() != 0:
            raise RuntimeError("ffmpeg failed")
        return out


_REEL: Reel | None = None


def _frame_bytes(t):
    return _REEL.frame(t).tobytes()

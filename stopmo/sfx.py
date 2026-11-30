"""Sound design for paper stop-motion: every snap, click, keystroke and reveal gets its own sound.

Two sources per role, picked automatically:
  1. YOUR sound library (recommended): a folder of licensed effects + a JSON map
     {"pop": ["Cartoon, Pop, Various", 0.0, 0.4, -12], ...}  (file-name part, start s, length s, peak dBFS)
     Point to it with --sfx-dir and --sfx-map (see templates/sfx_map.example.json).
  2. Built-in synthesis: every role has a procedural fallback, so a render never fails for lack of files.

Roles: pop pop2 pop3 click typing whoosh swish magic twinkle paper boing kiss ding flash success notif tick tock
"""
from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path

import numpy as np

from .core import ffmpeg, rng

SR = 48000
ROLE_PEAK = {"pop": -12, "pop2": -12, "pop3": -12, "click": -9, "typing": -13, "whoosh": -10, "swish": -13,
             "magic": -12, "twinkle": -13, "paper": -11, "boing": -12, "kiss": -13, "ding": -13, "flash": -13,
             "success": -12, "notif": -13, "tick": -17, "tock": -18}


# ------------------------------------------------------------------ synthesis
def _t(dur):
    return np.arange(int(dur * SR)) / SR


def _env(n, a=0.002, decay=8.0):
    t = np.arange(n) / SR
    e = np.exp(-t * decay)
    ai = max(1, int(a * SR))
    e[:ai] *= np.linspace(0, 1, ai)
    return e


def _lp(x, k):
    """Cheap low-pass (moving average of k samples)."""
    if k <= 1:
        return x
    c = np.cumsum(np.insert(x, 0, 0.0))
    y = (c[k:] - c[:-k]) / k
    return np.concatenate([y, np.zeros(k - 1)])


def _synth(role, seed=0):
    r = rng("sfx", role, seed)
    if role in ("pop", "pop2", "pop3"):
        f0 = {"pop": 950, "pop2": 1250, "pop3": 760}[role] * r.uniform(0.92, 1.08)
        t = _t(0.12)
        f = f0 * np.exp(-t * 28) + 180
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(t), 0.001, 38)
        x[:60] += r.uniform(-1, 1, 60) * 0.6
        return x
    if role in ("tick", "tock"):        # a clock: short resonant wooden-metal click, tock a little lower
        t = _t(0.05)
        f = 3100.0 if role == "tick" else 2350.0
        x = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.51 * t)) * _env(len(t), 0.0004, 120)
        n = r.uniform(-1, 1, len(t)) * _env(len(t), 0.0002, 400) * 0.5
        return x + n
    if role == "click":
        t = _t(0.04)
        x = r.uniform(-1, 1, len(t)) * _env(len(t), 0.0003, 260)
        return x - _lp(x, 6) + 0.4 * np.sin(2 * np.pi * 2300 * t) * _env(len(t), 0.0005, 160)
    if role == "typing":
        out = np.zeros(int(3.0 * SR))
        pos = 0
        while pos < len(out) - SR // 10:
            c = _synth("click", int(r.integers(1e6))) * r.uniform(0.45, 1.0)
            out[pos:pos + len(c)] += c
            pos += int(r.uniform(0.055, 0.15) * SR)
        return out
    if role in ("whoosh", "swish"):
        dur = 0.55 if role == "whoosh" else 0.3
        n = int(dur * SR)
        x = r.normal(0, 1, n)
        p = np.linspace(0, 1, n)
        env = np.sin(np.pi * p) ** 2.2
        y = np.zeros(n)
        for i, k in enumerate((40, 22, 12, 7)):
            seg = _lp(x, k)
            y += seg * np.clip(1 - abs(p - (0.25 + 0.17 * i)) * 3, 0, 1)
        return y * env
    if role in ("magic", "twinkle", "success"):
        notes = [1046.5, 1318.5, 1568.0, 2093.0, 2637.0] if role != "twinkle" else [2093.0, 2637.0, 3136.0]
        dur = 1.3
        out = np.zeros(int(dur * SR))
        for i, fr in enumerate(notes):
            st = int(i * (0.06 if role == "twinkle" else 0.075) * SR)
            t = _t(dur - st / SR)
            tone = (np.sin(2 * np.pi * fr * t) + 0.35 * np.sin(2 * np.pi * fr * 2.01 * t)
                    + 0.15 * np.sin(2 * np.pi * fr * 3.02 * t)) * _env(len(t), 0.002, 5.5)
            out[st:st + len(tone)] += tone
        sh = r.normal(0, 1, len(out))
        sh = (sh - _lp(sh, 3)) * _env(len(out), 0.05, 3.2) * 0.25
        return out + sh
    if role == "paper":
        n = int(0.6 * SR)
        out = np.zeros(n)
        for _ in range(14):
            st = int(r.uniform(0, 0.45) * SR)
            ln = int(r.uniform(0.01, 0.05) * SR)
            b = r.normal(0, 1, ln)
            b = (b - _lp(b, 4)) * _env(ln, 0.001, 60)
            out[st:st + ln] += b * r.uniform(0.3, 1)
        return out
    if role == "boing":
        t = _t(0.6)
        f = 180 + 220 * (1 - np.exp(-t * 10)) + 60 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 4)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(t), 0.003, 5)
    if role == "kiss":
        t = _t(0.18)
        f = 500 + 1600 * t / 0.18
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(t), 0.002, 22)
        x[:300] += r.normal(0, 1, 300) * np.linspace(1, 0, 300)
        return x
    if role in ("ding", "notif"):
        t = _t(1.0 if role == "ding" else 0.4)
        f = 1318.5 if role == "ding" else 1760.0
        return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t)) * _env(len(t), 0.001, 6)
    if role == "flash":
        n = int(0.35 * SR)
        x = r.normal(0, 1, n)
        return (x - _lp(x, 3)) * _env(n, 0.001, 20) + 0.3 * np.sin(2 * np.pi * 3800 * _t(0.35)) * _env(n, 0.01, 9)
    raise KeyError(role)


# ------------------------------------------------------------------ library
class Library:
    def __init__(self, sfx_dir=None, sfx_map=None):
        self.dir = Path(sfx_dir).expanduser() if sfx_dir else None
        self.map = {}
        if sfx_map and Path(sfx_map).exists():
            self.map = json.loads(Path(sfx_map).read_text())
        self.cache = {}

    def load(self, role):
        if role in self.cache:
            return self.cache[role]
        a = None
        spec = self.map.get(role)
        if self.dir and spec and self.dir.exists():
            part, start, dur, peak = (spec + [None, None, None])[:4]
            name = next((f for f in sorted(os.listdir(self.dir)) if part in f), None)
            if name:
                af = f"atrim={start or 0}" + (f":{(start or 0) + dur}" if dur else "") + ",asetpts=PTS-STARTPTS"
                raw = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-i", str(self.dir / name),
                                      "-af", af, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                                     check=True, capture_output=True).stdout
                a = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
                peak_db = peak if peak is not None else ROLE_PEAK.get(role, -12)
        if a is None:
            mono = _synth(role)
            a = np.stack([mono, mono], 1).astype(np.float32)
            peak_db = ROLE_PEAK.get(role, -12)
        a *= 10 ** (peak_db / 20) / max(1e-6, float(np.abs(a).max()))
        f = min(len(a), int(0.012 * SR))
        a[-f:] *= np.linspace(1, 0, f)[:, None]
        self.cache[role] = a
        return a


class Track:
    """Sound-effect bed for a reel of `duration` seconds."""

    def __init__(self, duration, library: Library, gain_db=0.0):
        self.lib = library
        self.gain = 10 ** (gain_db / 20)
        self.buf = np.zeros((int((duration + 2) * SR), 2), np.float32)
        self.duration = duration
        self.log = []

    def add(self, role, t, length=None, gain_db=0.0):
        if not role:
            return
        a = self.lib.load(role)
        if length:
            a = a[: int(length * SR)].copy()
            f = min(len(a), int(0.03 * SR))
            a[-f:] *= np.linspace(1, 0, f)[:, None]
        if role in ("whoosh", "swish"):        # whooshes land on their loudest point
            t -= int(np.argmax(np.abs(a).sum(1))) / SR
        i = max(0, int(t * SR))
        j = min(len(self.buf), i + len(a))
        self.buf[i:j] += a[: j - i] * (10 ** (gain_db / 20)) * self.gain
        self.log.append((round(t, 2), role))

    def typing(self, t0, t1):
        """Keyboard under on-screen typing from t0 to t1 (loops the typing sample)."""
        t = t0
        a = self.lib.load("typing")
        L = len(a) / SR
        while t < t1 - 0.05:
            self.add("typing", t, min(L, t1 - t))
            t += L

    def write(self, path, voice=None, voice_gain_db=0.0, duck_db=0.0):
        """Write the mix (voice + effects) as WAV. voice: path to the voiceover (any format ffmpeg reads).
        duck_db < 0 lowers the effects while the voice is talking (sidechain-style), so words stay on top."""
        n = int(self.duration * SR)
        mix = self.buf[:n].copy()
        if voice:
            raw = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-i", str(voice), "-vn", "-ac", "2",
                                  "-ar", str(SR), "-f", "f32le", "-"], check=True, capture_output=True).stdout
            v = np.frombuffer(raw, np.float32).reshape(-1, 2)[:n] * (10 ** (voice_gain_db / 20))
            if duck_db:
                hop = int(0.01 * SR)                                  # 10 ms envelope
                env = np.abs(v).max(axis=1)
                frames = np.array([env[i:i + hop].max() for i in range(0, len(env), hop)])
                talk = np.clip((frames - 0.02) / 0.08, 0, 1)
                k = np.ones(15) / 15                                   # ~150 ms release smoothing
                talk = np.maximum(talk, np.convolve(talk, k, mode="same"))
                g = 10 ** (duck_db * talk / 20)
                gs = np.repeat(g, hop)[: len(v)]
                mix[: len(gs)] *= gs[:, None]
            mix[: len(v)] += v
        peak = float(np.abs(mix).max())
        if peak > 0.98:
            mix *= 0.98 / peak
        subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2",
                        "-i", "-", str(path)], input=mix.astype(np.float32).tobytes(), check=True)
        return path

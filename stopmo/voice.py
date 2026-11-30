"""Voiceover prep: insert pauses (so a card can stay on screen longer), deepen and warm the voice, even out the
level. Word timings from the original take are shifted to match, so every cue still lands on its word.

spec.assets.voice_fx = {
  "cuts":   [[23.12, 25.72]],  # [start, end] in the ORIGINAL take to remove (a fluffed line you re-said)
  "pauses": [[4.90, 1.0]],     # [time in the ORIGINAL take, seconds of room tone to insert]
  "preset": "crisp",           # crisp = clear and present (de-mud, presence, air) | warm = fuller, softer
  "deepen": 0.0,               # semitones lower (0 = off); small values (0.5-1.2) keep it natural
  "loudness": -15              # integrated LUFS (true peak -1.5 dB)
}
"""
from __future__ import annotations

import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np

from .core import ffmpeg

SR = 48000


def _decode(src):
    raw = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-i", str(src), "-vn", "-ac", "2", "-ar",
                          str(SR), "-f", "f32le", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def _room_tone(a, dur):
    """The quietest 0.25 s of the take, looped with crossfades, so a pause doesn't sound like a dropout."""
    win = int(0.25 * SR)
    if len(a) < win * 2:
        return np.zeros((int(dur * SR), 2), np.float32)
    rms = [float(np.sqrt(np.mean(a[i:i + win] ** 2))) for i in range(0, len(a) - win, win // 2)]
    i = int(np.argmin(rms)) * (win // 2)
    chunk = a[i:i + win]
    n = int(dur * SR)
    reps = int(np.ceil(n / win)) + 1
    return np.tile(chunk, (reps, 1))[:n] * 0.8


def insert_pauses(a, pauses):
    out = a
    for t, dur in sorted(pauses, key=lambda p: -p[0]):          # back to front keeps earlier times valid
        i = int(t * SR)
        tone = _room_tone(a, dur)
        f = min(len(tone) // 2, int(0.01 * SR))
        if f:
            ramp = np.linspace(0, 1, f)[:, None]
            tone[:f] *= ramp
            tone[-f:] *= ramp[::-1]
        out = np.concatenate([out[:i], tone, out[i:]])
    return out


def apply_cuts(a, cuts):
    """Remove [start, end] spans (original-take seconds) with 10 ms crossfades."""
    out = a
    f = int(0.01 * SR)
    for t0, t1 in sorted(cuts, key=lambda c: -c[0]):
        i0, i1 = int(t0 * SR), int(t1 * SR)
        head, tail = out[:i0].copy(), out[i1:].copy()
        if len(head) > f and len(tail) > f:
            ramp = np.linspace(0, 1, f)[:, None]
            head[-f:] = head[-f:] * ramp[::-1] + tail[:f] * ramp
            tail = tail[f:]
        out = np.concatenate([head, tail])
    return out


def map_time(t, cuts=(), pauses=()):
    """Original-take time -> edited time (None if t falls inside a cut)."""
    d = 0.0
    for c0, c1 in cuts:
        if c0 <= t < c1:
            return None
        if t >= c1:
            d -= c1 - c0
    for p, dur in pauses:
        if t >= p:
            d += dur
    return t + d


def shift_words(words, pauses, cuts=()):
    """Shift transcript words to the edited timeline (words inside a cut are dropped)."""
    res = []
    for w in words:                    # by midpoint: whisper's word edges are approximate
        mid = (w["s"] + w["e"]) / 2
        m = map_time(mid, cuts, pauses)
        if m is None:
            continue
        d = m - mid
        res.append({**w, "s": round(w["s"] + d, 3), "e": round(w["e"] + d, 3)})
    return res


def prepare(src, cache_dir, fx: dict):
    """Process the voiceover once (cached by settings); returns the path of the processed WAV."""
    key = hashlib.md5((str(src) + json.dumps(fx, sort_keys=True)).encode()).hexdigest()[:10]
    out = Path(cache_dir) / f"voice_{key}.wav"
    if out.exists():
        return out
    cuts, pauses = fx.get("cuts", []), fx.get("pauses", [])
    a = _decode(src)
    # pauses are given in original-take time: insert them first (back to front), shifting cut spans after them
    a = insert_pauses(a, pauses)
    shifted_cuts = [[map_time(c0, (), pauses), map_time(c1, (), pauses)] for c0, c1 in cuts]
    a = apply_cuts(a, shifted_cuts)
    tmp = Path(cache_dir) / f"voice_{key}_raw.wav"
    subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2",
                    "-i", "-", str(tmp)], input=a.astype(np.float32).tobytes(), check=True)
    chain = []
    st = float(fx.get("deepen", 0.0))
    if st:
        f = 2 ** (-st / 12)
        chain += [f"asetrate={int(SR * f)}", f"aresample={SR}", f"atempo={1 / f:.5f}"]
    preset = fx.get("preset", "warm" if fx.get("warm", True) else "none")
    if preset == "crisp":      # clear + present: cut rumble and mud, lift presence and air, tame esses, even out
        chain += ["highpass=f=85", "equalizer=f=260:t=q:w=1.1:g=-3", "lowshelf=f=150:g=1.5",
                  "equalizer=f=4200:t=q:w=1.0:g=3", "highshelf=f=9500:g=2.5", "deesser=i=0.45",
                  "acompressor=threshold=-22dB:ratio=3:attack=5:release=110:makeup=2"]
    elif preset == "warm":
        chain += ["highpass=f=70", "lowshelf=f=180:g=3", "equalizer=f=3200:t=q:w=1.2:g=-2", "deesser=i=0.35",
                  "acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=1.5"]
    chain += [f"loudnorm=I={fx.get('loudness', -16)}:TP=-1.5:LRA=9", f"aresample={SR}"]
    subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(tmp), "-af", ",".join(chain),
                    "-ar", str(SR), "-ac", "2", str(out)], check=True)
    tmp.unlink(missing_ok=True)
    return out

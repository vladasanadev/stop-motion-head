"""Word timing: every element is cued to a spoken word, never to a hand-typed second.

The script is a list of beats ({"id": "hook", "say": "This stop-motion trend? ..."}). Each script word gets a
time from the voiceover transcript (faster-whisper word timestamps, aligned with difflib so small wording
changes don't break it). Without a voiceover the times are estimated from a natural speaking pace, so a reel
can be built and previewed before the voice is recorded, then re-timed by just adding the audio.
"""
from __future__ import annotations

import difflib
import json
import re
from pathlib import Path

WPS = 2.75        # estimate pace (words per second) when there's no audio yet


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))


def words_of(text: str):
    return [w for w in re.split(r"\s+", text.strip()) if w]


def transcribe(audio, out_json, model="small", lang="en"):
    """faster-whisper word timestamps -> {"words": [{"w", "s", "e"}]} (cached in out_json)."""
    out = Path(out_json)
    if out.exists():
        return json.loads(out.read_text())
    from faster_whisper import WhisperModel
    m = WhisperModel(model, device="cpu", compute_type="int8")
    segs, _ = m.transcribe(str(audio), language=lang, word_timestamps=True, vad_filter=False)
    words = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
    data = {"words": words}
    out.write_text(json.dumps(data, indent=1))
    return data


class Cues:
    def __init__(self, beats, transcript=None, lead_in=0.25):
        self.beats = beats
        self.ids = [b["id"] for b in beats]
        self.script = [(b["id"], i, w) for b in beats for i, w in enumerate(words_of(b["say"]))]
        self.times = {}
        if transcript and transcript.get("words"):
            self._align(transcript["words"])
            self.source = "voiceover"
        else:
            self._estimate(lead_in)
            self.source = "estimate"
        last = max(e for _, e in self.times.values())
        self.duration = last + 0.9

    def _estimate(self, t):
        for bid in self.ids:
            for (b, i, w) in self.script:
                if b != bid:
                    continue
                d = max(0.22, 0.13 + 0.055 * len(norm(w)))
                self.times[(b, i)] = (t, t + d)
                t += (0.14 + 0.044 * len(norm(w))) * (2.75 / WPS)
                t = t if not w.endswith((".", "?", "!")) else t + 0.28
                t = t if not w.endswith((",", ":", "—", ";")) else t + 0.12
            t += 0.15

    def _align(self, tw):
        # hyphenated script words ("stop-motion") align on their first part: whisper often splits them
        a = [norm(w.split("-")[0] or w) for (_, _, w) in self.script]
        b = [norm(x["w"]) for x in tw]
        sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
        hit = {}
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                hit[blk.a + k] = blk.b + k
        # fuzzy pass for near-misses ("Vlada" vs "Lada")
        for i, w in enumerate(a):
            if i in hit:
                continue
            prev = max([hit[j] for j in hit if j < i], default=-1)
            nxt = min([hit[j] for j in hit if j > i], default=len(b))
            best, score = None, 0.6
            for j in range(prev + 1, nxt):
                r = difflib.SequenceMatcher(a=w, b=b[j]).ratio()
                if r > score:
                    best, score = j, r
            if best is not None:
                hit[i] = best
        # interpolate the rest between neighbours
        n = len(a)
        for i in range(n):
            if i in hit:
                x = tw[hit[i]]
                self.times[self.script[i][:2]] = (x["s"], x["e"])
        known = sorted((i, self.times[self.script[i][:2]]) for i in range(n) if self.script[i][:2] in self.times)
        for i in range(n):
            key = self.script[i][:2]
            if key in self.times:
                continue
            lo = max([k for k in known if k[0] < i], default=None, key=lambda k: k[0])
            hi = min([k for k in known if k[0] > i], default=None, key=lambda k: k[0])
            if lo and hi:
                p = (i - lo[0]) / (hi[0] - lo[0])
                s = lo[1][1] + p * (hi[1][0] - lo[1][1])
            elif lo:
                s = lo[1][1] + 0.3 * (i - lo[0])
            else:
                s = max(0.0, hi[1][0] - 0.3 * (hi[0] - i)) if hi else 0.3 * i
            self.times[key] = (s, s + 0.25)

    # ------------------------------------------------------------ queries
    def word(self, beat, which=0, end=False):
        """Time of a word in a beat: index, or the text of the word (first occurrence)."""
        if isinstance(which, str):
            ws = [norm(w) for (b, _, w) in self.script if b == beat]
            target = norm(which)
            idx = next((i for i, w in enumerate(ws) if w == target), None)
            if idx is None:
                idx = next((i for i, w in enumerate(ws) if target in w), 0)
            which = idx
        if which < 0:
            which = len([1 for (b, _, _) in self.script if b == beat]) + which
        s, e = self.times[(beat, which)]
        return e if end else s

    def start(self, beat):
        return self.word(beat, 0)

    def end(self, beat):
        return self.word(beat, -1, end=True)

    def span(self, beat):
        """(start, end) of a beat, where end runs to the next beat's start (so scenes butt-join)."""
        i = self.ids.index(beat)
        s = self.start(beat) if i else 0.0
        e = self.start(self.ids[i + 1]) if i + 1 < len(self.ids) else self.duration
        return s, e

    def report(self):
        rows = []
        for bid in self.ids:
            ws = [(w, self.times[(b, i)]) for (b, i, w) in self.script if b == bid]
            rows.append(f"{bid:>10}  {ws[0][1][0]:6.2f}-{ws[-1][1][1]:6.2f}  " + " ".join(w for w, _ in ws))
        return "\n".join(rows)

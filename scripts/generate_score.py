"""Compose the original 15-second Paper Worlds score. NumPy + FFmpeg, no API.

128 BPM / eight bars. Warm analog chords, a driving pulse and a high bell motif.
Usage: python scripts/generate_score.py [destination.wav]
"""
from pathlib import Path
import sys
import wave
import numpy as np

SR = 48000
DURATION = 15
BEAT = 60 / 128


def compose():
    rng = np.random.default_rng(49)
    mix = np.zeros((int(SR * DURATION), 2), dtype=np.float64)

    def add(sound, at, level=1, pan=0):
        start = int(at * SR)
        if start >= len(mix):
            return
        sound = sound[:len(mix) - start] * level
        mix[start:start + len(sound), 0] += sound * np.sqrt((1 - pan) / 2)
        mix[start:start + len(sound), 1] += sound * np.sqrt((1 + pan) / 2)

    def tone(midi, duration, kind='pad'):
        t = np.arange(int(duration * SR)) / SR
        f = 440 * 2 ** ((midi - 69) / 12)
        if kind == 'pad':
            y = sum(np.sin(2 * np.pi * f * detune * t + .25 * np.sin(t * .7)) / 3
                    for detune in (.997, 1, 1.003))
            for h in range(2, 7):
                y += np.sin(2 * np.pi * f * h * t) * .22 / h
            env = np.minimum(1, t / .28) * np.minimum(1, (duration - t) / .6)
        elif kind == 'bell':
            y = np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * f * 2.002 * t) + .09 * np.sin(2 * np.pi * f * 3.99 * t)
            env = np.minimum(1, t / .009) * np.exp(-t * 2.5)
        elif kind == 'bass':
            y = np.sin(2 * np.pi * f * t) + .28 * np.sin(2 * np.pi * f * 2 * t) + .11 * np.sin(2 * np.pi * f * 3 * t)
            env = np.minimum(1, t / .013) * np.exp(-t * 5)
        else:
            y = sum(np.sin(2 * np.pi * f * h * t) / h ** 1.5 for h in range(1, 7))
            env = np.minimum(1, t / .006) * np.exp(-t * 8)
        return y * env

    chords = [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [53, 60, 65, 69, 72], [48, 55, 60, 64, 67],
              [50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [48, 55, 60, 64, 67], [50, 57, 62, 65, 74]]
    for bar, chord in enumerate(chords):
        at = bar * 4 * BEAT
        for j, note in enumerate(chord):
            add(tone(note, 4 * BEAT + .55), at, .14, (j - 2) * .32)
        for beat in range(4):
            add(tone(chord[0] - 12, .65, 'bass'), at + beat * BEAT, .37)
        for j in range(8):
            note = chord[[1, 2, 3, 2, 4, 3, 2, 4][j]] + 12
            add(tone(note, .8, 'pluck'), at + j * BEAT / 2, .055 if bar < 2 else .095, .55 * (-1) ** j)

    # Memorable, spacious D-minor motif above the propulsive bed.
    for beat, note in [(0, 81), (3, 77), (6, 79), (8, 81), (11, 84), (14, 81), (16, 86), (19, 84), (22, 81), (24, 79), (27, 77), (28, 86)]:
        add(tone(note, 2.7, 'bell'), beat * BEAT, .12, np.sin(beat) * .4)
    for beat in range(32):
        t = np.arange(int(SR * .48)) / SR
        # A deep cinematic drum, not a clipped club kick.
        phase = 2 * np.pi * (43 * t + 4.5 * (1 - np.exp(-t * 20)))
        kick = np.sin(phase) * np.exp(-t * 10) + rng.normal(0, 1, len(t)) * np.exp(-t * 75) * .08
        add(kick, beat * BEAT, .43 if beat >= 8 else .2)
        if beat % 2:
            n = rng.normal(0, 1, len(t)); n = n - np.roll(n, 1)
            snare = n * np.exp(-t * 22) * .12 + np.sin(2 * np.pi * 147 * t) * np.exp(-t * 19) * .16
            add(snare, beat * BEAT, .4 if beat >= 8 else .15, -.12)
        if beat >= 8:
            for k in range(2):
                tt = np.arange(int(.09 * SR)) / SR
                noise = rng.normal(0, 1, len(tt)); noise = noise - np.roll(noise, 1)
                add(noise * np.exp(-tt * 85), (beat + k * .5) * BEAT, .025, .5)
    # Transitions are scored with broad, soft reverse swells.
    for end in (5, 10, 14):
        t = np.arange(int(SR * 1.2)) / SR
        n = rng.normal(0, 1, len(t)); n = np.convolve(n, np.ones(80) / 80, 'same')
        add(n * (t / 1.2) ** 2 * np.sin(np.pi * t / 1.2), end - 1.2, .7, .1)

    dry = mix.copy()
    for delay, amount in [(.234375, .18), (.46875, .13), (.71, .09), (.93, .06), (1.17, .04)]:
        n = int(delay * SR)
        mix[n:] += dry[:-n, ::-1] * amount
    mix = np.tanh(mix * 1.15)
    mix /= max(1, np.max(np.abs(mix)) / .9)
    mix[:int(.025 * SR)] *= np.linspace(0, 1, int(.025 * SR))[:, None]
    mix[-int(.7 * SR):] *= np.linspace(1, 0, int(.7 * SR))[:, None] ** 1.3
    return mix


def main():
    out = Path(sys.argv[1] if len(sys.argv) > 1 else 'paper-worlds.wav')
    out.parent.mkdir(parents=True, exist_ok=True)
    pcm = (compose() * 32767).astype('<i2')
    with wave.open(str(out), 'wb') as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())
    print(out)


if __name__ == '__main__':
    main()

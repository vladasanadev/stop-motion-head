# Architecture

```
episode.json ──► recipe (scenes) ──► Reel{ El[], sounds[], typing[] } ──► render ──► ffmpeg ──► MP4
                    ▲        ▲                                   │
           Cues (timing)   Assets (heads, host, props)          └─► sfx.Track ──► mix.wav
```

## The element model (`stopmo/core.py`)

A reel is a flat list of `El`, each one a piece of paper:

```python
El(img, t0, t1, x, y,            # image (or callable(t, k) -> image), on-screen interval, centre
   scale=1, rot=0,
   enter="pop",                  # pop | drop | grow | cut | slide:dx,dy   (stepped, no tweening)
   boil=1.0,                     # hand-placement jitter amplitude (0 = pin-sharp UI)
   move=None,                    # callable(t) -> (dx, dy, drot), evaluated on the stop-motion grid
   z=0, sfx=None, key="", clip=None)
```

- **The stop-motion clock.** `step(t) = floor(t * ANIM_FPS)`. Jitter (`boil`) and entrances are functions of the
  step. Ordinary paper elements hold their poses on that grid; `smooth=True` elements evaluate at
  the output frame rate for camera-like movement, steam and reveals.
- **Determinism.** Every random choice (jitter, torn edges, swap order) comes from `rng(key…)`, which is seeded
  by a hash of its key, so a re-render is byte-identical, and two pieces sharing a `key` move together (the
  moustache shares the head's key, so it stays on the lip).
- **Animated images.** `img` can be `callable(t, k)`: `sequence(frames, hold)` is the swapping head, and the chat
  panel is a callable cached on its visible state (thumb count, typed text, pressed, caret).
- **Clip.** `clip=(x0, y0, x1, y1)` confines a piece to a region (the bottom half of the split opener).

## Paper heads (`stopmo/heads.py`)

1. Person cut-out (Apple Vision `person` mask, or rembg) + face landmarks (centre, height, chin, roll).
2. Scissor path: a superellipse round head + hair, tapered at the jaw, its bottom `chin_cut` face-heights under the
   chin, with a low-frequency wobble. It's intersected with the person mask, then a morphological opening drops
   thin bits (straws, fingers) and only the piece connected to the face is kept.
3. Photocopy treatment (greyscale, autocontrast, ×1.35 contrast) or colour.
4. Scale to `face_px`, level the eyes, pin the face centre to (50%, 52%) of a fixed canvas, so every head in a set
   is interchangeable.
5. White die-cut edge (dilate, then a noisy threshold near the edge only), paper grain, soft shadow.

## Timing (`stopmo/timing.py`)

`Cues(beats, transcript)` flattens every beat's `say` into words and aligns them to faster-whisper's word
timestamps with `difflib` (exact blocks first, then fuzzy matches above 0.6 similarity, then interpolation
between known neighbours). Without a transcript it estimates about 2.75 words/s, with extra pauses at
punctuation. Scenes ask `cues.word(beat, "trend?")` or `cues.span(beat)`. Spans butt-join (a beat ends exactly
where the next one starts), so there are never empty frames between scenes.

## Sound (`stopmo/sfx.py`)

`Library(sfx_dir, map)` resolves a **role** to audio: from the user's files (substring match, trim, peak-normalise)
or a procedural synth (chirped sines for pops, filtered noise for whooshes and paper, bell partials for
magic/ding, a click train for typing). `Track` places roles at times (whooshes are aligned on their loudest point)
and writes the voice + effects mix.

## Adding a recipe or scene

1. Write `def my_scene(R, A, spec, beat, cues)`: read the beat, call `R.add(El(...))` and `R.sound(t, role)`.
2. Register it in `SCENES`. For a whole new format, add `stopmo/recipes/<name>.py` with a `build(spec_path)`
   returning `(Reel, Cues, voice, spec)`, and dispatch on `spec["format"]` in `__main__.py`.
3. Check with `--stills` (three frames per beat) before rendering.

House rules: stepped paper actors with optional smooth camera/reveal motion, meaningful sound roles,
no unlicensed third-party assets, and keep key text
clear of the platform UI zones (top 220 px, bottom about 440 px).

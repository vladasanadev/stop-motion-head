# stop-motion-head

**Cook the viral paper stop-motion head trend with Claude, from 5 selfies to a finished 1080×1920 reel, fully
local.**

Your selfies become scissor-cut, photocopied paper heads that swap on a green cutting mat the way hand-made
stop motion does: one head, many expressions, a little wobble every frame. On top of that sits a full
**"Cooking with &lt;App&gt;"** collage-reel format (chat-app opener, show sign, menu, four recipe steps on a silver
platter, comment CTA), with every sticker and sound cued to the words in your voiceover.

It's a [Claude Code skill](https://docs.claude.com/en/docs/claude-code/skills) and a standalone CLI. It uses no
stock images, makes no API calls and uploads nothing: Pillow, NumPy and a bundled ffmpeg do all the work.

---

## What you can make

| Command | Output | Time* |
|---|---|---|
| `stopmo loop "selfies/*.jpg" loop.mp4` | **The trend itself**: a swapping paper head on a cutting mat, moustache and stars popping on, a paper tick on every swap | ~3 s |
| `stopmo heads "selfies/*.jpg" heads/` | Aligned paper-head PNGs (same face size and position) to drop into CapCut, Canva or Premiere | ~15 s |
| `stopmo episode episode.json` | A complete 25–30 s **Cooking with &lt;App&gt;** reel, timed to your voiceover, with about 60 sound effects | ~25 s |

<sub>*Apple M-series, 9 selfies, after the first run (cut-outs are cached).</sub>

## Quickstart: in Claude Code

```bash
git clone https://github.com/vladasanadev/top-motion-head-edit ~/.claude/skills/stop-motion-head
~/.claude/skills/stop-motion-head/setup.sh
```

Then open Claude Code, attach your selfies, and ask:

> /stop-motion-head make me the paper stop-motion head with these selfies

or, for the full reel:

> /stop-motion-head turn my script and voiceover into a Cooking with Claude episode

Claude checks your materials, writes the episode spec from your script, renders a contact sheet so you can review
it, then renders the MP4.

## Quickstart: CLI only

```bash
git clone https://github.com/vladasanadev/top-motion-head-edit stop-motion-head && cd stop-motion-head
./setup.sh                                   # Python venv + bundled ffmpeg + cut-out backend, then runs `doctor`
./stopmo-cli loop "~/Pictures/selfies/*.jpg" out/loop.mp4 --seconds 6
cp templates/episode.example.json ~/my-episode/episode.json   # edit names, script, asset paths
./stopmo-cli episode ~/my-episode/episode.json --stills       # review frames first
./stopmo-cli episode ~/my-episode/episode.json --voice ~/my-episode/vo.m4a
```

## Mise en place: what to prepare

The selfies make or break the effect. The full guide, with shot list and voiceover tips, is in
**[docs/materials.md](docs/materials.md)**.

| | Minimum | Best |
|---|---|---|
| **Selfies** | 3 | **5–9**, one face each, face ≥ 400 px tall, eyes visible, *different expressions* (smile, grin, kiss face, side-eye, looking up), one or two **with and without glasses** |
| **Voiceover** | none (timing is estimated) | 20–30 s, quiet room, no music. Word timings come from faster-whisper |
| **Host head / body** | none (first selfie is used) | your own "big-head" collage (chef hat + moustache), any background |
| **App logo** | none | PNG of the app you're demoing |
| **Sound library** | none (all sounds synthesised) | your licensed effects folder + a role map ([template](templates/sfx_map.example.json)) |

## How it works

```mermaid
flowchart LR
    S[selfies] --> C["cut-out<br/>Apple Vision / rembg"]
    C --> P["paper head<br/>superellipse scissor cut<br/>photocopy B&W, white edge"]
    P --> A["align<br/>same face size + centre"]
    V[voiceover] --> T["faster-whisper<br/>word timings"]
    J[episode.json] --> R
    T --> R["recipe<br/>scenes → timed paper pieces"]
    A --> R
    R --> G["stop-motion grid<br/>10 fps, boil jitter, stepped pops"]
    G --> F["ffmpeg<br/>1080×1920 H.264 + mix"]
    R --> X["sound bed<br/>pops · clicks · typing · magic"] --> F
```

What makes it read as real stop motion and not "animated stickers":

- **Everything lives on a 10 fps grid.** Each drawn frame is held for 3 video frames, and nothing tweens smoothly.
- **Boil:** every piece of paper gets a fresh hand-placement offset (±2.6 px, ±0.9°) on every step, seeded so
  re-renders are identical.
- **Stepped entrances:** pieces snap in through 3–5 discrete scales (`pop`, `drop`, `grow`), never with an
  easing curve.
- **Swap rhythm:** a new face every 3 steps (3.3 swaps/s), with no face repeated back to back.
- **The paper:** a superellipse scissor path under the jaw, a 9 px off-white edge with a hand-cut wobble, fine
  paper grain, a soft drop shadow, and photocopy contrast on the black-and-white heads.

Architecture, the element model and how to add scenes: **[docs/architecture.md](docs/architecture.md)**.
Spec reference: **[docs/spec.md](docs/spec.md)**.

## Platform support

| | macOS 14+ | Linux | Windows |
|---|---|---|---|
| Cut-outs | Apple Vision (hair-accurate, offline) | rembg | rembg |
| Fonts | system fonts (Times, SignPainter, Noteworthy, Chalkduster, Rockwell…) | DejaVu fallback | DejaVu fallback |
| Rendering | parallel (fork) | parallel (fork) | serial |

## Repository layout

```
SKILL.md                 instructions Claude follows when the skill triggers
stopmo-cli               CLI entry point (uses the skill's own venv)
setup.sh                 one-time setup
stopmo/
  core.py                canvas, stop-motion clock, boil, die-cut, element model
  heads.py               selfies → aligned paper heads
  cutout.py              Apple Vision / rembg cut-outs + face landmarks (cached)
  props.py               procedural props: sky field, cutting mat, platter, cloche, pot, bowl, sticky note…
  paper_type.py          ransom-note words, notebook scraps, script names, tags, outlined captions, stamps
  chatui.py              chat-app home screen for the split opener (bring your own logo)
  timing.py              script ↔ voiceover word alignment (or estimated pace)
  sfx.py                 sound roles: your library or built-in synthesis
  render.py              parallel renderer → ffmpeg
  recipes/cooking_show.py  the episode format (scenes)
templates/               episode + sound-map examples
docs/                    materials guide, spec reference, architecture
tests/                   smoke tests (python -m unittest)
```

## Contributing

Issues and PRs are welcome, especially new **recipes** (formats beyond the cooking show), new procedural props
and better cut-out fallbacks. Keep the repo asset-free (no stock photos, fonts or sound files), keep every motion
on the stop-motion grid, and run `python -m unittest` before opening a PR.

## License

MIT. The sound-map template references file names from a commercial library as an example only; no audio is
included. Bring your own licensed sounds or use the built-in synthesis.

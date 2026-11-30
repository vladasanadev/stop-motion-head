# stop-motion-head

**Cook the viral paper stop-motion head trend with Claude, from photos of yourself, a script and your voice to a
finished 1080×1920 reel, fully local.**

Your photos become scissor-cut paper heads that swap on a green cutting mat the way hand-made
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

<sub>*Apple M-series, 9 photos, after the first run (cut-outs are cached).</sub>

## Quickstart: in Claude Code

```bash
git clone https://github.com/vladasanadev/stop-motion-head ~/.claude/skills/stop-motion-head
~/.claude/skills/stop-motion-head/setup.sh
```

Then open Claude Code, attach photos of yourself (the more the better), and ask:

> /stop-motion-head make me the paper stop-motion head with these photos

or, for the full reel:

> /stop-motion-head turn my script and voiceover into a Cooking with Claude episode

Claude checks your materials, cleans up your voiceover (cuts retakes, crisp EQ, even loudness), writes the episode
spec from your script, renders a contact sheet so you can review it, then renders the MP4.

## Quickstart: CLI only

```bash
git clone https://github.com/vladasanadev/stop-motion-head stop-motion-head && cd stop-motion-head
./setup.sh                                   # Python venv + bundled ffmpeg + cut-out backend, then runs `doctor`
./stopmo-cli loop "~/Pictures/selfies/*.jpg" out/loop.mp4 --seconds 6
cp templates/episode.example.json ~/my-episode/episode.json   # edit names, script, asset paths
./stopmo-cli episode ~/my-episode/episode.json --stills       # review frames first
./stopmo-cli episode ~/my-episode/episode.json --voice ~/my-episode/vo.m4a
```

## What to prepare

Just three things. The full guide is in **[docs/materials.md](docs/materials.md)**.

| | |
|---|---|
| **Photos of yourself** | **As many as you have: the more, the better.** Any number from 2 up; every extra expression makes the stop motion livelier. One face per photo, eyes visible, any background. Real, unedited selfies are perfect. |
| **Your script** | What you'll say, one line per beat (about 70 words for a 25–30 s reel). Claude can help you write it. |
| **Your recorded voice** (ideal) | A phone voice memo is fine. Fluffed a line? Say it again: the last take is kept and the earlier ones are cut. Without a recording you get a timed preview. |

Optional: your own "big head" host collage, real prop photos (a cake, a pot), your app's logo, your licensed sound
library.

## How it works

```mermaid
flowchart LR
    S[your photos] --> C["cut-out<br/>Apple Vision / rembg"]
    C --> P["paper head<br/>superellipse scissor cut<br/>photocopy B&W, white edge"]
    P --> A["align<br/>same face size + centre"]
    V[voiceover] --> E["voice edit<br/>cut retakes · pauses · crisp EQ"] --> T["faster-whisper<br/>word timings"]
    J[episode.json] --> R
    T --> R["recipe<br/>scenes → timed paper pieces"]
    A --> R
    R --> G["stop-motion grid<br/>10 fps, boil jitter, stepped pops"]
    G --> F["ffmpeg<br/>1080×1920 H.264 + mix"]
    R --> X["sound bed<br/>pops · clicks · typing · magic"] --> F
```

**The voice decides whether a reel performs**, so it gets real treatment: retakes cut on the quiet gaps, pauses
inserted where a card needs reading time, a crisp voice chain (de-mud, presence, air, de-ess, compression),
loudness normalised to −15 LUFS, and every sound effect ducked under the voice while you talk.

Mix stop motion with smooth motion where it helps: an **animated collage card** (a road that draws itself,
clouds and you sliding in, words landing in a text box on your voice) opens the reel at 30 fps, while every paper
piece around it keeps the hand-animated 10 fps feel. Bring your own real props (a cake on your palm, a steel pot,
a cherry dropping on "wait"). The mix of realistic photos and made-up paper details is the look.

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
  heads.py               photos → aligned paper heads
  cutout.py              Apple Vision / rembg cut-outs + face landmarks (cached)
  props.py               procedural props: sky field, cutting mat, platter, cloche, pot, bowl, sticky note…
  paper_type.py          ransom-note words, notebook scraps, script names, tags, outlined captions, stamps
  chatui.py              chat-app home screen for the split opener (bring your own logo)
  timing.py              script ↔ voiceover word alignment (or estimated pace)
  sfx.py                 sound roles: your library or built-in synthesis; ducking under the voice
  voice.py               voiceover edit: cut retakes, insert pauses, crisp / warm chain, loudness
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

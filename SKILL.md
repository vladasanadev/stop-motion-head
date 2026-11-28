---
name: stop-motion-head
description: Make the viral paper cut-out "stop-motion head" trend and full "Cooking with <App>" paper-collage reels from a few selfies. Each selfie becomes a scissor-cut black-and-white paper head with a white edge; the heads swap on a green cutting mat at 10 fps with hand-placed jitter, moustaches and stars pop on, and ransom-note words, sticky notes, a silver platter and a cloche reveal land on the spoken words with matching sound effects (pops, clicks, typing, magic, paper). Renders a 1080x1920 MP4 locally. Use whenever someone shares selfies and asks for a stop-motion head, paper cut-out or cutout animation, a "swapping faces on a cutting mat" loop, a collage or scrapbook reel, a cooking-show tutorial reel, or to turn a script and voiceover into a paper stop-motion edit, even if they never say "stop motion". Also use for exporting paper-head PNGs to use in CapCut or Canva.
---

# stop-motion-head

The trend: a black-and-white printout of your face, cut out with scissors (white paper edge), laid on a green
cutting mat and swapped by hand every few frames, so it reads as **one head changing expression**. Props such as
glasses and a moustache get placed on and off. The cooking-show format wraps the trend in a 25–30 s tutorial: a
chat-app opener, then "Cooking with <App>", "Today's menu", four steps on a silver platter, and a comment CTA.

Everything is code: Pillow + NumPy + a bundled ffmpeg. There are no stock images or paid APIs, and nothing is
uploaded anywhere.

## 0. Setup (once)

```bash
cd ~/.claude/skills/stop-motion-head && ./setup.sh      # venv, ffmpeg, faster-whisper, Apple Vision helper
./stopmo-cli doctor                                     # must print a cut-out backend and ffmpeg
```

On macOS, cut-outs use Apple Vision (`bin/vision`, compiled from `bin/vision.swift`), which is hair-accurate and
offline. Elsewhere `setup.sh` installs `rembg`. Below, `stopmo` means `~/.claude/skills/stop-motion-head/stopmo-cli`.

## 1. Collect the materials ("mise en place")

Ask only for what's missing. `docs/materials.md` has the full guide to share with the user.

| Material | Needed for | Best results |
|---|---|---|
| **Selfies** (required) | the paper heads | 5–9 photos, one face each, face ≥ 400 px tall, eyes visible. **Vary the expression** (smile, grin, kiss, side-eye, look up). A pair with and without glasses gives the classic "glasses on/off" swap. Hands and straws below the chin are fine (they're trimmed off). |
| **Voiceover** (recommended) | timing | m4a/mp3/wav, quiet room, no music. Words are aligned automatically, so pauses and small rewordings are fine. |
| **Host head** (optional) | title / steps / CTA | the creator's own "big head" (e.g. a chef hat + moustache collage). Any background works: it gets cut out. Without it, the first selfie is used. |
| **Host body** (optional) | hook + intro | a full-body cut-out photo. Without it those scenes skip the body. |
| **App logo** (optional) | opener, bowl, "make it in" badge | PNG of the app being demoed. Nothing is bundled. |
| **Sound library** (optional) | sound | a folder of licensed effects + `--sfx-map` (template: `templates/sfx_map.example.json`). Without it every sound is synthesised. |

## 2. Pick the deliverable

- **Just the trend loop** (fastest; good for "make me the stop-motion head"):
  `stopmo loop "selfies/*.jpg" out/loop.mp4 --seconds 6 [--color] [--surface sky] [--props mustache,stars]`
- **Paper heads only** (to use in CapCut or Canva): `stopmo heads "selfies/*.jpg" out/heads`
- **Full episode reel**: write a spec (step 3), then `stopmo episode episode.json`.

## 3. Write the episode spec

Copy `templates/episode.example.json` next to the user's files (asset paths are relative to the spec). The spec
reference is `docs/spec.md`. Rules that matter:

- **One beat = one spoken line.** `say` must be the exact script line. Every element is cued to a word of `say`
  (e.g. `"stickers": ["This", "paper-cut", ...]` land on those words), so never hand-type seconds.
- Keep the reel **20–30 s**: about 70 words at a natural pace.
- Scenes: `split_hook` → `intro_title` → `menu` → `step` ×4 (`attach`, `prompt`, `nudge`, `serve`) → `cta`. Reorder
  or drop steps freely; each scene reads only its own beat.
- `opener.prompt` is what types itself in the chat box (e.g. the skill's slash command); `show.brand` names the
  show ("Cooking with <brand>").

If the user hasn't recorded yet, write the script with them first, render with estimated timing (step 4) so they
can see it, then give them the exact lines to read.

## 4. Render, look, fix

```bash
stopmo episode episode.json --stills                       # contact sheet: 3 frames per beat -> out/<name>_stills.jpg
stopmo episode episode.json --voice vo.m4a \
       --sfx-dir "~/Sounds" --sfx-map sfx_map.json         # final MP4 (+ .mix.wav) in out/
```

Without `--voice` (or `assets.voiceover`), timing is estimated at about 2.75 words/s and the MP4 has effects only;
it's a preview. Add the voice and re-run: everything re-times itself. The first run caches cut-outs and heads in
`.stopmo-cache/`, so later runs take seconds.

**Always check the stills before handing over**, and fix anything that fails:
1. Every key word is readable at phone size and sits clear of the Instagram/TikTok UI (top 220 px, bottom 440 px;
   the step captions are allowed down to about y 1500).
2. Heads swap in place: the same face size and position. If one selfie jumps, it's a bad face detection. Drop
   that photo or re-shoot it.
3. Nothing important hides behind the host head (the corner host in the steps sits on top).
4. The first frame already shows something (the hook must not open on an empty frame).

## 5. Sound (no silent moments)

Every element carries its own sound role, and the reel never repeats the same pop twice in a row (it rotates
`pop`, `pop2` and `pop3`):
- `whoosh` on every scene change, `paper` on each sticky note and sign
- `click` on each on-screen tap and send, `typing` under the typed prompt
- `magic` on reveals, `twinkle` on stars, `boing` on the moustache, `kiss` on the name and the sign-off,
  `ding` on the cloche lift, `flash` on the stamped CTA keyword

Effect peaks sit about 6 dB under the voice. A user library is matched by file-name substring
(`templates/sfx_map.example.json` shows the format). Any role it lacks falls back to synthesis.

## 6. Extending

- New scene: write `def my_scene(R, A, spec, beat, cues)` in `stopmo/recipes/cooking_show.py` that adds `El`s and
  sounds, then register it in `SCENES`. Read `docs/architecture.md` first.
- New prop: a function in `stopmo/props.py` returning an RGBA image (drawn procedurally; keep the repo asset-free).
- Motion vocabulary: `enter` = `pop | drop | grow | cut | slide:dx,dy`, `boil` = jitter amplitude, `move(t)` =
  scripted path. All of it is quantised to the 10 fps stop-motion grid, which is what makes it look hand-animated.
  Don't add smooth tweens.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `need at least 3 selfies` | check the `assets.selfies` glob (relative to the spec file) |
| a head is cut through the hair or too tight | `paper_head(top=…, side=…)` in `stopmo/heads.py` (defaults 1.22 / 1.18 face heights) |
| a face wasn't found | Vision needs a visible face; very dark or tiny faces fall back to a centred guess. Use another photo |
| words land early or late | the `say` text differs from what was spoken: fix `say`. Alignment tolerates small differences |
| no `bin/vision` | install Xcode command line tools (`xcode-select --install`) and re-run `./setup.sh` |

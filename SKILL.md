---
name: stop-motion-head
description: Make the viral paper cut-out "stop-motion head" trend and full "Cooking with <App>" paper-collage reels from photos of yourself (the more the better), a script and, ideally, your recorded voiceover. Every photo becomes a scissor-cut paper head with a white edge; the heads swap on a green cutting mat at 10 fps with hand-placed jitter, moustaches and stars pop on, and ransom-note words, sticky notes, a silver platter, a stopwatch and a cloche reveal land on the spoken words with matching sound effects. Cleans up the voiceover (cuts retakes, adds pauses, crisp EQ, loudness) and keeps effects under the voice. Renders a 1080x1920 MP4 locally. Use whenever someone shares photos of themselves and asks for a stop-motion head, paper cut-out or cutout animation, a "swapping faces on a cutting mat" loop, a collage or scrapbook reel, a cooking-show tutorial reel, or to turn a script and voiceover into a paper stop-motion edit, even if they never say "stop motion". Also use for exporting paper-head PNGs to use in CapCut or Canva.
---

# stop-motion-head

The trend: a printout of your face, cut out with scissors (white paper edge), laid on a green cutting mat and
swapped by hand every few frames, so it reads as **one head changing expression**. Props such as glasses and a
moustache get placed on and off. The cooking-show format wraps the trend in a 25–30 s tutorial: a chat-app opener,
then "Cooking with <App>", "Today's menu", four steps on a silver platter, and a comment CTA.

Everything is code: Pillow + NumPy + a bundled ffmpeg. There are no stock images or paid APIs, and nothing is
uploaded anywhere.

## 0. Setup (once)

```bash
cd ~/.claude/skills/stop-motion-head && ./setup.sh      # venv, ffmpeg, faster-whisper, Apple Vision helper
./stopmo-cli doctor                                     # must print a cut-out backend and ffmpeg
```

On macOS, cut-outs use Apple Vision (`bin/vision`, compiled from `bin/vision.swift`), which is hair-accurate and
offline. Elsewhere `setup.sh` installs `rembg`. Below, `stopmo` means `~/.claude/skills/stop-motion-head/stopmo-cli`.

## 1. Collect the materials

Only three things matter. Ask for what's missing; `docs/materials.md` is the guide to share with the user.

| Material | Needed for | What to ask for |
|---|---|---|
| **Photos of yourself** (required) | the paper heads, the "ingredients" | **As many as they have: the more the better.** Any number works from 2 up, and more expressions make livelier stop motion. One face per photo, eyes visible, any background. Real, unedited selfies are best: the point is that anyone can make it. |
| **Script** (required for episodes) | every cue | The lines they'll say, one line per beat. Help them write it (about 70 words for 25–30 s). |
| **Recorded voiceover** (ideal) | timing + sound | A phone memo is fine. Retakes are fine too: keep the last take and cut the rest with `voice_fx.cuts`. Without it, timing is estimated and the reel is a preview. |

Optional extras make it theirs: a host "big head" collage and full-body cut-out (title, steps, CTA; otherwise
the first photo is used), real prop photos (`assets.images`: a cake on the palm, a steel pot), the app logo, and
their own licensed sound library (`--sfx-dir` + `--sfx-map`; otherwise sounds are synthesised).

## 2. Pick the deliverable

- **Just the trend loop** (fastest; good for "make me the stop-motion head"):
  `stopmo loop "photos/*.jpg" out/loop.mp4 --seconds 6 [--bw] [--surface sky] [--props mustache,stars]`
- **Paper heads only** (to use in CapCut or Canva): `stopmo heads "photos/*.jpg" out/heads`
- **Full episode reel**: write a spec (step 3), then `stopmo episode episode.json`.

## 3. Write the episode spec

Copy `templates/episode.example.json` next to the user's files (asset paths are relative to the spec). The spec
reference is `docs/spec.md`. Rules that matter:

- **One beat = one spoken line.** `say` must be the line as spoken. Every element is cued to a word of `say`
  (stickers, cards, captions), so never hand-type seconds. A sticker can show different text from the word it
  lands on: `["animation", "stop-motion"]`.
- Keep the reel **20–30 s**: about 70 words at a natural pace.
- Scenes: `split_hook` → `intro_title` → `menu` → `step` ×4 (`attach`, `prompt`, `nudge`, `serve`) → `cta`. Reorder
  or drop steps freely; each scene reads only its own beat.
- `ingredients` = the user's real photos (prints on the plate, chat attachments, paper heads). Keep polished edits
  for the result (`result` on the serve step).
- `opener.prompt` is what types itself in the chat box (e.g. the skill's slash command); `show.brand` names the
  show ("Cooking with <brand>"). `stopwatch` adds a racing stopwatch with a tick-tock ("Claude is fast").

If the user hasn't recorded yet, write the script with them first, render with estimated timing (step 4) so they
can see it, then give them the exact lines to read.

## 4. The voice (it decides whether the reel performs)

Listen for problems before rendering, then set `assets.voice_fx`:
- **Retakes / fluffed lines:** transcribe (`faster-whisper`), find the repeated sentence, and cut the earlier take(s)
  at the quiet gaps (`"cuts": [[start, end]]`, in original-take seconds). Keep the **last** take.
- **A card needs longer on screen** (a name, a title): `"pauses": [[t, 1.0]]` at the quiet gap after the word.
- **Sound:** `"preset": "crisp"` (clear and present: de-mud, presence, air, de-ess, compression) or `"warm"`;
  `"deepen": 0.5–1.0` semitones if asked; `"loudness": -15` LUFS.
- **Effects never over the voice:** `"mix": {"sfx_gain_db": -10, "duck_db": -8}`. The effects are lowered, then
  ducked further while the person talks. Check that effects sit 25 dB or more under the voice while talking.

Word timings follow every cut and pause automatically.

## 5. Render, look, fix

```bash
stopmo episode episode.json --stills                       # contact sheet: 3 frames per beat -> out/<name>_stills.jpg
stopmo episode episode.json --sfx-dir "~/Sounds" --sfx-map sfx_map.json   # final MP4 (+ .mix.wav) in out/
```

The first run caches cut-outs, heads and the processed voice in `.stopmo-cache/`, so later runs take seconds.

**Always check the stills before handing over**, and fix anything that fails:
1. Every key word is readable at phone size and sits clear of the Instagram/TikTok UI (top 220 px, bottom 440 px;
   the step captions are allowed down to about y 1500). No sticker covers another sticker's text.
2. Heads swap in place: the same face size and position. If one photo jumps, it's a bad face detection. Drop it.
3. Nothing important hides behind the host head (the corner host in the steps sits on top).
4. The first frame already shows something (the hook must not open on an empty frame).
5. Every name and title stays up long enough to read (about 1 s or more after it lands).

## 6. Sound design

Every element carries its own sound role, and the reel never repeats the same pop twice in a row (it rotates
`pop`, `pop2` and `pop3`):
- `whoosh` on every scene change, `paper` on each sticky note and sign
- `click` on each on-screen tap and send, `typing` under the typed prompt, `tick`/`tock` under the stopwatch
- `magic` on reveals, `twinkle` on stars, `boing` on the moustache, `kiss` on the name and the sign-off,
  `ding` on the cloche lift and when the stopwatch stops, `flash` on the stamped CTA keyword

A user library is matched by file-name substring (`templates/sfx_map.example.json` shows the format). Any role it
lacks falls back to synthesis.

## 7. Extending

- New scene: write `def my_scene(R, A, spec, beat, cues)` in `stopmo/recipes/cooking_show.py` that adds `El`s and
  sounds, then register it in `SCENES`. Read `docs/architecture.md` first.
- New prop: a function in `stopmo/props.py` returning an RGBA image (drawn procedurally; keep the repo asset-free).
- Motion vocabulary: `enter` = `pop | drop | grow | flip | cut | slide:dx,dy`, `boil` = jitter amplitude, `move(t)`
  = scripted path, all on the 10 fps stop-motion grid. `smooth=True` pieces (the opener card, the cloche lift-off,
  steam) move at 30 fps with easing. Use them for "camera" moments, and keep paper pieces stepped.
- Animated collages (`card` in the hook, `served` after the reveal): split a flat collage into layers (person,
  stickers, rebuilt background) and list each layer with an entrance. `docs/spec.md` has the format.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `need at least 2 photos` | check the `assets.selfies` glob (relative to the spec file) |
| a head is cut through the hair or too tight | `paper_head(top=…, side=…)` in `stopmo/heads.py` (defaults 1.22 / 1.18 face heights) |
| a face wasn't found | Vision needs a visible face; very dark or tiny faces fall back to a centred guess. Use another photo |
| words land early or late | the `say` text differs from what was spoken: fix `say`. Alignment tolerates small differences |
| a cut leaves a click or swallows a word | move the cut edges into the quiet gap (look for about -60 dB) and re-render |
| no `bin/vision` | install Xcode command line tools (`xcode-select --install`) and re-run `./setup.sh` |

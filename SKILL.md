---
name: stop-motion-head
description: Create tactile paper-cut characters, live browser worlds, simple side-scrolling game prototypes, wordless landscape films, swapping-head loops, and voice-timed scrapbook reels. Use when someone requests a paper cutout, stop-motion collage, animated photo character, or a reusable paper animation style. Includes a zero-dependency Canvas 2D browser starter plus local Python tools for extracting paper-head PNGs and rendering portrait MP4s. Keep the user's identity and visual references; choose the output format before choosing a recipe.
---

# Paper characters, little worlds

Make photographic characters feel like real paper: cream cut edges, small contact shadows,
matte materials, tactile grain, layered scenery and deliberately stepped character motion.
Use smooth camera movement around the paper. Preserve the user's face, hair, clothes and
requested mood; whimsical can mean a quiet moon garden or a rain-soaked futuristic city.

Resolve every path below relative to **this SKILL.md's directory**. Do not assume a specific
agent, operating system, install location, model, paid service or API key.

## Choose the right route

| User wants | Start here | Inputs |
|---|---|---|
| Live world, interactive scene or game prototype | `docs/browser-world.md`, copy `web/` | Transparent character PNG; bundled demo works immediately |
| Wordless 16:9 film | Same live renderer + `docs/capture.md` | Duration, reference, optional licensed/original music |
| Photo heads for CapCut / Canva | `./stopmo-cli heads "photos/*.jpg" out/heads` | One or more photos |
| Swapping-head reel | `./stopmo-cli loop "photos/*.jpg" out/loop.mp4` | At least two photos |
| Voice-timed portrait tutorial | `docs/portrait-reels.md`, then `docs/spec.md` | Photos, script, ideally voiceover |

A browser world does **not** need a script, voiceover, two selfies or the cooking-show format.
A portrait episode does not become landscape merely by stretching its render. Use the browser
route for the supplied 1920×1080 landscape demo, or compose a new layout explicitly.

## Fastest working browser example

No npm install, bundler, Python packages or API calls are needed for browser playback.
Python here is only the standard-library file copier / web server; any static server works.

```bash
python3 <skill-root>/scripts/create_world.py ./my-paper-world
python3 -m http.server 4173 --directory ./my-paper-world
```

Open `http://localhost:4173`. The page is live Canvas 2D, not an embedded movie. Its five-second
acts are a flower arcade, neon city and moon garden. The music button enables the original
15-second score; browsers require a user gesture. Plus chooses a local transparent PNG.
Play mode supports arrows to travel and space / tap to jump into stars. Download exports the
canvas and music without the page controls. See the capture guide for exact frame export.

When modifying the example, read `web/timeline.js`, `web/scene.js`, and `web/app.js`. Copy the
starter into the user's project; do not overwrite the installed skill or a nonempty project.
The demo character is Vlada and her pig: replace it for the user's own identity. Uploaded
images stay in the browser and are not persisted or sent to a server.

## Visual rules

Read `docs/style.md` before drawing or generating new assets.

For a supplied illustration animated as a landscape paper scene, see `docs/gift-house.md`
and `web/gift-house/`. Preserve the reference palette; separate a clean background from
transparent characters, then animate meaningful scene details. Label image-backed scenes
accurately and do not claim automatic character rigging.

For a quiet dreamcore film, see `docs/dreamcore.md` and `web/dreamcore/`: a generated
city plate plus transparent floral lanterns, articulated tassels and layered mist.
Use the supplied references to set palette and mood; paper need not look like a toy.

For a modern 3D browser-game scene, see `docs/botanical-passage.md` and `web/atelier/`.
This route uses vendored Three.js, paper geometry and a three-pose photographic atlas.
It includes keyboard/touch movement, a grounded jump, object reactions and an overview.
Keep knees low for a gentle gait; use a true idle pose when movement stops.
Prefer readable silhouettes, restrained colors and negative space to dense ornament.
If the brief asks to start with one landscape, finish that composition and motion study
before expanding to multiple settings. Label image-backed scenery and real 3D honestly.

- Start with a visible visual hook. No loading-title intro. If the user asks for no words,
  keep all typography, explanatory cards and captions out of the film canvas.
- Use a restrained palette per world, a clear silhouette and at least three depth layers.
- Use photographic cutouts with a narrow cream border; avoid a rectangular photo background.
- Give paper pieces 10–12 fps pose changes; keep camera and parallax smooth at 30/60 fps.
- Move or reveal something meaningful; do not substitute a static background for a world.
- Keep the lead character readable during foreground occlusion and scene transitions.
- Match scenery and output to the brief. No forced pink palette or gender stereotypes.
- Music must be original, supplied with appropriate rights, or licensed. Do not claim a
  recognisable soundtrack or a generated asset is procedural code.

## Preparing character assets

A ready transparent PNG can be used immediately. For a face-only cutout, run the head tools
below. The bundled two-character atlas uses explicit source rectangles in `scene.js` and
articulated trouser layers; an arbitrary uploaded PNG uses a single-piece bob / tilt. Do not
claim automatic rigging or photo-to-full-body generation. For a new rig, prepare separate
  head, body and limb pieces with generous overlaps at pivots, then define their source bounds.
For deliberately stepped running, a two-pose sprite sheet can be cleaner than cutting limbs
from one photograph. Keep head size and alignment stable, alternate opposing arm positions,
and keep a cropped lower body behind an actual foreground mask.
If image generation is available, use the user's reference and preserve identity, remove
lettering, keep pieces separate, request transparency and inspect the result before coding.

## Local portrait tools

```bash
cd <skill-root>
./setup.sh --lite       # Pillow, NumPy, bundled FFmpeg and a cutout backend
./stopmo-cli doctor
./stopmo-cli heads "~/Pictures/selfies/*.jpg" out/heads
./stopmo-cli loop "~/Pictures/selfies/*.jpg" out/loop.mp4 --seconds 6
```

Full `./setup.sh` also installs transcription for voice-timed episodes. macOS uses Apple Vision
when it compiles successfully; otherwise setup installs rembg. The portrait loop/episode
commands output 1080×1920. Original voice processing, word alignment and sound libraries
remain in `docs/portrait-reels.md`; spec details are in `docs/spec.md`.

## Verify and deliver

1. Open the real browser page. Inspect a frame from each world, transitions, character seams,
   foreground occlusion and actual play/upload/music controls. Check browser errors.
2. Check the exported film's dimensions, frame count, duration and audio. Watch samples from
   all acts. Do not call a generated recording a live website.
3. Run relevant checks: `node --test tests/*.test.mjs` for timeline and movement logic;
   `python -m unittest discover -s tests -v` for Python tools (Pillow, NumPy, imageio-ffmpeg).
4. Give the user the actual page / video / source requested. Describe supported capabilities
   accurately. Do not guarantee views, engagement or virality.

For extending the Python renderer, read `docs/architecture.md`. For browser extensions,
keep rendering deterministic from time, separate UI from the filmed canvas, and preserve
reduced-motion support. Publishing, repository writes and external uploads follow the
user's authorization; ordinary local rendering and fixes do not require an extra checkpoint.

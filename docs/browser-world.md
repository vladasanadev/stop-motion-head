# Live paper worlds

Copy `web/` with `python3 scripts/create_world.py /path/to/new-project`, then serve the
copy with any static web server. No packages or build step are required. Do not open the
HTML as `file://`: ES modules and audio loading need an HTTP origin.

## Files and extension points

| File | Responsibility |
|---|---|
| `timeline.js` | Three five-second acts, seeded randomness, easing |
| `scene.js` | Canvas scene graph, procedural props, grain, puppet, depth layers |
| `app.js` | Playback, local image replacement, keyboard/touch play, audio, capture |
| `style.css` | Responsive 16:9 stage and accessible icon controls |
| `assets/vlada-pig.png` | Two-character transparent atlas |
| `assets/paper-worlds.mp3` | Original 15-second soundtrack |

The virtual stage is 1600×900; the drawing buffer is 1920×1080. All composition uses stage
coordinates, so CSS can scale the page without changing the film. `PaperWorld.render(time)`
is deterministic. `?t=2`, `?t=7` and `?t=12` preview each act. Remove `t` for motion.

Add a scene by drawing background → distant silhouettes → middle scenery → floor → actors
→ foreground. Keep dynamic UI outside the canvas. Use `random(seed)` rather than
`Math.random()` inside frame rendering; frames must match between playback and export.

## Your character

The plus control takes a transparent PNG/WebP. It is decoded on-device, displayed at a
420-unit height, and never uploaded. It uses a single-piece bob and tilt. For a permanent
replacement, put the image in `assets/` and call `world.setCharacter(image)` after decoding
it in `app.js`. Keep a narrow cream border and a tightly cropped transparent canvas.

The demo's woman and pig use explicit atlas source bounds in `character()`. Her trousers
pivot separately under the torso. To rig another character, make separate overlapping
pieces and edit those bounds. This is a deliberate art pass, not automatic body detection.

## Play mode

The loop icon replays the film. The music icon toggles audio. The play icon switches on
star collection; use left/right arrows to change travel, and space or tap to jump.
Jump into a star to trigger its burst. The plus icon replaces the main character and
download captures a film. This is a small interaction prototype: extend with collision,
levels and score UI if the user requests a complete game. Keep game UI out of film mode.

The page respects reduced motion on initial load. Replay or play explicitly starts motion.
Audio begins only after a gesture. Lost focus clears held keys; hidden tabs pause playback.

## Deploy

Upload the copied directory to any static host. It needs no environment variables, server
functions or database. Keep assets on the same origin for canvas export. Do not publish
personal source photos, local export logs, Python virtual environments or authentication files.

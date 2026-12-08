# stop-motion-head

**Your photo, made of paper. A whole little world around it.**

Build paper-cut characters, live browser scenes, simple game prototypes and stop-motion videos.
An installable agent skill with working code, an original score and a remixable example.

Install with Node.js 22.20 or newer (required by the skills installer):

```bash
npx skills add vladasanadev/stop-motion-head
```

[Play the live demo](https://paper-me-three-worlds.vercel.app) · [Browser guide](docs/browser-world.md) · [Export a film](docs/capture.md)

**Moss & Neon — interactive 3D paper world:** [Play the expanded course](https://paper-me-three-worlds.vercel.app/atelier/)
A mushroom forest, neon greenhouse, friendly paper monster and a photo character with a
gentle stride. Arrows/WASD move, Space jumps, E interacts, V shows the whole world.
Keyboard, touch, clickable objects and a 15-second film export. [How it works](docs/botanical-passage.md).

![Paper Me, Three Worlds — flower arcade, neon city and moon garden](docs/demo.gif)

## Dreamcore — Paper After Midnight

Floating flower lanterns above a mint-and-rose city, an impossible distant tower,
swaying paper ribbons and slow drifting mist. A wordless 15-second landscape film
with original ambient music. [Remix and capture](docs/dreamcore.md).

## The Paper Gift House

A landscape illustration becomes a live paper scene: cat, gingerbread and robot puppets,
floating balloons, a confetti chimney and a gift that opens. Image-backed Canvas 2D,
an original score and a 15-second 1080p capture. [Remix guide](docs/gift-house.md).
Open `/gift-house/` on the local static server.

## Unclaimed — paper airport

[Play the paper airport](https://unclaimed-paper-airport.vercel.app/baggage/): a tiny side-facing paper character on an endless baggage conveyor. Tap to start, tap to jump, click a suitcase for a tiny note. Security checks, a noisy little traveller and an overpacked trolley interrupt the course. Opening a bag pauses the world to read its note; tiny secret bags can be shared by link. Full-window play with pause, restart and sound. [Remix guide](docs/baggage-claim.md).

## Paper Me, Three Worlds

One photographic paper character and her pig companion travel through a flower arcade,
a rain-soaked neon city and a moon garden. **15 seconds · 1920×1080 · no words.**
The website renders it live using Canvas 2D. It is not a video background.

- Smooth parallax, tactile shadows, paper grain and 12 fps puppet poses.
- Three palettes and environments; one continuous character.
- Original cinematic electronic music, activated with the music button.
- Play mode: arrows to travel, space or tap to jump and collect stars.
- Plus: try a transparent PNG from your device. It stays local to your browser.
- Download: record the live canvas with music. Exact 450-frame MP4 export is also included.

**Zero runtime dependencies for the browser.** No build, framework, CDN, backend or API key.
The optional Python cutout/video tools use Pillow, NumPy and FFmpeg.

## Use the skill

Install with the command above in your agent's project. The skills installer offers supported
agents; this repository's instructions use relative paths rather than a Claude-only directory.
Then ask, for example:

> Use stop-motion-head to make a 15-second, wordless paper world from my character PNG.
> Make it 16:9 with a flower market, a neon city and a moon garden. Give me a live page and MP4.

> Turn this transparent character into a tiny side-scrolling paper game. Use two environments,
> jump-to-collect stars and the same tactile paper style.

> Make a six-second swapping-head loop from these selfies for an Instagram reel.

The installer installs **instructions and source files**. It does not automatically install
Python dependencies, create a new website, run a renderer or generate your character image.

## Run the browser starter

```bash
git clone https://github.com/vladasanadev/stop-motion-head.git
cd stop-motion-head
python3 scripts/create_world.py ../my-paper-world
python3 -m http.server 4173 --directory ../my-paper-world
```

Open `http://localhost:4173`. Any static server works. To remix: edit the palette and scenery in
`scene.js`, the timing in `timeline.js`, and the controls in `app.js`. `?t=7` previews a fixed
frame; remove the query to resume normal playback. See [the browser guide](docs/browser-world.md).

## Make a film

The browser download button records 15 seconds at 1080p with the original score. Depending on
browser support, the downloaded file is MP4 or WebM. For deterministic H.264 MP4 at exactly
450 frames / 30 fps, install FFmpeg (or `pip install imageio-ffmpeg`) and run:

```bash
python3 scripts/serve_world.py --out paper-me-three-worlds.mp4
```

Open `http://localhost:4173/?export` and press download. That renders the **same live scene**
frame by frame; controls never enter the film. [Capture and audio guide](docs/capture.md).

## Photo heads and portrait reels

The original local tools remain available:

```bash
./setup.sh --lite
./stopmo-cli doctor
./stopmo-cli heads "~/Pictures/selfies/*.jpg" out/heads
./stopmo-cli loop "~/Pictures/selfies/*.jpg" out/loop.mp4 --seconds 6
```

| Make | Inputs | Output |
|---|---|---|
| Paper-head assets | One or more photos | Aligned transparent PNGs for CapCut, Canva or a browser scene |
| Swapping-head loop | At least two selfies | 1080×1920 MP4 with paper movement and sound |
| Voice-timed collage episode | Photos, script, optional recorded voice | Portrait MP4 with word cues, voice cleanup and sound mixing |
| Live paper world | Transparent PNG or included demo | Static website, optional 16:9 video export |

For episodes, run full `./setup.sh` to include transcription, copy
`templates/episode.example.json`, then `./stopmo-cli episode episode.json --stills` to inspect
frames before rendering the MP4. [Portrait workflow](docs/portrait-reels.md) · [Spec](docs/spec.md).

## What the style is made of

Cream scissor-cut edges, small contact shadows, restrained color, printed-paper grain,
layered scenery and photographic faces. Paper actors hold poses at 10–12 fps; camera and
parallax move smoothly. It works for playful character films, editorial collages, browser
experiments, reels, greetings and lightweight game prototypes. [Style guide](docs/style.md).

The demo is a small starter, not a full game engine or automatic character-rigging service.
A new transparent PNG bobs as one piece; the included character has manually defined limb
crops. The head-extraction tools make heads, not full bodies. Voice episodes remain portrait.

## Development

```bash
pip install pillow numpy imageio-ffmpeg
python -m unittest discover -s tests -v
node --test tests/world.test.mjs
```

`web/` is self-contained. `scripts/` contains the copier, local video exporter and original
score composer. `stopmo/` holds the photo cutout, timing, sound and portrait rendering tools.
Read [architecture](docs/architecture.md) before extending the Python renderer.

## Credits and license

Code is MIT. The original demo music is composed by `scripts/generate_score.py` and included
for remixing. The character illustration was generated from Vlada's supplied reference;
replace her likeness when making a project about yourself. No movie soundtrack, stock music,
third-party game art or trademarked character sprites are included. See [asset notes](web/assets/README.md).

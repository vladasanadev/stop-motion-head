# Unclaimed — playable paper airport

[Play the live game](https://unclaimed-paper-airport.vercel.app/baggage/).

A full-window Three.js paper airport with a tiny side-facing character. The front camera follows an endless baggage conveyor. Tap the scene to run, then tap again to jump. Space or Up also jumps. The pause, sound and restart icons stay in the top corner; there is no corner title.

## Read a bag

Tap a suitcase to open it. The character, conveyor and obstacle clock stop immediately. The lid unfolds on a separate clock, and the camera gently centers the bag without changing the front-facing angle. Larger, high-contrast italic lettering stays on the actual lid. Close the bag by tapping it again or using the bottom button. The game resumes only after the lid finishes closing, if it was running before you opened it. If you opened a bag while paused, it stays paused.

The regular notes are people pleasing, the situationship and 47 open tabs. Little cases along the front of the belt hide three secret notes: not yours to carry, you get to start over, and your next chapter. These expand to regular suitcase size when opened. Pass it on uses native sharing where supported and copies a link otherwise. The recipient opens the corresponding secret bag, paused. No account, storage or backend is required. The only accepted shared values are `?note=0`, `?note=1` and `?note=2`.

## Airport encounters

Every terminal section has one of three repeating encounters:

- A paper security guard with a striped arm: wait for it to open or jump past.
- An impatient child with a balloon and animated paper sound marks.
- A brass trolley stacked with mismatched cases.

They block the runner at floor level. Grounded jumps clear the low obstacles; there are no injuries, lost lives or punishments. Airport sections, cases and encounters recycle around the player, so the course has no end boundary.

## Sound and assets

The first gesture activates the original background score. Newly synthesized rising jump notes, paper rustles, soft landing taps, security chimes and quiet child squeaks provide feedback. The sound icon mutes both the score and effects. Reading ducks the music; focus loss pauses the game and audio.

The four-cell transparent sprite sheet in `assets/vlada-profile-run-v2.png` contains idle, alternating contact/passing running drawings and a tucked-knee jump. The plane preserves the image cell aspect ratio; no limb stretching or procedural leg rotation is applied. See the asset README for generation details. Airport encounters are paper geometry made in code.

## Implementation and verification

`physics.js` contains fixed-step movement and grounded jumps. `encounters.js` builds and schedules the three obstacles. `bag-state.js` keeps the lid clock independent of travel and validates shared-note links. `batch.js` merges static paper pieces by material. `play-world.js` creates the repeated scene. `sound.js` synthesizes original effects. `main.js` handles input, reading, sharing, pause and focus loss. Everyone starts paused, including visitors who prefer reduced motion.

Serve `web/` with any static HTTP server and open `/baggage/`. The earlier film composition remains at `/baggage/film.html`. No build, package installation, server API or database is needed for playback.

Run `node --test tests/*.test.mjs`. Interaction tests verify frozen travel during opening/closing, security timing, jumping over the trolley, encounter cycling and shared-note validation. Check real pointer interactions, readable mobile notes, sound, pause and reset in a browser.

## Horizontal demo

Serve with `python scripts/serve_world.py --port 4192 --out airport-horizontal.mp4`, open `/baggage/demo.html`, and press Record horizontal MP4. It captures 450 frames of the real game renderer at 1920 × 1080 with the original score: alternate strides, grounded jumps, a regular bag and a secret bag, each held open before closing. The download link contains sound-effect timings for a finishing mix.

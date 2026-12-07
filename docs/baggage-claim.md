# Unclaimed Jump — playable paper airport

[Play the live game](https://unclaimed-paper-airport.vercel.app/baggage/).

`web/baggage/` is a full-window Three.js game. A repeating terminal and continuous front conveyor form an endless side-scrolling route. The front camera follows a tiny illustrated paper character, always facing right along her route.

- Tap anywhere on the scene to start running automatically.
- Tap again to jump onto and over small suitcases. Space or Up also jumps.
- Click a suitcase to open or close its tiny handwritten note in place.
- The top-corner pause button stops/resumes play; Escape also pauses.
- Restart returns to the beginning, paused. Focus loss pauses safely.
- Music is opt-in; opening a case makes a synthesized paper rustle.

The three examples are people pleasing, the situationship and 47 open tabs. Notes remain deliberately tiny handwriting on the physical lid, without a modal or zoom. Open states are local to the session and bounded in memory. The belt and airport recycle three rendered sections; travel has no end boundary.

The generated four-cell transparent sprite sheet is `assets/vlada-profile-sheet.png`: idle, two running drawings and a tucked-knee jump. It replaces the front-facing photographic avatar with an illustrated side profile. The plane preserves the image cell aspect ratio; no limb stretching or procedural leg rotation is applied. See the asset README for generation details.

`physics.js` contains fixed-step movement, obstacle support and grounded jumps. `batch.js` merges static paper pieces by material. `play-world.js` creates the repeated scene and four-pose character. `main.js` handles tap-to-run/jump, pause, audio and focus loss. Everyone starts paused, including visitors who prefer reduced motion.

Serve `web/` with any static HTTP server and open `/baggage/`. The earlier film composition remains at `/baggage/film.html`. Browser playback needs no build, npm installation, server API, upload, account or database.

Run `node --test tests/*.test.mjs`. Verify tap-to-start/jump, small-lid clicks, pause and reset in the browser.

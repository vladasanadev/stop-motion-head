# Unclaimed — playable paper airport

`web/baggage/` is a live Three.js game, not a movie. A repeating terminal and continuous front conveyor form an endless side-scrolling route. The same eye-level front camera follows a small photographic paper character.

- Left/right arrows or A/D: walk.
- Space / Jump: jump onto and over small suitcases.
- E / Open bag: toggle the nearest suitcase within reach.
- Click a suitcase: open or close it in place.
- Escape / pause: pause or resume. Restart returns to the beginning.
- Touch controls support held movement and a separate jump button.
- Music is opt-in; opening a case makes a short synthesized paper rustle.

The three examples are people pleasing, the situationship and 47 open tabs. Notes are deliberately tiny handwriting on the physical lid. No camera zoom, enlargement or popup is used. Open states are local to the session and bounded in memory. The belt and airport recycle three rendered sections; travel has no end boundary. The three-pose character uses the existing `atelier/assets/runner-gentle.png` sheet.

`physics.js` contains fixed-step movement, obstacle support and jump rules. `batch.js` merges static paper pieces by material to reduce drawing overhead while preserving animated lids. `play-world.js` creates the repeated scene. `main.js` handles keyboard, pointer, pause, audio and focus loss. Reduced-motion preference starts the game paused; an explicit movement input begins play.

Serve `web/` with any static HTTP server and open `/baggage/`. The earlier film composition remains at `/baggage/film.html` for reference. Browser playback needs no build, npm installation, server API, upload, account or database.

Run `node --test tests/*.test.mjs`. Verify actual keyboard/touch movement, jumping, small-lid clicks, pause and reset in the browser.

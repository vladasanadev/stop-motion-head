# Moss & Neon: interactive 3D paper course

The `/atelier/` route is a live Three.js world. A 54-unit platform is more than twice the
length of the earlier garden. Its mushroom grove, neon greenhouse and friendly moss monster
share a palette of warm reds, forest/jade/sage greens, mint, cream, blush and lavender.

## Play

- Arrow keys or WASD: move across the path in two directions, including its depth.
- Space: a modest jump; no mid-air restart. The character lands on the path.
- E or the hand button: interact with a nearby object. Objects also respond to clicking.
- V or the overview button: toggle the whole world and the camera that follows the player.
- Gamepad button: take control or return to the automatic demo.
- Touch screens and narrow windows show a directional pad and jump button.

Mushrooms stretch when clicked; the mushroom-hat monster waves and looks toward the player.
A folded courier drone descends, terminals wobble, the portal pulses and the teacup snail
reveals its flower. These are playful reactions, not a combat or quest system. There are
no collectible stars. The walkable corridor stays open and the sprite remains fully visible.

## Character motion

`assets/runner-gentle.png` has three generated photographic paper poses: idle and two short
steps. The step sequence passes through idle, so the knees stay low and leg motion stays
small. Frames advance with travel distance, and stopping immediately restores idle.
The atlas preserves the supplied person's wardrobe and recognizable face. It is a 2D
cutout in a real 3D environment, not a rigged 3D human model.

## Reuse

- `course.js`: palette, procedural architecture, vegetation, monster and interactive props.
- `world.js`: scene lighting, character atlas, object reactions and camera.
- `movement.js`: bounded movement, grounded jump, deterministic demo and stride selection.
- `main.js`: keyboard/touch input, pause, music, visibility and video capture.

Serve the `web/` folder and open `/atelier/`. Three.js is vendored with its MIT license;
no build or npm installation is required for playback. WebGL2 is required. The original
Canvas 2D three-world starter at `/` remains a separate example.

Use `?landscape` to hide the character or `?t=6` for a fixed demo frame. The local capture
server supports exact 1920×1080, 30 fps, 15-second export at `/atelier/?export`. Public
hosting uses MediaRecorder. Capture resets to the deterministic demo and excludes UI.
The original score is reused; live audio requires a user gesture. Reduced motion starts paused.

Run `node --test tests/*.test.mjs` for movement/stride/boundary/jump and original timeline
checks. Check actual keyboard, pointer, touch-size layout, idle pose and camera in a browser.

The miniature material approach draws on [xikhar's papercraft skill](https://github.com/xikhar/papercraft).
The scene code is original and does not ship reference-gallery images.

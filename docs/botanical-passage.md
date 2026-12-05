# First landscape: the paper garden

The `/atelier/` route is now a small, live **Three.js diorama**. Its geometry is built in
`web/atelier/world.js`: a cream paper platform, two coral/lilac arches, folded trees,
two oversized flowers, five collectible stars and a fixed orthographic camera.

## Art direction

Keep modern browser-game readability: large silhouettes, a limited palette, empty space
between objects and a clear path. Detail should support the silhouette. Do not fill every
surface with ornament, flowers, texture or photographic scenery. A richer scene does not
necessarily mean a more detailed one. Compare the full composition at thumbnail size.

Paper comes from thin extrusions, folded perpendicular planes, matte colors and soft shadows.
The scenery is real geometry. Only the photographic runner uses a generated texture atlas;
its two opposing-arm poses swap seven times per second. It stays small, with the cropped
lower body concealed by the path's continuous paper lip. There is no pig or screen transition.

Trees sway, paper butterflies flap, and stars bob and turn. Clicking a star scatters paper
confetti and hides it for three seconds. Pause, character visibility, music, replay and film
export remain available outside the wordless canvas. Reduced motion starts paused.

## Run and reuse

Serve the `web/` folder, then open `/atelier/`. No build step or npm install is required.
Three.js is vendored under `web/atelier/vendor/` with its MIT license. This route requires
WebGL2. The original Canvas 2D three-world starter at `/` remains a separate example.

Use `/atelier/?landscape` to hide the character and `?t=5` for a deterministic still.
`python scripts/serve_world.py --port 4181 --out /absolute/path/paper-garden.mp4` enables
exact 1920×1080, 30 fps, 15-second capture at `/atelier/?export`. Public hosting uses
MediaRecorder. The original score is reused with the browser's user-gesture audio control.

The miniature material ideas draw on [xikhar's papercraft skill](https://github.com/xikhar/papercraft),
while the scene and code here are original. No reference-gallery images are shipped.

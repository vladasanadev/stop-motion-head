# First landscape: the paper garden

The `/atelier/` route is now a small, live **Three.js diorama**. Its geometry is built in
`web/atelier/world.js`: a cream paper platform, two coral/lilac arches, folded trees,
two oversized flowers, miniature daisies and mushrooms, a teacup snail and a fixed
orthographic camera. The sun sits low above the flowers. There are no collectible stars.

## Art direction

Keep modern browser-game readability: large silhouettes, a limited palette, empty space
between objects and a clear path. Detail should support the silhouette. Do not fill every
surface with ornament, flowers, texture or photographic scenery. A richer scene does not
necessarily mean a more detailed one. Compare the full composition at thumbnail size.

Paper comes from thin extrusions, folded perpendicular planes, matte colors and soft shadows.
The scenery is real geometry. Only the photographic runner uses a generated texture atlas;
its two opposed full-body poses swap seven times per second. Both feet are included in
`assets/runner-full.png`; sprite anchors align its contact sole to the path. The high wall
has been replaced by a low curb, so the whole character stays visible. It takes a small
hop over the teacup snail. There is no pig or screen transition.

Trees sway and paper butterflies flap. A tiny snail carries a teacup instead of a shell;
clicking it reveals a little flower for three seconds. The reveal also occurs during the
15-second film. A miniature watering can and post box reward a closer look.
Pause, character visibility, music, replay and film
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

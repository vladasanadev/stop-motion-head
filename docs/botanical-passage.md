# First landscape study: the botanical passage

This is the revised visual direction at `/atelier/`. It focuses on one place rather than
the old three-world montage: an intricate conservatory and flower atelier, a much smaller
paper character, two discrete running poses, and no pig, feet or screen-wide transitions.

It is an **image-backed, layered animation prototype**, not a fully modelled 3D scene.
The architectural plate, independent foreground and photographic character sheet were made
with built-in image generation. Canvas animates the two-pose character, foreground breeze,
paper butterflies, falling petals and warm practical lights. The camera is locked.

The material, density, scale and light direction were informed by
[xikhar's papercraft skill](https://github.com/xikhar/papercraft): detailed matte card,
different silhouettes, a readable route, miniature scale and colored contact shadows.
Its gallery images were used only as craft references; they are not shipped in this demo.
This study combines that direction with Vlada's photographic cut-paper identity.

The source assets are in `web/atelier/assets/`. The character sheet has two distinct arm
positions; `world.js` swaps them seven times per second. Whole-body cropping is replaced by
a mid-thigh cutout concealed by planting. The portrait is roughly 14% of the full frame's
height before foreground occlusion, much smaller than in the original demo.

Open `/atelier/?landscape` to review the environment without a character. Use `?t=4` for a
fixed frame. The controls can pause, hide the character, play music, replay and record.
The existing local export server also supports `/atelier/?export` for exact 1080p capture.

This is a visual direction checkpoint. The original procedural demo and its installation
workflow remain intact while the first landscape is reviewed.

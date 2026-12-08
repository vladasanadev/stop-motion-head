# Tiny side-facing paper character

File: `vlada-profile-sheet.png` (2172 × 724, RGBA).
Generated using the built-in image generation tool, with the existing `web/atelier/assets/runner-gentle.png` as the identity reference. This is an AI-generated raster illustration, not procedural geometry.

Prompt specification: Create a transparent four-cell horizontal sprite sheet of the reference woman in an editorial layered paper-cut style. Preserve red hair, glasses, red sweater vest over a white shirt, charcoal wide-leg jeans and cream sneakers. Every pose is a true side profile facing right, looking along the direction of travel rather than toward the viewer. Equal cells with transparent gutters, matching scale and baseline. Poses: standing idle; running contact A; running contact B; airborne jump with tucked knees. Matte paper textures, cream cut edges, restrained shadows, readable at tiny game scale. No lettering, backgrounds, pig, photographic rendering or front-facing gaze.

The game slices four equal horizontal cells and retains the supplied transparency.

## Alternating run cycle

`vlada-profile-run-v2.png` (2172 × 724, RGBA) is the active game atlas. Generated with the built-in image editing tool using the original sheet as reference. The contact pose has a forward extended leg; the passing pose has the opposite bent knee forward and the supporting leg below the hip. Explicit source bounds keep the extended shoe inside its frame; hip and foot anchors prevent lateral sliding and ground wobble. The two running drawings alternate about nine times per second at full speed. Idle and jump remain separate.

Prompt: Preserve the same right-facing paper woman, face, clothes, scale and four-pose arrangement. Keep idle and tucked jump. Change the middle two poses into a wide scissor-stride contact and a visibly narrower opposite-leg passing/recovery pose, with one bent knee forward, the supporting leg under the hip and the heel lifted behind. Alternate arms. Keep consistent hips/head and grounded foot baseline. Actual transparent background, generous gutters, no text or backdrop.

# The Paper Gift House

A 15-second, 1920×1080 paper-cut animation built from a supplied illustration.
Run the repository's static server and open `/gift-house/`.

This is image-backed Canvas 2D animation, not a modeled 3D environment or a video
background. The landscape clean plate and transparent three-character sheet were
created with the built-in image-generation tool, using the user's image as a visual
reference. The live renderer adds stepped paper puppets, a hinged door, fountain
droplets, balloons, confetti, light glints, snow and an opening present.

Click the scene to scatter paper confetti. The two corner buttons pause the world
and enable its original synthesized music-box score. No runtime dependencies.

## Remix it

- Keep `assets/world.png` at 1672×941 or update the logical dimensions in `scene.js`.
- `assets/characters.png` is a 2172×724 transparent sheet. Update the explicit crop
  rectangles in `puppets()` when changing characters. These are single-piece paper
  puppets, not automatically articulated limbs.
- Match overlay coordinates to the background. In particular, the door polygon,
  chimney origin and fountain position belong to this specific composition.
- Replace the included score only with original, supplied or appropriately licensed
  music. Browser audio starts after a click.

## Capture

`python scripts/serve_world.py --port 4193 --out gift-house-master.mp4`

Open `/gift-house/?capture` and click **Record 15 seconds**. The canvas sends 450
deterministic 1080p frames to the local encoder, without the page controls. The
shared server currently uses the main demo's audio; replace that audio with
`web/gift-house/assets/score.mp3` using FFmpeg (`-map 0:v -map 1:a -c:v copy
-c:a aac -t 15 -movflags +faststart`) for this scene's soundtrack.

## Asset generation prompts

Method: built-in image generation, editing the supplied reference image.
Landscape uses an opaque background; the character sheet uses transparency.

### Landscape

Transform the supplied artwork into a polished 16:9 LANDSCAPE paper-cut miniature scene for a browser animation, 1920x1080 composition. Match its EXACT art direction and color relationships: turquoise-teal luminous grainy winter sky, almost-black pine silhouettes, emerald and jade forest/ground, dusty bubblegum-pink elaborate gift-shop house, vivid cyan-blue snowy mansard roof, cherry-red drapery and ornate sign, navy windows/trim, acid butter-yellow curved path, bright crimson roses. This is the SAME surreal festive place, expanded naturally sideways, NOT a generic Christmas village. Central house occupies the center 45% of the landscape; full house and path visible, all important objects inside frame. Keep the roof's giant pastel-blue/pink striped confetti chimney (but NO airborne confetti yet), one protruding black-and-white striped stocking with a pointed red slipper on the left of the house; tiny packages around doorway; red velvet window curtains; navy/cream striped awnings; delicate strings of tiny lights; on LEFT a layered turquoise fountain and rainbow arc; on RIGHT the little yellow-green vintage cart with cyan striped awning (NO balloons attached yet) and quirky signpost; dense tiny red roses in both foreground corners; snowy evergreen forest all across background. Retain the small integrated ornate 'GIFT' sign if lettering is used, no other readable text or labels. Build every object from tactile matte colored paper, precise cut edges, layered cardstock relief, subtle tiny shadows and printed grain, a refined editorial storybook aesthetic very close to the reference, vivid not washed out, detailed but clean silhouettes, no photorealistic rendering, no plastic toy look. Soft oblique three-quarter view consistent with reference. NO cat, NO robot, NO gingerbread person or foreground characters: leave the curving yellow path empty for animated characters. No balloon bunch anywhere. No flying snow or airborne particles (those will be animated later). Still snow patches on roof and ground yes. Static clean plate. Fill the ENTIRE wide image edge to edge; no frame, no screenshot border, no white margins, no UI. Landscape dimensions.

### Characters

Use this artwork as the exact visual style and palette reference. Make a TRANSPARENT asset sheet of THREE separate FULL-BODY paper-cut characters, in one horizontal row with very generous transparent gutters, no background, no floor, no text. LEFT CELL: the elegant whimsical WHITE CAT from the reference, red scarf and a small red Santa hat, very long slim tail raised curled, narrow body and long legs, walking in profile to the RIGHT with a pleasant curious face. MIDDLE CELL: the PINK GINGERBREAD PERSON from the reference, cherry-red Santa hat with white brim, little red/purple sprinkles, rounded star-like human silhouette, arms out joyfully, small happy drawn face, one leg lifted in a dancing step. RIGHT CELL: the little BLUE-GRAY TIN ROBOT from the reference, box head/body, yellow and purple striped legs, bright red boots and mittens, carrying a turquoise little shopping bag, walking to the RIGHT, cute profile/three-quarter view. Match the reference closely: refined illustrated matte colored paper layers, tiny visible cut edges, printed grain, subtle directional contact shadows ON the characters, saturated pink/red/cyan against white, no plastic 3D or photorealism. All fully visible with ample space around ears, feet, tails, bags; no overlapping characters. Each isolated in its own clearly separated cell; transparent actual alpha. Keep original distinct visual identities; no extra characters, no ground plane or drop-shadow ellipse. Three cut-paper game pieces for compositing into the referenced world.

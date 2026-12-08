# Dreamcore: Paper After Midnight

A wordless 15-second landscape film: dusty rose floral lanterns drift over a faded
mint street, under an impossible residential tower. The supplied references guide
the palette, architecture and scale. There are no cuts or scene transitions.

This is an **image-backed Canvas 2D paper diorama**, not a fully modeled 3D city or
a prerecorded video background. It layers a generated landscape and transparent
floral lantern with animated ribbon tassels, mist, petals, warm lights, wet-street
reflections and a slow camera push. Playback needs no runtime dependencies.

## Run and capture

```bash
python3 scripts/serve_world.py --port 4194 --out paper-dreamcore.mp4 \
  --audio web/dreamcore/assets/score.mp3
```

Open `http://localhost:4194/dreamcore/` for playback. Open `/dreamcore/?capture`
and press **Record 15 seconds** for 450 deterministic 1920×1080 frames, H.264 MP4
and stereo AAC audio. Keep the tab visible while recording. Page controls are not
in the export. Pause and music buttons are separate; sound requires a user click.
Reduced-motion preferences pause initial playback.

The original score combines blurred bells, detuned pads, a low pulse and quiet
noise. Regenerate with `python scripts/make_dreamcore_score.py` (NumPy and
imageio-ffmpeg required); copy the resulting MP3 from `outputs/dreamcore/` to
`web/dreamcore/assets/score.mp3`. No external soundtrack is included.

## Remix recipe

1. Compose a 16:9 clean plate with open space for the moving hero object. Let the
   architecture establish perspective and give the frame one impossible scale cue.
2. Generate the hero object separately on real alpha. Match lighting, paper texture
   and the reference palette. Keep its full outline and generous image margins.
3. Animate copies at different sizes, speeds and opacities to establish depth.
   Move articulated ribbons independently; avoid sliding the entire screen.
4. Put haze between depth groups and keep its opacity low enough to read the city.
   A quiet frame should still show meaningful motion with the soundtrack muted.
5. Keep title cards, captions, watermarks and controls outside the filmed canvas.

Assets: `web/dreamcore/assets/world.png` and `lantern.png`, created with the built-in
image-generation tool from the user's two supplied visual references. The renderer
uses a 1672×941 logical scene; edit coordinates when using a differently composed
background. This example does not automatically segment or animate any image.

## Exact generation prompts

### Landscape clean plate

Use case: style-transfer. Create a LANDSCAPE 16:9 1920x1080 cinematic DREAMCORE paper-cut diorama based on BOTH supplied reference images. Image 1 supplies the abandoned flower-draped old East Asian street, mint-green fog and dusty pink light. Image 2 supplies dense weathered teal apartment blocks and the enormous impossible saucer-shaped inhabited tower looming above them in pink haze. Merge them into ONE coherent beautiful environment viewed from street level, wide-angle with a deep vanishing point slightly right of center. Foreground left an ornate dusty-pink flower kiosk with illuminated mint oval panels, unreadable ornamental patterns instead of lettering, overgrown clusters of muted pink hydrangeas; foreground right weathered curved mint apartment facade, tiny balconies, striped awning, an empty cafe chair, dense flowers around storefront. Central narrow wet cobbled street recedes into fog, electrical wires, potted plants, small window lights, far tiny parked van. Above distant rooftops the monumental mushroom/saucer residential tower from reference 2 is silhouetted through rose fog, strange and wistful. Keep upper middle and upper left sky fairly open for animated floating floral lanterns added later: NO floating lanterns or jellyfish in this clean plate. Style: sophisticated tactile photographic collage made from meticulously cut printed paper, shallow layered card relief, torn fine edges subtly visible on flower clusters and buildings, fine matte paper grain, soft contact shadows, realistic architectural proportions, uncanny miniature cinematography, NOT cartoon, NOT colorful toy, NOT flat vector, NOT glossy CGI. Palette strictly dusty rose, faded mint, celadon, muted jade shadows, dirty cream and warm pink-white bulbs, softly desaturated and fogged as the references. Luminous and mysterious but enough contrast and fine detail to remain readable. Complete beautiful scene edge to edge, naturally composed WIDE landscape, no frame, no title, no watermark, no readable words, no people. All important architecture fits the landscape; no portrait image squeezed into widescreen.

### Transparent floral lantern

Use case: background-extraction / style-transfer. Use the first reference's giant floating pink flower-covered mushroom lantern as subject, matching the exact dusty pink, creamy warm light, mint reflected shadow palette and dreamy nostalgic aesthetic. Make ONE isolated floating floral lantern asset on actual transparent background. Large horizontally oval mushroom/jellyfish dome, covered with many tiny clusters of dusty rose hydrangea paper petals; smooth rose-pink elliptical underside seen from below with a fine ring of warm ivory lightbulbs around the wide lower rim; short rounded hanging cylindrical pink paper neck below its center. Delicate layered cut-paper relief and printed photographic textures, fine matte fibres, sculpted petal edges, elegant soft light, uncanny dreamcore not cartoon. A few SHORT fine blush fringe strips hang below the neck, but leave room for longer animated paper ribbon tassels added in code. Entire object fully visible with generous transparent margins, front three-quarter slight low-angle view. No architecture, no floor, no cast shadow outside object, no text, no stars, no sparkles, no other objects. Actual transparent alpha with feathered subtle glow around the existing lights. Wide asset composition about 4:3, highly detailed flower petals.

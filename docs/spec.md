# Episode spec reference (`episode.json`)

All paths are relative to the spec file. Times are **never** written in the spec: every element is cued to a
word of its beat's `say` line, then timed from the voiceover (or estimated).

```jsonc
{
  "format": "cooking_show",          // recipe (stopmo/recipes/cooking_show.py)
  "seed": 3,                         // backdrop variation
  "assets": {
    "selfies":   "photos/*.jpg",     // glob: every photo of yourself (2 minimum, the more the better)
    "host_head": "host/head.png",    // optional: your big-head collage (cut out automatically)
    "host_body": "host/body.png",    // optional: full-body cut-out
    "logo":      "host/logo.png",    // optional: app logo for the opener, bowl and badge
    "voiceover": "audio/vo.m4a"      // optional: word timings + the voice in the final mix
  },
  "show":   {"brand": "Claude", "episode": "Episode 1", "name": "Vlada"},
  "opener": {"greeting": "Evening, Vlada", "prompt": "/stop-motion-head", "model": ["Opus 5.5", "Medium"]},
  "beats":  [ /* one object per spoken line, in order, see below */ ]
}
```

## Style, named images and ingredients

```jsonc
"style": {"captions": "clean",       // clean = white light-italic sans, no outline | outline = serif with border
          "menu_caption": "round",   // round = New York semibold, white | outline
          "arrow": "clean",          // clean hand-drawn stroke | brush
          "episode": "paper",        // paper = black text on a white scrap | tape
          "bw_heads": false},        // paper heads in colour (true = photocopy black-and-white)
"assets": {
  "images": {"cake": "props/cake.png",                              // transparent PNGs are used as is
             "pot":  {"path": "props/pot.jpg", "cut": "subject"}},  // or cut out automatically
  "voiceover_words": "audio/words.json"   // optional ready-made word timings ({"words": [{"w","s","e"}]})
},
"host": {"bodies": ["body_kiss", "body_smile"]},   // body expressions that swap in stop motion (palms + feet aligned)
"ingredients": ["me1", "me2", "me3", "me4"],         // (optional) which photos to feature: chat, platter prints, heads
"mix": {"sfx_gain_db": -7, "duck_db": -6},          // effects well under the voice, ducked further while she talks
"assets": {"voice_fx": {"pauses": [[5.01, 1.0]],      // insert 1 s of room tone at 5.01 s of the ORIGINAL take
                        "deepen": 0.8,                // semitones lower: a slightly deeper, warmer voice
                        "warm": true, "loudness": -16}}
```

Voice clean-up, all in original-take seconds: `"cuts": [[23.12, 25.72]]` removes a fluffed take (keep the last one),
`"pauses"` inserts room tone, `"preset": "crisp" | "warm"` shapes the sound. Word timings follow every edit.

```jsonc
"stopwatch": {"from": ["step2", "mat"], "to": ["step4", "serves"], "at": [878, 480], "size": 170, "tick": 0.25}
// a little stopwatch races (one lap a second) with a soft tick-tock from one cue to another, then dings
```

Need a card to stay up longer (a name, a title)? Don't cut the visuals: add a `pauses` entry right after the
word (pick a quiet gap in the take). Word timings shift with the edit, so everything after it still lands on cue.

Show your **real, unedited selfies** as the ingredients: the point of the format is that anyone can do it. Keep
polished edits for the result (`result` on the serve step, or the served collage).

## Beats

Every beat has `id` (unique), `scene`, and `say` (the exact spoken line). Word cues below are matched against
`say`, case- and punctuation-insensitive, first occurrence.

### `split_hook`: chat app on top, paper world below
| key | default | meaning |
|---|---|---|
| `stickers` | `[]` | ransom-note words, each landing on the word it spells, or `["text", "cue word"]` to show other text on a spoken word (up to 4 laid out) |
| `sticker_layout` | built-in | `[[x, y, rot], …]` positions in the bottom half |
| `wait` | `"Wait"` | cue word that clears the stickers and drops "ok, wait" plus the cloche |
| `make` | `"You can make it in"` | the sticker that lands on its first word |
| `send_on` | last word | when the send button is pressed in the chat box |
| `body_at` | `[215, 1395]` | centre of the host body (bodies from `host.bodies` swap every `body_hold` steps) |
| `held` / `held_h` / `held_rot` | none | an image held on the presenting palm (found automatically), e.g. a cake |
| `board` | none | `{"w","h","x","y","stars"}`: a big school-board cutting mat instead of the tray + head |
| `burst_word` / `burst_at` | none | a word spelled in ransom letters on a yellow starburst, landing on that word |
| `drop` / `drop_at` / `drop_h` | none | an image that drops in on `wait` (a cherry on top) |
| `wait_sticker` / `wait_at` | `"ok, wait"` | the sticker on `wait` |
| `card` | none | an **animated collage card** that slides up on `wait` (see below); replaces the "make it in" sticker |
| `cloche` | `true` | the serving dome lifting away on `wait` |

The top panel attaches up to 5 of your photos, types `opener.prompt` and presses send. `show.brand` cues the logo badge.

**`card`: a layered collage that animates smoothly** (30 fps, eased, no jitter), like a hand-made Reels opener.
Coordinates are in the card art's own pixels:

```jsonc
"card": {
  "bg": "card_bg", "width": 640, "x": 720, "top": 940,     // background plate + on-screen placement
  "road": {"path": [[250,1600], [190,1505], ...], "widths": [86, 16], "delay": 0.12, "dur": 0.45},  // draws itself
  "box": [465, 65, 985, 335], "box_delay": 0.05,           // white rounded text box that grows in
  "text": ["You can make it", "in Claude"], "text_size": 82,  // paper words, each on its spoken word, auto-fitted
  "layers": [
    {"img": "cloud1", "at": [244, 232], "enter": "slide_right", "delay": 0.42, "dur": 0.42},
    {"img": "her",    "at": [406, 991], "enter": "slide_right", "delay": 0.72, "dur": 0.42},
    {"img": "stars",  "at": [452, 92],  "on_word": "Claude"}            // pops on a spoken word
  ]
}
```

To split a flat collage into layers: cut the person with `bin/vision person`, cut each sticker from a crop with
`bin/vision subject`, and rebuild the background behind them: mirror-tile a clean patch of the paper, and quilt
random blocks of grass under the person so no repeat pattern shows. Then list each piece as a layer.

### `intro_title`: "I'm <name>", then the show title
| key | default | meaning |
|---|---|---|
| `title_on` | `"and"` | word where the body/name card cuts to the show title card |
| `sign_on` | `"Cooking"` | word the show sign drops on |
| `sign` / `sign_w` / `sign_y` | drawn sign | your own show-sign image instead of the drawn green oval |
| `pot` / `pot_w` / `pot_badge` | wooden bowl | a real pot image (+ an app badge at its foot) instead of the bowl |
| `episode_style` | `style.episode` | `paper` or `tape` |

Uses `show.name` (script sticker), `show.brand` (sign accent + episode label cue) and `show.episode`.

### `menu`: "Today's menu:"
| key | default | meaning |
|---|---|---|
| `label` | `"Today's menu:"` | tape label text |
| `pot_on` | `"a"` | word the pot with the swapping head drops on |
| `caption` | `["a stop-motion", "paper head"]` | two caption lines (line 1 lands on its last word, line 2 on its first) |
| `pot_head` | swapping paper heads | an image to sit in the pot instead |
| `caption_style` | `style.menu_caption` | `round` or `outline` |

### `step`: the recipe on a silver platter
Common: `note` (sticky note: `[title, line, line…]`). The host sits in the corner with a spoon, and one-word captions follow the voice.

| `content` | extra keys | what happens |
|---|---|---|
| `attach` | `card_words` (cue words; default: spread over the line), `drop_on` ("Drop") | photo prints (up to 6) land on the platter across the line, then fly into the chat box as attachments |
| `prompt` | `prompt` (text), `type_from` (cue word) | the prompt types itself into the chat box, send, magic |
| `nudge` | `nudge_on` ("nudge"), `frames` | prints of `frames` (or `result_frames`) swapping on the mat with jitter, arrows, a ticking "frame N" counter; without frames, the paper heads |
| `serve` | `prop_on` ("mustache"), `prop_style` (`real` brown / `ink`), `cloche_on` ("Claude"), `serve_on` ("serves"), `reveal_on` ("video"), `result`, `served`, or `frames` / `frames_after` | paper heads swap (or `frames` until the prop word, then `frames_after`); the moustache pops on; the cloche drops on `cloche_on`, then on `serve_on` lifts off fast (spin + fly up) with steam, sparkles and the `result` print; on `reveal_on` the full-screen `served` collage assembles |

`attach` prints **flip over** as they land (`"flip": false` to just drop). With `ingredients` set, the cards, the chat
attachments and the paper heads all come from those photos.

**`served`: the dish, assembled.** The same layer format as the opener `card`, full screen (`shadow` off by
default), starting on `reveal_on` and running to the end of the reel. Layer `enter`: `slide_right`, `slide_left`,
`slide_up`, `slide_down` (optionally only `dist` px), `pop`, `grow` (with `rot`), `cut`. Timing comes from `delay`
(seconds after the start) or `on_word`, and `until` hides a layer again. `sfx` is a role or a list of roles. A head swap is
just a `cut` layer on top: cut the face from a second photo, feather it, and match its face size and centre to the first.

```jsonc
"served": {"bg": "served_bg", "layers": [
  {"img": "served_burst", "at": [470, 455], "enter": "grow", "rot": 25, "delay": 0.05, "dur": 0.35, "sfx": "swish"},
  {"img": "served_bust",  "at": [470, 735], "enter": "pop", "delay": 0.3, "sfx": "pop"},
  {"img": "served_lower", "at": [470, 1409], "enter": "slide_up", "dist": 260, "delay": 0.38, "sfx": "whoosh"},
  {"img": "served_head2", "at": [489, 512], "enter": "cut", "delay": 0.98, "sfx": ["click", "pop3"]},
  {"img": "served_cloud1", "at": [200, 125], "enter": "slide_left", "delay": 1.15, "sfx": "paper"}]}
```

### `cta`
| key | default | meaning |
|---|---|---|
| `keyword` | `"ORDER UP"` | stamped keyword (cued to its first word) |
| `line` | `"for the skill"` | caption cued to its last word |
| `signoff` | `"Bon appétit!"` | caption cued to its first word (with stars and a kiss) |
| `over_served` | `false` | `true` = no host head: the text sits on the served collage from the previous beat (deeper soft shadow) |
| `comment_at` / `keyword_at` / `line_at` / `signoff_at` | built-in | positions of the four CTA pieces |

## Sound roles placed by the recipe
`whoosh` at scene cuts · `pop`/`pop2`/`pop3` rotating on stickers · `paper` on sticky notes and the sign · `click` on taps
· `typing` under typed text · `magic` on reveals · `twinkle` on stars · `boing` on the moustache · `kiss` on the name
· `ding` on the cloche lift · `flash` on the stamp · `notif` on captions · `swish` on arrows and the cloche.

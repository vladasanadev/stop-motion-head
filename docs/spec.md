# Episode spec reference (`episode.json`)

All paths are relative to the spec file. Times are **never** written in the spec: every element is cued to a
word of its beat's `say` line, then timed from the voiceover (or estimated).

```jsonc
{
  "format": "cooking_show",          // recipe (stopmo/recipes/cooking_show.py)
  "seed": 3,                         // backdrop variation
  "assets": {
    "selfies":   "selfies/*.jpg",    // glob, 3+ files (5–9 recommended)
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

## Beats

Every beat has `id` (unique), `scene`, and `say` (the exact spoken line). Word cues below are matched against
`say`, case- and punctuation-insensitive, first occurrence.

### `split_hook`: chat app on top, paper world below
| key | default | meaning |
|---|---|---|
| `stickers` | `[]` | ransom-note words, each landing on the word it spells (up to 4 laid out; the last gets an arrow) |
| `sticker_layout` | built-in | `[[x, y, rot], …]` positions in the bottom half |
| `wait` | `"Wait"` | cue word that clears the stickers and drops "ok, wait" plus the cloche |
| `make` | `"You can make it in"` | the sticker that lands on its first word |
| `send_on` | last word | when the send button is pressed in the chat box |

The top panel attaches up to 5 selfies, types `opener.prompt` and presses send. `show.brand` cues the logo badge.

### `intro_title`: "I'm <name>", then the show title
| key | default | meaning |
|---|---|---|
| `title_on` | `"and"` | word where the body/name card cuts to the show title card |
| `sign_on` | `"Cooking"` | word the show sign drops on |

Uses `show.name` (script sticker), `show.brand` (sign accent + episode tape cue) and `show.episode`.

### `menu`: "Today's menu:"
| key | default | meaning |
|---|---|---|
| `label` | `"Today's menu:"` | tape label text |
| `pot_on` | `"a"` | word the pot with the swapping head drops on |
| `caption` | `["a stop-motion", "paper head"]` | two caption lines (line 1 lands on its last word, line 2 on its first) |

### `step`: the recipe on a silver platter
Common: `note` (sticky note: `[title, line, line…]`). The host sits in the corner with a spoon, and one-word captions follow the voice.

| `content` | extra keys | what happens |
|---|---|---|
| `attach` | `card_words` (default Ingredients, five, selfies, five, faces), `drop_on` ("Drop") | selfie prints drop onto the platter on each word, then fly into the chat box as attachments |
| `prompt` | `prompt` (text), `type_from` (cue word) | the prompt types itself into the chat box, send, magic |
| `nudge` | `nudge_on` ("nudge") | paper head swapping on the mat with stronger jitter, arrows, a ticking "frame N" counter |
| `serve` | `prop_on` ("mustache"), `serve_on` ("serves"), `reveal_on` ("video") | moustache pops on, the cloche drops over the mat, then lifts with sparkles |

### `cta`
| key | default | meaning |
|---|---|---|
| `keyword` | `"ORDER UP"` | stamped keyword (cued to its first word) |
| `line` | `"for the skill"` | caption cued to its last word |
| `signoff` | `"Bon appétit!"` | caption cued to its first word (with stars and a kiss) |

## Sound roles placed by the recipe
`whoosh` at scene cuts · `pop`/`pop2`/`pop3` rotating on stickers · `paper` on sticky notes and the sign · `click` on taps
· `typing` under typed text · `magic` on reveals · `twinkle` on stars · `boing` on the moustache · `kiss` on the name
· `ding` on the cloche lift · `flash` on the stamp · `notif` on captions · `swish` on arrows and the cloche.

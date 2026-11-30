# Materials guide: what to prepare

The renderer is deterministic. The quality you get out is decided almost entirely by what goes in. Ten minutes
with these lists saves an hour of re-renders.

## 1. Photos of yourself: the heads

**How many:** as many as you have. The more, the better. Any number from 2 up works, and every extra expression
makes the swap livelier. Real, unedited selfies are perfect: the point of the format is that anyone can make it.

**Ideas for expressions** (one photo each, same day if you can, so hair and make-up match):

| # | Expression | Why |
|---|---|---|
| 1 | soft smile, straight to camera | the "base" face |
| 2 | big grin | energy |
| 3 | kiss face / pout | a funny beat |
| 4 | side-eye (look left or right) | the head seems to *react* |
| 5 | looking up | a vertical change that reads well when swapped |
| 6–7 | the same face **with and without glasses** | the classic "glasses pop on/off" gag, for free |
| 8–9 | anything else: surprised, wink, tongue out | variety |

**Framing and quality**
- One face per photo, the largest face wins. Face at least **400 px tall** (any phone selfie is fine).
- Both eyes visible. Tilted heads are fine: every head is levelled automatically using the eye line.
- Hands, straws, cups and shoulders *below the chin* are fine. The scissor cut trims them away.
- Any background. Busy backgrounds are fine too, because the person is cut out first.
- Even light. Hard backlight or a very dark face can make face detection fail, and that head then jumps.
- Hair: loose hair is kept down to the jaw line. Very wide hair gets trimmed at about 1.2 face widths on each side.

**Colour or black-and-white?** Colour is the default: it reads warmer and cleaner on a phone. `--bw` gives the
classic black-and-white photocopy look.

## 2. Voiceover: the timing

- **20–30 s**, about 70 words. Read slightly faster than feels natural, which is how reels sound.
- A quiet room, phone voice memo quality is fine, **no music** (add music in your editor afterwards, or ask
  Claude to mix it).
- Read the script as written, one line per beat. Small changes are fine, because words are matched fuzzily, but
  a different sentence won't line up. If you change a line, update `say` in the spec.
- **Fluffed a line? Just say it again** and keep going. The last take is kept, and the earlier one is cut at the
  quiet gap (`voice_fx.cuts`).
- Clarity beats everything: record close to the phone, away from echoey walls. The skill applies a crisp voice chain
  and normalises loudness, but it can't fix a voice recorded from across the room.
- Leave a short pause after the hook question. It gives the "ok, wait" sticker room to land.

Without a voiceover the reel still renders, with timing estimated at a natural pace. That's useful for previewing
before you record.

## 3. Host pieces (optional, but they make it yours)

- **Host head:** your "big head" collage, e.g. you with a chef hat, a drawn-on moustache and a mic. It shows on
  the title, menu, steps and CTA. Any background, because it's cut out (`subject` mode keeps hats and props).
- **Host body:** a full-body cut-out of you (a big-head chibi body works great). It shows in the hook and the intro.
  If you already have a white paper edge around it, it's kept.
- **App logo:** a PNG of the app you're demoing (opener, mixing bowl, "You can make it in" badge). Nothing is
  bundled; use a logo you have the right to use.

## 4. Sound (optional)

Every element plays a sound role (`pop`, `click`, `typing`, `whoosh`, `magic`, `twinkle`, `paper`, `boing`, `kiss`,
`ding`, `flash`…). By default these are synthesised. For a pro mix, point to your own licensed library:

```bash
stopmo episode episode.json --sfx-dir "~/Sounds/My Library" --sfx-map sfx_map.json
```

`sfx_map.json` maps each role to `[file-name substring, start s, length s, peak dBFS]`. Copy
`templates/sfx_map.example.json` and change the substrings to match your files.

## 5. Checklist before you render

- [ ] photos of yourself in one folder: as many as you have, different expressions
- [ ] script written as beats, about 70 words total, matching what you'll say
- [ ] voiceover recorded (or render a preview first, then record)
- [ ] host head / body / logo paths filled in the spec (or removed)
- [ ] `stopmo doctor` passes

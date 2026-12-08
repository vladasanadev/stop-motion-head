# Capture the same scene you can play

## Browser recording

Press download. The page renders its 15-second timeline to `canvas.captureStream(30)` and
mixes the original score through Web Audio into the recording. The canvas contains no page
controls or text. The recorder chooses a supported MP4/WebM codec. Keep the tab visible;
background tabs can throttle animation. Real-time recording can drop frames on slow devices.

To convert a downloaded WebM:

```bash
ffmpeg -i paper-me-three-worlds.webm -c:v libx264 -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 256k -movflags +faststart paper-me-three-worlds.mp4
```

## Exact 1080p film export

This mode samples the same Canvas renderer at `n / 30`, n=0…449. It avoids real-time dropped
frames. FFmpeg accepts sequential JPEG frames and muxes the original audio into H.264 MP4.

```bash
pip install imageio-ffmpeg   # or use a system ffmpeg
python3 scripts/serve_world.py --port 4173 --out ./paper-me-three-worlds.mp4
```

Open `http://localhost:4173/?export`, press download, and wait for “Film saved”. The MP4 is
saved at the requested path; the local server prints errors to a sibling `.render.log`.
This exporter binds only to loopback. It is a local development tool, not a production API.
Use it from the original repository; a copied `web/` directory is independently playable
and records with the ordinary browser button.

## Original music

The included score is an original eight-bar, 128 BPM composition: detuned pads, deep drums,
a bell motif, pulse and stereo delays. No borrowed soundtrack or external service is used.
Regenerate it with NumPy, then encode for the browser:

```bash
python3 scripts/generate_score.py paper-worlds.wav
ffmpeg -i paper-worlds.wav -c:a libmp3lame -b:a 256k web/assets/paper-worlds.mp3
```

To use other music, replace the asset, preserve its name or edit both capture paths, and
check duration, level and licensing. Audio may not autoplay without a user gesture.

## Release checks

Verify 1920×1080, 30 fps, 450 frames, 15.0 seconds and a stereo audio stream. Inspect at
least one frame per act plus each transition. Look for limb seams, clipped foreground,
blank first frames and unwanted words. Check that the final audio fades rather than clicks.

For a scene-specific soundtrack, pass `--audio path/to/score.mp3` to the local
server. The default remains the original Paper Me score.

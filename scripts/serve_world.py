"""Serve the browser starter and optionally export deterministic 1080p video.

python scripts/serve_world.py --port 4173 --out /absolute/path/demo.mp4
Open http://localhost:4173/?export and press the download icon.
The local-only export endpoint accepts 450 sequential JPEG frames, then FFmpeg
encodes them with the original score. Public static hosting uses MediaRecorder.
"""
import argparse
import json
import shutil
import subprocess
from http.server import SimpleHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=4173)
    parser.add_argument('--out', type=Path, default=Path('paper-me-three-worlds.mp4'))
    parser.add_argument('--audio', type=Path, default=ROOT / 'web/assets/paper-worlds.mp3')
    args = parser.parse_args()
    if not args.audio.is_file(): parser.error('Audio file does not exist')
    out = args.out.resolve(); out.parent.mkdir(parents=True, exist_ok=True)
    encoder = shutil.which('ffmpeg')
    if not encoder:
        try:
            import imageio_ffmpeg
            encoder = imageio_ffmpeg.get_ffmpeg_exe()
        except ImportError:
            pass

    class Handler(SimpleHTTPRequestHandler):
        proc = None
        count = 0
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(ROOT / 'web'), **kw)

        def log_message(self, fmt, *a):
            if '/api/render/frame' not in str(a):
                super().log_message(fmt, *a)

        def reply(self, data, code=200):
            body = json.dumps(data).encode(); self.send_response(code)
            self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(body)))
            self.end_headers(); self.wfile.write(body)

        def do_POST(self):
            # Prevent a remote page from driving the local encoder (no CORS).
            origin = self.headers.get('Origin', '')
            if origin and origin not in (f'http://localhost:{args.port}', f'http://127.0.0.1:{args.port}'):
                return self.reply({'error': 'local origin only'}, 403)
            route = urlparse(self.path)
            if route.path == '/api/render/start':
                if not encoder: return self.reply({'error': 'Install FFmpeg or imageio-ffmpeg'}, 503)
                if Handler.proc and Handler.proc.poll() is None: return self.reply({'error': 'Export already running'}, 409)
                Handler.count = 0
                log = open(out.with_suffix('.render.log'), 'wb')
                Handler.proc = subprocess.Popen([encoder, '-y', '-loglevel', 'warning', '-f', 'image2pipe', '-framerate', '30', '-vcodec', 'mjpeg', '-i', '-', '-i', str(args.audio.resolve()), '-t', '15', '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-bsf:v', 'h264_metadata=video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1', str(out)], stdin=subprocess.PIPE, stderr=log)
                log.close(); return self.reply({'ok': True})
            if route.path == '/api/render/frame':
                n = int(parse_qs(route.query).get('n', ['-1'])[0]); length = int(self.headers.get('Content-Length', 0))
                if not Handler.proc or n != Handler.count or n >= 450 or not 0 < length < 12_000_000:
                    return self.reply({'error': 'Invalid frame sequence'}, 400)
                try:
                    Handler.proc.stdin.write(self.rfile.read(length)); Handler.count += 1
                except BrokenPipeError:
                    return self.reply({'error': 'Encoder failed; inspect render log'}, 500)
                return self.reply({'frame': n})
            if route.path == '/api/render/finish':
                if not Handler.proc or Handler.count != 450: return self.reply({'error': 'Expected 450 frames'}, 400)
                Handler.proc.stdin.close(); code = Handler.proc.wait(timeout=120)
                return self.reply({'ok': code == 0, 'file': str(out)}, 200 if code == 0 else 500)
            self.reply({'error': 'Not found'}, 404)

    print(f'Paper Worlds: http://localhost:{args.port}/?export', flush=True)
    HTTPServer(('127.0.0.1', args.port), Handler).serve_forever()


if __name__ == '__main__':
    main()

#!/usr/bin/env bash
# One-time setup: a private Python env (Pillow, NumPy, bundled ffmpeg, faster-whisper) and, on macOS,
# the Apple Vision cut-out helper. Safe to re-run.   Usage: ./setup.sh [--lite]   (--lite skips faster-whisper)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

PY="${PYTHON:-python3}"
"$PY" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' || { echo "Python 3.10+ required"; exit 1; }
[ -x .venv/bin/python ] || "$PY" -m venv .venv
.venv/bin/pip install -q --disable-pip-version-check --upgrade pip
if [ "${1:-}" = "--lite" ]; then
  grep -v faster-whisper requirements.txt | .venv/bin/pip install -q --disable-pip-version-check -r /dev/stdin
else
  .venv/bin/pip install -q --disable-pip-version-check -r requirements.txt
fi

if [ "$(uname)" = "Darwin" ]; then
  if xcode-select -p >/dev/null 2>&1; then
    swiftc -O -swift-version 5 -o bin/vision bin/vision.swift 2>/dev/null && echo "built bin/vision (Apple Vision cut-outs)"
  else
    echo "note: install the Xcode command line tools (xcode-select --install) for hair-accurate Apple Vision cut-outs;"
    echo "      falling back to rembg:"; .venv/bin/pip install -q rembg onnxruntime
  fi
else
  echo "non-macOS: installing rembg for cut-outs"; .venv/bin/pip install -q rembg onnxruntime
fi
chmod +x stopmo-cli
./stopmo-cli doctor

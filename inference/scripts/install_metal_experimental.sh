#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UV_BIN="${UV_BIN:-}"

if [[ -z "$UV_BIN" ]]; then
  if command -v uv >/dev/null 2>&1; then
    UV_BIN="$(command -v uv)"
  elif [[ -x "$HOME/Library/Python/3.12/bin/uv" ]]; then
    UV_BIN="$HOME/Library/Python/3.12/bin/uv"
  else
    echo "uv is not installed. Run: python3 -m pip install --user uv" >&2
    exit 1
  fi
fi

cd "$ROOT_DIR"
"$UV_BIN" venv .venv --python python3.12
CMAKE_ARGS="-DGGML_METAL=on" "$UV_BIN" pip install \
  --python .venv/bin/python \
  --force-reinstall \
  --no-cache \
  --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/metal \
  -e .

echo "Metal profile installed. Benchmark before using it for the app."

#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PROXY_DIR="$ROOT_DIR/proxy"
BIN_DIR="$ROOT_DIR/resources/bin"

mkdir -p "$BIN_DIR"

case "$(uname -s)" in
  Darwin) GOOS_VALUE="darwin" ;;
  Linux) GOOS_VALUE="linux" ;;
  MINGW*|MSYS*|CYGWIN*) GOOS_VALUE="windows" ;;
  *) echo "Unsupported OS: $(uname -s)" >&2; exit 1 ;;
esac

case "$(uname -m)" in
  arm64|aarch64) GOARCH_VALUE="arm64"; NODE_ARCH_VALUE="arm64" ;;
  x86_64|amd64) GOARCH_VALUE="amd64"; NODE_ARCH_VALUE="x64" ;;
  *) echo "Unsupported arch: $(uname -m)" >&2; exit 1 ;;
esac

EXT=""
if [ "$GOOS_VALUE" = "windows" ]; then
  EXT=".exe"
fi

OUT="$BIN_DIR/lab-sidecar-${GOOS_VALUE}-${NODE_ARCH_VALUE}${EXT}"
echo "Building $OUT"

(
  cd "$PROXY_DIR"
  GOOS="$GOOS_VALUE" GOARCH="$GOARCH_VALUE" CGO_ENABLED=0 go build -o "$OUT" ./cmd/lab-sidecar
)

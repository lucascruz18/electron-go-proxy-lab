#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PROXY_DIR="$ROOT_DIR/proxy"
BIN_DIR="$ROOT_DIR/resources/bin"

mkdir -p "$BIN_DIR"

targets=(
  "darwin arm64 arm64"
  "darwin amd64 x64"
  "linux amd64 x64"
  "windows amd64 x64"
)

for target in "${targets[@]}"; do
  read -r GOOS_VALUE GOARCH_VALUE NODE_ARCH_VALUE <<< "$target"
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
done

#!/bin/sh
# Builds dist/barcode.wasm: no imports, no SIMD. OPT=0..3|s|z sets the optimisation level, OUT the file.
set -eu
cd "$(dirname "$0")"
PATH="$PATH:$HOME/.blood/bin"

# Blood needs wasm-ld. Rust ships the same linker, which picks its flavour from the file name.
if [ -z "${BLOOD_WASM_LD:-}" ] && ! command -v wasm-ld >/dev/null; then
  lld=$(find "$(rustc --print sysroot 2>/dev/null || echo /nonexistent)" -name rust-lld -type f 2>/dev/null | head -n 1)
  [ -n "$lld" ] || { echo "wasm-ld not found: install lld, or set BLOOD_WASM_LD" >&2; exit 1; }
  mkdir -p .blood/bin
  ln -sf "$lld" .blood/bin/wasm-ld
  export BLOOD_WASM_LD="$PWD/.blood/bin/wasm-ld"
fi

OUT="${OUT:-dist/barcode.wasm}"
mkdir -p "$(dirname "$OUT")"
BLOOD_CPU=-mno-simd128 blood build barcode --emit cdylib --target wasm32-unknown-unknown \
  --opt "${OPT:-z}" -o "$OUT"
echo "raw $(wc -c < "$OUT") bytes, gzip $(gzip -9c "$OUT" | wc -c) bytes"

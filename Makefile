# Builds dist/barcode.wasm: no imports, no SIMD. OPT=0..3|s|z sets the optimisation level, OUT the file.
# KEEP_TRAPS=1 keeps the source location that Blood records before each trap.
OPT ?= z
OUT ?= dist/barcode.wasm
KEEP_TRAPS ?=

export PATH := $(PATH):$(HOME)/.blood/bin
wrapper := $(CURDIR)/.blood/bin/wasm-ld

# Always runs: Blood keeps its own cache, and the result also depends on the variables above.
.PHONY: wasm
wasm: linker
	@mkdir -p "$(dir $(OUT))"
	@BLOOD_WASM_LD="$(wrapper)" BLOOD_CPU=-mno-simd128 blood build barcode --emit cdylib \
	  --target wasm32-unknown-unknown --opt "$(OPT)" -o "$(OUT)"
	@[ -n "$(KEEP_TRAPS)" ] || node scripts/strip-traps.mjs "$(OUT)"
	@echo "raw $$(wc -c < "$(OUT)") bytes, gzip $$(gzip -9c "$(OUT)" | wc -c) bytes"

# Writes a wrapper around wasm-ld, because Blood cannot pass --compress-relocations on. Without that flag,
# every call and global takes six bytes instead of two or three. Rust ships the same linker, which has to
# be told to act as wasm-ld. Older builds left a symlink to the linker itself in the wrapper's place.
.PHONY: linker
linker:
	@set -eu; \
	linker="$${BLOOD_WASM_LD:-$$(command -v wasm-ld || true)}"; \
	[ "$$linker" != "$(wrapper)" ] || linker=; \
	if [ -z "$$linker" ]; then \
	  linker=$$(find "$$(rustc --print sysroot 2>/dev/null || echo /nonexistent)" -name rust-lld -type f 2>/dev/null | head -n 1); \
	  [ -n "$$linker" ] || { echo "wasm-ld not found: install lld, or set BLOOD_WASM_LD" >&2; exit 1; }; \
	fi; \
	case "$$linker" in *rust-lld) flavor="-flavor wasm" ;; *) flavor= ;; esac; \
	mkdir -p "$(dir $(wrapper))"; \
	rm -f "$(wrapper)"; \
	printf '#!/bin/sh\nexec "%s" %s --compress-relocations "$$@"\n' "$$linker" "$$flavor" > "$(wrapper)"; \
	chmod +x "$(wrapper)"

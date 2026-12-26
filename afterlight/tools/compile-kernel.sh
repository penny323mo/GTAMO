#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${TMPDIR:?Set TMPDIR to an existing scratch directory}"
export ZIG_GLOBAL_CACHE_DIR="$TMPDIR/zig-global"
export ZIG_LOCAL_CACHE_DIR="$TMPDIR/zig-local"
clang++ -std=c++17 -O2 -Wall -Wextra -Werror native/ribbon_test.cpp native/ribbon.cpp -o "$TMPDIR/afterlight-ribbon-test"
"$TMPDIR/afterlight-ribbon-test"
python3 -B -m ziglang c++ -std=c++17 -O3 -target wasm32-freestanding -nostdlib -fno-exceptions -fno-rtti -ffreestanding \
 -Wl,--strip-all -Wl,--no-entry -Wl,--export=ribbon -Wl,--export=input_buffer -Wl,--export=output_buffer -Wl,--export-memory \
 native/ribbon.cpp -o "$TMPDIR/afterlight-ribbon.wasm"
cp "$TMPDIR/afterlight-ribbon.wasm" public/ribbon.wasm
node --test tests/wasm.test.mjs

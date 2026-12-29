#!/usr/bin/env bash
# Builds the program (bin/hematex) and the WebAssembly module (bin/hematex.wasm).
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p bin
blood build command.main -o bin/hematex
BLOOD_WASM_LD=$PWD/capi/wasm-ld.sh blood build capi --target wasm32-unknown-unknown --emit cdylib --opt 2 -o bin/hematex.wasm

#!/bin/sh
# Blood links WebAssembly with a 1 MB stack; nested formulas want more.
for a; do
  shift
  [ "$a" = "stack-size=1048576" ] && a="stack-size=4194304"
  set -- "$@" "$a"
done
exec "${WASM_LD:-$(command -v wasm-ld || command -v wasm-ld-19)}" "$@"

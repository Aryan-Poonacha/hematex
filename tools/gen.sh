#!/usr/bin/env bash
# Regenerates hematex/tables.blood from a KaTeX v0.19.4 checkout: tools/gen.sh PATH/TO/KaTeX
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
katex=$(cd "$1" && pwd)
out=$(mktemp -d)
trap 'rm -rf "$out" "$katex/_hematex_dump.ts"' EXIT
cp "$here/tools/dump.ts" "$katex/_hematex_dump.ts"
npx --yes esbuild@0.25 "$katex/_hematex_dump.ts" --bundle --platform=node --format=cjs \
  --define:__VERSION__='"0.19.4"' --log-level=warning --outfile="$out/dump.cjs"
node "$here/tools/gen.mjs" "$out/dump.cjs" "$katex" > "$out/tables.blood"
mv "$out/tables.blood" "$here/hematex/tables.blood"

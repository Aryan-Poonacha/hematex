#!/usr/bin/env bash
# The whole proof: tools/check.sh KATEX_CHECKOUT FORMULAS
#   KATEX_CHECKOUT  a KaTeX v0.19.4 source checkout; KATEX_DIR must have the npm package katex@0.19.4
#   FORMULAS        im2latex_formulas.lst, or any file with one formula on each line; from im2latex-100k (doi.org/10.5281/zenodo.56198)
set -euo pipefail
katex=$(cd "$1" && pwd) formulas=$(realpath "$2")
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -r "$work"' EXIT
[ -f "$katex/_dump.cjs" ] || { cp tools/dump.ts "$katex/_dump.ts" && npx --yes esbuild@0.25 "$katex/_dump.ts" --bundle --platform=node \
  --format=cjs --define:__VERSION__='"0.19.4"' --log-level=warning --outfile="$katex/_dump.cjs"; }
node tools/formulas.mjs suite "$katex" > "$work/suite"
# KaTeX refuses \label and \mbox, which more than half of the papers' formulas have: compare without them too.
node -e 'const fs=require("fs"); process.stdout.write(fs.readFileSync(process.argv[1],"utf8").replace(/\\label\s*\{[^{}\n]*\}/g,"").replace(/\\mbox\b/g,"\\text"))' "$formulas" > "$work/clean"
for seed in 101 102 103; do node tools/formulas.mjs fuzz "$katex/_dump.cjs" $seed 25000 > "$work/fuzz$seed" & done
wait
all=inline,display,html,mathml,soft,trust,strict,strictsoft,rules,macros
run() { out="$work/$1"; shift; if "$@" > "$out" 2>&1; then echo ok >> "$out"; else echo FAILED >> "$out"; fi; }
run 1 node tools/compare.mjs "$work/clean" --set=display --jobs=4 &
run 7 node tools/compare.mjs "$formulas" --set=inline --jobs=3 &
run 8 node tools/pages.mjs bin/hematex 8000 &
run 2 node tools/compare.mjs "$work/suite" --sep=nul --set=$all --jobs=1 &
run 3 node tools/compare.mjs "$work/fuzz101" --sep=nul --set=display,trust,macros --jobs=2 &
run 4 node tools/compare.mjs "$work/fuzz102" --sep=nul --set=html,soft,strict,strictsoft --jobs=2 &
run 5 node tools/compare.mjs "$work/fuzz103" --sep=nul --set=inline,mathml,rules --jobs=2 &
run 6 node tools/stress.mjs bin/hematex bin/hematex.wasm "$work/clean" "$work/suite" &
wait
cat "$work"/[1-8]
! grep -q FAILED "$work"/[1-8]

[![BloodPkg](https://bloodpkg.org/badge/aryan-poonacha/hematex.svg)](https://bloodpkg.org/pkg/aryan-poonacha/hematex/)

<h1 align="center"><img src="docs/card.png" alt="HemaTeX: KaTeX, rewritten in Blood" width="720"></h1>

**[KaTeX](https://katex.org), rewritten in [Blood](https://blood-lang.org).** TeX maths in, HTML and MathML out: the same bytes as KaTeX 0.19.4, 8 times as fast.

**[Try it, and race it against KaTeX in your own browser →](https://aryan-poonacha.github.io/hematex/)**

```sh
$ echo '\sqrt{2}' | hematex -d > root.html
```

## The same bytes

Not "looks the same". The output is compared byte by byte with KaTeX's, error messages included:

| Input | Formulas | Different |
| --- | ---: | ---: |
| [im2latex-100k](https://doi.org/10.5281/zenodo.56198), from arXiv papers, `\label` removed | 103,559 | 0 |
| The same as published, where KaTeX refuses more than half | 103,559 | 0 |
| Every string in KaTeX's own tests and documentation, in 9 settings each | 4,522 | 0 |
| Random formulas from every command, symbol and environment | 284,724 | 0 |
| Random characters, and real formulas with pieces cut, doubled and swapped | about 79,000 | 0 |

Two kinds of input are counted apart, because the results differ on purpose. See [Differences](#differences).

`tools/check.sh` repeats all of this in about a minute.

## Speed

20,000 of those formulas in display style, one thread each, on a Ryzen 9 4900H. Five runs each, after KaTeX's JIT has warmed up:

| | Time | Per formula |
| --- | ---: | ---: |
| KaTeX 0.19.4 on Node 24 | 4.7 to 5.4 s | 235 to 270 µs |
| HemaTeX, native | 0.61 s | 31 µs |
| HemaTeX, WebAssembly in Node | 1.2 to 1.4 s | 60 to 70 µs |

In Chrome the WebAssembly module is 2 to 2.5 times as fast as KaTeX. The native run needs 7 MB of memory.

## Use it

You need [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25) and Clang 16 or later; for WebAssembly also `wasm-ld`.

```sh
./build.sh          # bin/hematex and bin/hematex.wasm
bin/hematex --help  # the options are those of KaTeX's own command
```

`--lines` renders a file with one formula on each line.

From Blood:

```sh
blood pkg add github:Aryan-Poonacha/hematex@v0.1.0 --path hematex
```

```blood
let html = hematex.render("x^2", hematex.Settings { display: true })?
```

`hematex.Renderer` keeps its memory from one formula to the next, for when there are many. The package has no dependencies, no unsafe code, no FFI, and asks for no capabilities (`caps: []`).

In a browser, take [`docs/hematex.js`](docs/hematex.js) and [`docs/hematex.wasm`](docs/hematex.wasm). The page needs KaTeX's stylesheet and fonts, as it does with KaTeX.

## What I found

**The shape of the program made it fast, not the language alone.** KaTeX builds trees of objects that change each other. Here every tree is a vector and every reference a number, so nodes are shared and changed in place exactly where KaTeX does it, and the next formula reuses the memory of the last one. Every string is a number too: KaTeX's 339 macros are split into tokens when the tables are generated, not each time they are used.

**Fuzzing found what 103,559 real formulas did not.** After the papers matched, random formulas still turned up wrong fonts for digits such as 𝟣, a wrong arrow in commutative diagrams, and a quotation mark that `\htmlClass` let through unescaped. No paper in the set uses any of them.

**KaTeX has a few bugs that only show when you compare bytes.** HemaTeX keeps the first two, because the same bytes are the point:
- The MathML for `\overlinesegment` and `\underlinesegment` contains the word `undefined`.
- With `throwOnError: false`, a mistake in a formula that contains `î`, `ï`, `í` or `ì` shows `undefined` in place of the source.
- Characters beyond U+FFFF, such as 𝑸, are cut in half in some error messages.

**WebAssembly is not free.** The module is 290 kB compressed against KaTeX's 76 kB, and slower than the native program by half. For one formula on a page, KaTeX is the better choice. For thousands, or on a server, it is not.

**Blood, six days after its release:** a clean optimised build of this program takes 16 seconds, a check well under one, and the compiler's messages were almost always right. What I ran into: private methods can only be called from their own file, a view into a constant cannot be returned, and WebAssembly modules get a 1 MB stack that deeply nested formulas overflow ([`web/wasm-ld.sh`](web/wasm-ld.sh) raises it).

## Differences

- Formulas may nest about 40 to 250 levels deep, depending on the command; then there is an error. KaTeX goes several times deeper, until JavaScript's stack overflows.
- Characters that KaTeX cuts in half in error messages stay whole.
- `trust` and `strict` take no functions, only values. `\message` and `\show` print nothing. Macros defined with `\gdef` do not outlive their formula. KaTeX's extensions (mhchem, auto-render and so on) are not included.

## How it is tested

[`tools/check.sh`](tools/check.sh) runs KaTeX and HemaTeX side by side; it needs a KaTeX v0.19.4 checkout, the npm package and a file of formulas. `blood test` runs the small tests that need neither. The tables in [`hematex/tables.blood`](hematex/tables.blood) are generated from KaTeX's source by [`tools/gen.sh`](tools/gen.sh). The scripts in `tools/` are JavaScript, because KaTeX is; everything that renders is Blood.

## Licence

MIT, like KaTeX. HemaTeX is a port: it follows KaTeX's source closely and contains its data, so [KaTeX's copyright notice](LICENSE) applies as well. It is not affiliated with the KaTeX project. The trailer was made with [Bloodshot](https://github.com/anomalyco/bloodshot); [its source](film/main.blood) is here too.

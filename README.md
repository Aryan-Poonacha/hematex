<h1 align="center"><img src="docs/card.png" alt="HemaTeX: KaTeX, rewritten in Blood" width="720"></h1>

**[KaTeX](https://katex.org) without JavaScript.** TeX maths in, HTML and MathML out: the same bytes as KaTeX 0.19.4, from one small program or a Python package. No Node.js, no embedded browser engine, nothing else to install. Written in [Blood](https://blood-lang.org).

**[Race it against KaTeX in your browser →](https://aryan-poonacha.github.io/hematex/)**

## Render the maths of a site before you publish it

Pages then show their formulas at once, with no script. Build your site as always, then:

```sh
hematex html public/
```

That renders `\(..\)`, `\[..\]`, `$$..$$` and what Pandoc, Quarto, Sphinx, Zola and MkDocs mark as maths, in place, and links KaTeX's stylesheet where there is none of this version. Code blocks and prices in dollars stay as they are, a second run changes nothing, and a formula with a mistake is reported and left alone.

## Install

**Python**, for Linux (x86-64, ARM), macOS (Apple silicon) and Windows, with the `hematex` command included:

```sh
pip install --no-index --find-links https://github.com/Aryan-Poonacha/hematex/releases/expanded_assets/v0.2.0 hematex
```

```python
import hematex
hematex.render(r"\frac{1}{2}", display=True)
```

| | |
| --- | --- |
| Sphinx, `conf.py` | `extensions = ["hematex.sphinx"]` in place of `sphinxcontrib.katex` or `sphinx.ext.mathjax` |
| MkDocs, `mkdocs.yml` | `plugins: [search, hematex]`, with `pymdownx.arithmatex: {generic: true}` |

[More about the Python package](python/README.md)

**The program alone**: [download it](https://github.com/Aryan-Poonacha/hematex/releases/latest). The Linux one is static and runs on any distribution. It takes the options of KaTeX's own command, and `--lines` or `--null` for many formulas at once.

```sh
echo '\sqrt{2}' | hematex -d > root.html
```

**C, or anything that can call it**: the same download has the library and [`hematex.h`](capi/capi.blood), two functions that keep no state.

**WebAssembly**: [`hematex.js`](docs/hematex.js) and `hematex.wasm`, which imports nothing.

**Blood**: `blood pkg add github:Aryan-Poonacha/hematex@v0.2.0 --path hematex`, then `hematex.render("x^2", hematex.Settings { display: true })?`. No dependencies, no unsafe code, no capabilities.

## Should you use it?

Yes, if you render KaTeX somewhere that has no JavaScript, or has Node.js only for that.

No, if your maths is rendered in the browser or your build is JavaScript already: use KaTeX. Also no, for now, if you need chemistry (`\ce`, `\pu`), which is a KaTeX extension that HemaTeX does not have. In Rust, look at [katex-rs](https://github.com/katex-rs/katex-rs) first; for images instead of HTML, at [RaTeX](https://github.com/erweixin/RaTeX).

HemaTeX is new, and so is Blood. What you get is ordinary HTML that KaTeX itself would have written, so going back costs one line.

## The same bytes

Not "looks the same". [`tools/check.sh`](tools/check.sh) compares the output with KaTeX's byte by byte, error messages included, in about a minute:

| Input | Formulas | Different |
| --- | ---: | ---: |
| [im2latex-100k](https://doi.org/10.5281/zenodo.56198), from arXiv papers | 103,559 | 0 |
| The same without `\label` and `\mbox`, which KaTeX refuses | 103,559 | 0 |
| Every string in KaTeX's own tests and documentation, in 10 settings each | 4,522 | 0 |
| Random formulas from every command, symbol and environment, in 3 or 4 settings each | 69,581 | 0 |
| Random characters, and real formulas with pieces cut, doubled and swapped | 79,499 | 0 |

Two kinds of input are left out of these counts, because the results differ on purpose: under 1% of the random formulas. See [Differences](#differences). Every change is also compared on 1,000 formulas on [each platform](.github/workflows/build.yml).

## Speed

20,000 of those formulas in display style, one thread each, on a Ryzen 9 4900H, after KaTeX's JIT has warmed up. Medians of five runs:

| | Time | Per formula | |
| --- | ---: | ---: | ---: |
| KaTeX 0.19.4 on Node 24 | 5.1 s | 257 µs | |
| HemaTeX, as downloaded, for nearly any x86-64 | 0.81 s | 40 µs | 6 times as fast |
| HemaTeX, built with AVX2 (`./build.sh`) | 0.65 s | 33 µs | 8 times as fast |

In Chrome the WebAssembly module is 2 to 2.5 times as fast as KaTeX.

**Do not expect a faster documentation build.** Rendering is a small part of one: with its 1,185 formulas, the documentation of [fluids](https://github.com/CalebBell/fluids) took 31.8 s with sphinxcontrib-katex and Node.js, 30.5 s with HemaTeX, and 28.4 s without rendering maths. What you save there is Node.js.

## What I found

**The shape of the program made it fast, not the language alone.** KaTeX builds trees of objects that change each other. Here every tree is a vector and every reference a number, so nodes are shared and changed in place exactly where KaTeX does it, and the next formula reuses the memory of the last one. Every string is a number too: KaTeX's 339 macros are split into tokens when the tables are generated, not each time they are used.

**Fuzzing found what 103,559 real formulas did not.** After the papers matched, random formulas still turned up wrong fonts for digits such as 𝟣, a wrong arrow in commutative diagrams, and a quotation mark that `\htmlClass` let through unescaped. No paper in the set uses any of them.

**KaTeX has a few bugs that only show when you compare bytes.** HemaTeX keeps the first two, because the same bytes are the point:
- The MathML for `\overlinesegment` and `\underlinesegment` contains the word `undefined`.
- With `throwOnError: false`, a mistake in a formula that contains `î`, `ï`, `í` or `ì` shows `undefined` in place of the source.
- Characters beyond U+FFFF, such as 𝑸, are cut in half in some error messages.

**WebAssembly is not free.** The module is 300 kB compressed against KaTeX's 76 kB, and half as fast as the native program. For one formula on a page, KaTeX is the better choice. For thousands, or on a server, it is not.

**Blood, six days after its release:** a clean optimised build of this program takes 16 seconds, a check well under one, and the compiler's messages were almost always right. What I ran into: private methods can only be called from their own file, a view into a constant cannot be returned, and WebAssembly modules get a 1 MB stack that deeply nested formulas overflow ([`capi/wasm-ld.sh`](capi/wasm-ld.sh) raises it).

## Differences

- Formulas may nest about 40 to 250 levels deep, depending on the command; then there is an error. KaTeX goes several times deeper, until JavaScript's stack overflows.
- A macro that doubles its argument again and again gets an error. KaTeX fills the memory. (Text from strangers still deserves a time limit, as with KaTeX.)
- Characters that KaTeX cuts in half in error messages stay whole.
- `trust` and `strict` take no functions, only values, and macros only text. `\message` and `\show` print nothing. There is no `globalGroup`: macros defined with `\gdef` do not outlive their formula. KaTeX's extensions (mhchem, auto-render and so on) are not included.
- `--lines` and `--null` write a space for a separator inside a result, so that results can be told apart.

## Build and test

You need [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26) and Clang 16 or later; for WebAssembly also `wasm-ld`.

```sh
./build.sh             # bin/hematex and bin/hematex.wasm
blood test hematex     # the small tests
```

`tools/check.sh` needs a KaTeX v0.19.4 checkout, the npm package and a file of formulas. The tables in [`hematex/tables.blood`](hematex/tables.blood) are generated from KaTeX's source by [`tools/gen.sh`](tools/gen.sh). The scripts in `tools/` are JavaScript, because KaTeX is; everything that renders is Blood.

## Licence

MIT, like KaTeX. HemaTeX is a port: it follows KaTeX's source closely and contains its data, so [KaTeX's copyright notice](LICENSE) applies as well. The stretchy shapes and the fonts are under the [SIL Open Font License](OFL.txt). HemaTeX is not affiliated with the KaTeX project. The trailer was made with [Bloodshot](https://github.com/anomalyco/bloodshot); [its source](film/main.blood) is here too.

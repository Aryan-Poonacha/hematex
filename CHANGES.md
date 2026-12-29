KaTeX without JavaScript, for sites and Python.

**New**
- `hematex html public/` renders the maths of finished pages in place: Pandoc, Quarto, Sphinx, Zola, MkDocs, or plain `\(..\)`.
- A Python package with a Sphinx extension and an MkDocs plugin. Install: `pip install --no-index --find-links https://github.com/Aryan-Poonacha/hematex/releases/expanded_assets/v0.2.0 hematex`
- Programs for Linux (x86-64, ARM), macOS (Apple silicon) and Windows, and a C library.

**Fixed**
- **Security:** `hematex.js` took any truthy `trust` as yes, even a function that says no. It now refuses what it does not support, and takes all the other options, which it used to ignore.
- The Linux program of 0.1.0 did not start on Ubuntu 22.04 and needed AVX2. It is now static and runs on nearly any x86-64 processor.
- **Security:** a short formula whose macro doubles its argument used up all memory. It now gets an error.
- With `strict` and `throwOnError: false`, some error messages ended in two wrong characters.
- `--lines`: a line that is not UTF-8 no longer stops the others, a root no longer spreads over several lines, Windows line endings are taken off, and a mistake sets the exit status.
- `-m` wins over `-f`, and `--format=html`, `-dt` and `-V` work, as in KaTeX's command.
- Lengths above 100,000,000,000 em are rounded like KaTeX's.

**Changed**
- WebAssembly: `load` gives `{render}`, and the module takes KaTeX's options as text.
- The demo keeps its formula in the address, so that you can share it.

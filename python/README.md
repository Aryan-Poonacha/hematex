# HemaTeX for Python

KaTeX without JavaScript. TeX maths in, HTML and MathML out: the same bytes as KaTeX 0.19.4, with no Node.js, no browser engine and no dependencies.

```python
import hematex

hematex.render(r"\frac{1}{2}", display=True)
hematex.render(r"x \in \RR", macros={r"\RR": r"\mathbb{R}"}, output="mathml")
```

**Sphinx**, in `conf.py`:

```python
extensions = ["hematex.sphinx"]   # in place of sphinxcontrib.katex or sphinx.ext.mathjax
hematex_options = {"macros": {r"\RR": r"\mathbb{R}"}}
```

**MkDocs**, in `mkdocs.yml`:

```yaml
plugins: [search, hematex]
markdown_extensions:
  - pymdownx.arithmatex: {generic: true}
```

**Any other site**, after it is built (Pandoc, Quarto, Zola, Jekyll, Jupyter):

```sh
hematex html public/
```

Pages need KaTeX's stylesheet **of version 0.19.4**: its classes had other names before. All three link it from jsDelivr. To host it yourself set `hematex_css`, the plugin's `css`, or `--css`, and update a copy that your site already has.

Wheels: Linux (glibc 2.34 or later) on x86-64 and ARM, macOS on Apple silicon, Windows on x86-64. The [project page](https://github.com/Aryan-Poonacha/hematex) has the tests, the differences from KaTeX and the source, which is written in [Blood](https://blood-lang.org).

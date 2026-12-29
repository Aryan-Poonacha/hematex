"""KaTeX's output without JavaScript: TeX maths to HTML and MathML, the same bytes as KaTeX 0.19.4."""
import ctypes
import os
import sys

__version__ = "0.2.1"
KATEX_VERSION = "0.19.4"
CSS = f"https://cdn.jsdelivr.net/npm/katex@{KATEX_VERSION}/dist/katex.min.css"

_name = {"win32": "hematex.dll", "darwin": "libhematex.dylib"}.get(sys.platform, "libhematex.so")
_lib = ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)), _name))
for _f in (_lib.hematex_render, _lib.hematex_page):
    _f.argtypes = [ctypes.c_char_p, ctypes.c_size_t] * 3
    _f.restype = ctypes.c_uint32


class ParseError(ValueError):
    """The formula has a mistake. The message is KaTeX's."""


def _text(value):
    return str(value).lower() if isinstance(value, bool) else str(value)


def _call(function, source, options):
    source = source.encode()
    options = "\0".join(f"{k}={v}" for k, v in options).encode()
    size = 65536 + 4 * len(source)
    while True:
        out = ctypes.create_string_buffer(size)
        n = function(source, len(source), options, len(options), out, size)
        if n == 0:
            raise RuntimeError("HemaTeX failed; please report the formula")
        if n <= size:
            break
        size = n
    text = out.raw[1:n].decode()
    if out.raw[0] == 1:
        raise ParseError(text)
    if out.raw[0] == 2:
        raise ValueError(text)
    return text


def _options(display, macros, options):
    yield "displayMode", _text(display)
    for name, body in (macros or {}).items():
        yield "macro", f"{name}:{body}"
    for name, value in options.items():
        yield name, _text(value)


def render(tex, display=False, macros=None, **options):
    r"""Render one formula: ``render(r"\frac{1}{2}", display=True)``.

    ``macros`` is a dict such as ``{r"\RR": r"\mathbb{R}"}``. The other options have KaTeX's names
    (https://katex.org/docs/options): ``output``, ``throwOnError``, ``errorColor``, ``trust``, ``strict``,
    ``leqno``, ``fleqn``, ``maxSize``, ``maxExpand``, ``minRuleThickness`` and ``colorIsTextColor``.
    """
    return _call(_lib.hematex_render, tex, _options(display, macros, options))


def render_page(html, dollars=False, css=CSS, macros=None, **options):
    r"""Render the maths in a finished HTML page and return ``(page, mistakes)``.

    Takes ``\(..\)``, ``\[..\]``, ``$$..$$`` and what Pandoc, Sphinx, Quarto, Zola and MkDocs mark as maths.
    ``dollars`` also takes ``$..$``. A formula with a mistake stays as it was.
    """
    def pairs():
        yield from _options(False, macros, options)
        yield "dollars", _text(dollars)
        yield "css", css or ""
    page, *mistakes = _call(_lib.hematex_page, html, pairs()).split("\0")
    return page, mistakes

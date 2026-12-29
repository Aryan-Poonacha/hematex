"""Sphinx extension: ``extensions = ["hematex.sphinx"]``. Maths is rendered at build time, without Node.js.

``hematex_options`` in conf.py is a dict of KaTeX's options, such as ``{"macros": {r"\\RR": r"\\mathbb{R}"}}``.
"""
from docutils import nodes
from sphinx.util import logging
from sphinx.util.math import get_node_equation_number

import hematex

_log = logging.getLogger(__name__)


def _render(self, node, display):
    options = {"throwOnError": False, **self.config.hematex_options}
    try:
        hematex.render(node.astext(), display, **{**options, "throwOnError": True})
    except hematex.ParseError as error:
        _log.warning("%s", error, location=node, type="hematex")
    return hematex.render(node.astext(), display, **options)


def _inline(self, node):
    self.body.append(self.starttag(node, "span", "", CLASS="math"))
    self.body.append(_render(self, node, False) + "</span>")
    raise nodes.SkipNode


def _block(self, node):
    self.body.append(self.starttag(node, "div", CLASS="math"))
    if node["number"]:
        self.body.append(f'<span class="eqno">({get_node_equation_number(self, node)})')
        self.add_permalink_ref(node, "Link to this equation")
        self.body.append("</span>")
    self.body.append(_render(self, node, True) + "</div>\n")
    raise nodes.SkipNode


def _add_style(app):
    if app.config.hematex_css:
        app.add_css_file(app.config.hematex_css)


def setup(app):
    app.add_html_math_renderer("hematex", (_inline, None), (_block, None))
    app.add_config_value("hematex_options", {}, "html")
    app.add_config_value("hematex_css", hematex.CSS, "html")
    app.connect("builder-inited", _add_style)
    return {"version": hematex.__version__, "parallel_read_safe": True, "parallel_write_safe": True}

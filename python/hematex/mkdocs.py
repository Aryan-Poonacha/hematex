"""MkDocs plugin: ``plugins: [hematex]``, with ``pymdownx.arithmatex: {generic: true}``."""
import logging

from mkdocs.config import config_options
from mkdocs.plugins import BasePlugin

import hematex

_log = logging.getLogger("mkdocs.plugins.hematex")


class HematexPlugin(BasePlugin):
    config_scheme = (
        ("dollars", config_options.Type(bool, default=False)),
        ("css", config_options.Type(str, default=hematex.CSS)),
        ("options", config_options.Type(dict, default={})),
    )

    def on_post_page(self, output, page, config):
        output, mistakes = hematex.render_page(output, self.config["dollars"], self.config["css"], **self.config["options"])
        for mistake in mistakes:
            _log.warning("%s: %s", page.file.src_uri, mistake)
        return output

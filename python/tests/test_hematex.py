"""Tests of the installed package: python tests/test_hematex.py"""
import os
import subprocess
import sys
import tempfile
import threading
import unittest

import hematex


class Render(unittest.TestCase):
    def test_options(self):
        self.assertIn('<mi mathvariant="double-struck">R</mi>', hematex.render(r"\RR", macros={r"\RR": r"\mathbb{R}"}, output="mathml"))
        self.assertTrue(hematex.render("x", True).startswith('<span class="katex-display">'))
        self.assertNotIn("<a ", hematex.render(r"\href{https://e.com}{x}"))
        self.assertIn("<a ", hematex.render(r"\href{https://e.com}{x}", trust=True))

    def test_mistakes(self):
        with self.assertRaisesRegex(hematex.ParseError, "Undefined control sequence"):
            hematex.render(r"\nope")
        with self.assertRaisesRegex(ValueError, "no option 'nope'"):
            hematex.render("x", nope=True)
        self.assertIn("#cc0000", hematex.render(r"\nope", throwOnError=False))
        self.assertIn("katex-error", hematex.render(r"\frac", throwOnError=False))

    def test_hostile_input(self):
        # Each platform and thread has another size of stack.
        for formula in ("{" * 100000, r"\left(" * 100000, r"\begin{matrix}" * 5000, r"\boxed{" * 5000, r"\def\a#1{\a{#1#1}}\a x"):
            seen = []
            def attempt():
                try:
                    hematex.render(formula)
                except hematex.ParseError as error:
                    seen.append(str(error))
            attempt()
            thread = threading.Thread(target=attempt)
            thread.start()
            thread.join()
            self.assertEqual(len(seen), 2)
            done = subprocess.run([sys.executable, "-m", "hematex"], input=formula.encode(), capture_output=True)
            self.assertEqual(done.returncode, 1, done.stderr[-300:])

    def test_large_result(self):
        self.assertGreater(len(hematex.render("x+" * 5000 + "x")), 500000)

    def test_page(self):
        page, mistakes = hematex.render_page(r"<head></head><p>\(x\) costs $5, \(\nope\)</p>")
        self.assertIn(hematex.CSS, page)
        self.assertTrue(page.endswith(r" costs $5, \(\nope\)</p>"))
        self.assertEqual(len(mistakes), 1)

    def test_command(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "a.html")
            with open(path, "w", encoding="utf8") as f:
                f.write(r"\(é\)")
            subprocess.run([sys.executable, "-m", "hematex", "html", "-q", folder], check=True)
            with open(path, encoding="utf8") as f:
                self.assertIn("katex-html", f.read())


class Sites(unittest.TestCase):
    def build(self, files, command):
        with tempfile.TemporaryDirectory() as folder:
            for name, text in files.items():
                os.makedirs(os.path.dirname(os.path.join(folder, name)), exist_ok=True)
                with open(os.path.join(folder, name), "w", encoding="utf8") as f:
                    f.write(text)
            done = subprocess.run([sys.executable, "-m", *command], cwd=folder, capture_output=True, text=True, encoding="utf8")
            self.assertEqual(done.returncode, 0, done.stderr)
            with open(os.path.join(folder, "out", "index.html"), encoding="utf8") as f:
                return f.read(), done.stderr

    def test_sphinx(self):
        html, log = self.build({
            "src/conf.py": 'extensions = ["hematex.sphinx"]\nhematex_options = {"macros": {r"\\RR": r"\\mathbb{R}"}}\n',
            "src/index.rst": "T\n=\n\n:math:`x \\in \\RR`\n\n.. math:: \\frac{1}{2}\n   :label: half\n\nSee :eq:`half`. Wrong: :math:`\\nope`\n",
        }, ["sphinx", "-q", "-j", "2", "src", "out"])
        self.assertEqual(html.count('class="katex"'), 3)
        self.assertIn('class="eqno">(1)', html)
        self.assertIn("#cc0000", html)
        self.assertIn("katex.min.css", html)
        self.assertIn("Undefined control sequence", log)

    def test_mkdocs(self):
        html, _ = self.build({
            "mkdocs.yml": "site_name: T\nsite_dir: out\nplugins: [hematex]\nmarkdown_extensions:\n  - pymdownx.arithmatex: {generic: true}\n",
            "docs/index.md": "# T\n\nInline $a<b$ costs \\$5.\n\n$$\n\\frac{1}{2}\n$$\n\n`$code$`\n",
        }, ["mkdocs", "build", "-q"])
        self.assertEqual(html.count('class="katex"'), 2)
        self.assertIn("$code$", html)


if __name__ == "__main__":
    unittest.main()

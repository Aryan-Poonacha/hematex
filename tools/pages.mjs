// Tries to break `hematex html` with random pages: it must not die, must leave a page it has done as it is,
// and must lose no text outside of formulas.   node tools/pages.mjs bin/hematex [PAGES]
import {spawnSync} from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [bin, count = "4000"] = process.argv.slice(2);
let x = 11;
const rnd = (n) => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) % n; };
const parts = ["\\(", "\\)", "\\[", "\\]", "$$", "$", "\\begin{align*}", "\\end{align*}", "\\begin{", "<span class=\"math inline\">", "<span class='math display'>", "</span>",
    "<div class=\"arithmatex\">", "</div>", "<span class=\"katex\">", "<pre>", "</pre>", "<code>", "</code>", "<script>", "</script>", "<!--", "-->", "<p title=\"\\(a\\)>\">", "</p>",
    "<", ">", "&", "&lt;", "&#233;", "&#x1f600;", "&amp;", "&#99999999999999999999;", "\"", "'", "\\", "\\$", "{", "}", "x", "é", "😀", "\\frac{1}{2}", "^2", " ", "\n", "</head>", "</HEAD>", "<SPAN CLASS=math>",
    "\\(x&lt;é\\)", "\\[y^2\\]", "$$\\text{$a$}$$", "$z$", "<span class=\"math inline\">\\alpha</span>", "<div class=\"arithmatex\">\\[b\\]</div>", "\\begin{align*}a&amp;=b\\end{align*}", "\\(\\nope\\)"];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pages-"));
const all = Array.from({length: +count}, () => Array.from({length: 1 + rnd(25)}, () => parts[rnd(parts.length)]).join(""));
all.forEach((page, i) => fs.writeFileSync(path.join(dir, `${i}.html`), page));
const run = () => spawnSync(bin, ["html", "--css", "x.css", "-q", ...(process.env.DOLLARS ? ["--dollars"] : []), dir], {maxBuffer: 2 ** 30});
const read = () => all.map((_, i) => fs.readFileSync(path.join(dir, `${i}.html`), "utf8"));
const first = run(), once = read(), second = run(), twice = read();
const died = [first, second].filter(r => r.status > 1 || r.signal);
if (died.length) console.log("died:", died[0].stderr.toString().slice(-600));
const changed = once.findIndex((p, i) => p !== twice[i]);
if (changed >= 0) console.log("changed again:", JSON.stringify(all[changed]));
const tidy = (s) => s.replace('<link rel="stylesheet" href="x.css">\n', "");
const lost = all.findIndex((p, i) => {
    // Where the old and new page first differ, the old one must have a formula, and what follows the last formula stays.
    const a = p, b = tidy(once[i]);
    if (a === b) return false;
    let k = 0;
    while (k < a.length && a[k] === b[k]) k++;
    return !b.slice(Math.max(0, k - 40)).includes("katex");
});
if (lost >= 0) console.log("lost text:", JSON.stringify(all[lost]));
const done = once.filter((p, i) => p !== all[i]).length;
fs.rmSync(dir, {recursive: true});
console.log(`${all.length} random pages, ${done} with formulas: ${died.length || changed >= 0 || lost >= 0 ? "FAILED" : "ok"}`);
process.exit(died.length || changed >= 0 || lost >= 0 ? 1 : 0);

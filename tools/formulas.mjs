// Writes formulas for tools/compare.mjs, separated by NUL bytes.
//   node tools/formulas.mjs suite PATH/TO/KaTeX > suite.txt      every string in KaTeX's own tests and documentation
//   node tools/formulas.mjs fuzz PATH/TO/dump.cjs SEED COUNT     random formulas from every command, symbol and environment
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";

const [mode, where, seed, count] = process.argv.slice(2);
const out = new Set();
// \char0 puts a NUL into the output, where it would look like the end of the formula.
const add = (s) => { if (!s.includes("\0") && s.isWellFormed() && !/char\s*\{?\s*["']?0/.test(s)) out.add(s); };

function suite() {
    const files = ["test/katex-spec.ts", "test/errors-spec.ts", "test/mathml-spec.ts", "test/unicode-spec.ts", "test/dup-spec.ts",
        "test/screenshotter/ss_data.yaml", "docs/supported.md", "docs/support_table.md"];
    for (const f of files) {
        const t = fs.readFileSync(path.join(where, f), "utf8");
        for (const m of t.matchAll(/`([^`]*)`/g)) add(m[1]);
        for (const m of t.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)) {
            const raw = m[1] ?? m[2];
            add(raw);
            try { add(JSON.parse(`"${raw.replace(/\\'/g, "'")}"`)); } catch { /* not a JSON string either */ }
        }
        for (const m of t.matchAll(/\$([^$\n]+)\$/g)) add(m[1]);
        if (!f.endsWith("yaml")) continue;
        for (const l of t.split("\n")) { const m = l.match(/^\s*\w+:\s*(.*)$/); if (m) add(m[1]); }
    }
}

function fuzz() {
    const d = createRequire(import.meta.url)(path.resolve(where));
    let x = +seed || 1;
    const rnd = (n) => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) % n; };
    const pick = (a) => a[rnd(a.length)];
    const many = (n, f) => Array.from({length: n}, f);
    const fns = Object.keys(d._functions).filter(f => !f.startsWith("\\\\") || f === "\\\\");
    const macros = Object.keys(d._macros), envs = Object.keys(d._environments);
    const sm = Object.keys(d.symbols.math), st = Object.keys(d.symbols.text);
    const simple = [..."abcxyzfgABCXYZ0123456789+-*/=<>()[]|,.;:!?'@\"`~"];
    const accents = ["\u0301", "\u0308", "\u0302", "\u030a", "\u0327", "\u0330"];
    const odd = [..."éîÅßЖщ漢한\u0905₂²⁺ₐᵦ𝐀𝔸𝒜𝔞𝟘𝟗😀∑∫≠…€\u00a0ıÐþ∉⟨⌈ﬀệά"];
    const colors = ["red", "#abc", "#a1b2c3", "a1b2c3", "blue", "#12345678", "nope!", "#ab"];
    const units = ["pt", "mm", "cm", "in", "bp", "pc", "dd", "cc", "nd", "nc", "sp", "px", "ex", "em", "mu", "xx"];
    const size = () => pick(["", "-", "+", "- "]) + pick(["1", "0", ".5", "2.25", "10", "0.123456", "3."]) + pick(["", " "]) + pick(units);
    const delims = ["(", ")", "[", "]", "\\{", "\\}", "|", "\\|", "\\vert", "\\Vert", "\\langle", "\\rangle", "<", ">", "\\lfloor",
        "\\rceil", "\\lceil", "\\lgroup", "\\rmoustache", "\\uparrow", "\\Updownarrow", "\\downarrow", "/", "\\backslash", ".", "\\lbrace", "⟨", "⟯", "x"];
    const seq = (n, k, m) => many(1 + rnd(n), () => atom(k, m)).join(pick(["", "", " "]));
    const group = (k, m) => rnd(6) ? `{${seq(3, k, m)}}` : pick(simple);

    function array(k, m) {
        const e = pick(envs), rows = 1 + rnd(3), cols = 1 + rnd(3);
        const arg = {
            array: `{${pick(["c", "lr", "c|c", "|l:r|", "||c", "ccc", "x", "{c}"])}}`, darray: "{rl}",
            subarray: `{${pick(["c", "l", "r", "cc"])}}`, alignat: "{2}", "alignat*": "{1}", alignedat: "{2}",
        }[e] ?? "";
        const line = () => rnd(6) ? "" : pick(["\\hline", "\\hline\\hline", "\\hdashline"]);
        const arrow = () => pick(["@>a>b>", "@<<<", "@VVbV", "@AAA", "@=", "@|", "@.", "@>{x}>>"]);
        const cell = () => e === "CD" && rnd(2) ? arrow() : rnd(5) ? seq(2, k - 1, m) : "";
        const tag = () => rnd(9) ? "" : pick(["\\tag{1}", "\\tag*{x}", "\\nonumber", "\\notag"]);
        const body = many(rows, () => line() + many(cols, cell).join(e === "CD" ? " " : "&") + tag())
            .join(pick(["\\\\", "\\\\", "\\cr", "\\\\[" + size() + "]"]));
        const side = e.endsWith("*") && e.includes("matrix") && rnd(2) ? `[${pick([..."lcrx"])}]` : "";
        return `\\begin{${e}}${side}${arg}${body}${pick(["", "", "\\\\", "\\\\\\hline"])}\\end{${e}}`;
    }

    const definitions = [
        (k) => `\\def\\foo#1{${seq(2, k)}#1}\\foo{${seq(1, k)}}`, (k) => `\\newcommand{\\baz}[2]{#2#1}\\baz{a}${group(k)}`,
        (k) => `{\\gdef\\q{${seq(1, k)}}}\\q\\q`, () => `\\let\\w=${pick(fns)}\\w{x}{y}`, () => "\\def\\p(#1,#2){\\frac{#1}{#2}}\\p(a,b)",
        () => "\\edef\\e{\\noexpand\\alpha\\pi}\\e", () => "\\global\\long\\def\\g{z}\\g", () => "\\futurelet\\nx\\relax x\\nx",
        () => "\\Braket{a|b||c}", (k) => `\\Set{${seq(2, k)}|x|y}`, () => "\\set{x|y}",
        () => `\\expandafter\\${pick(["frac", "sqrt", "text"])}\\pi{x}`,
        (k) => `\\renewcommand\\arraystretch{${pick(["1.5", "0.7", "x", "-1"])}}${array(k)}`,
        () => `\\char${pick(["`a", "\"41", "'101", "65", "\"1F600", "`\\%"])} `,
    ];

    function args(f, k, m) {
        const s = d._functions[f], n = s.numOptionalArgs ?? 0, fence = ["\\left", "\\right", "\\middle"].includes(f);
        const make = {
            color: () => pick(colors), size, url: () => pick(["https://a.b/c_d%e~f", "x.png", "javascript:a", "a&#58;b", "\\%\\#"]),
            raw: () => pick(["a", "a b", "a=b,c=d{,}e", "width=2em,height=1cm,totalheight=3em,alt=q", "color:red",
                "\"", "<", "' > &", "\\>", "a\"b=<i>&'c", "x<y=1", "x y=1", "a/b=c", "=", "url(\"a\")"]),
            text: () => seq(3, k - 1, "t"), hbox: () => seq(2, k - 1, "t"),
            primitive: () => /big/i.test(f) ? pick(delims) : seq(1, k - 1, m),
        };
        let r = "";
        for (let i = 0; i < n + s.numArgs; i++) {
            const type = s.argTypes?.[i];
            if (i < n && rnd(2)) continue;
            const v = fence ? pick(delims) : make[type] ? make[type]() : seq(2, k - 1, m);
            r += i < n ? `[${v}]` : fence || (type === "primitive" && rnd(2)) ? " " + v : `{${v}}`;
        }
        return r;
    }

    const script = (k, m) => pick([
        () => "^" + group(k - 1, m), () => "_" + group(k - 1, m), () => `^${group(k - 1, m)}_${group(k - 1, m)}`,
        () => "'", () => "''^2", () => "\\limits_a^" + group(k - 1), () => "\\nolimits^b",
    ])();
    const maybe = (n, k, m) => rnd(n) || m ? "" : script(k, m);

    function atom(k, m) {
        if (k <= 0) return pick(simple);
        const r = rnd(100);
        if (r < 22) return pick(simple) + maybe(3, k, m);
        if (r < 40) { const s = pick(m ? st : sm); return s + (/^\\[a-zA-Z]+$/.test(s) ? " " : "") + maybe(4, k, m); }
        if (r < 62) {
            const f = pick(fns);
            if (["\\begin", "\\end", "\\verb", "$", "\\("].includes(f)) return "\\verb|a ~b|";
            return f + args(f, k, m) + " " + maybe(3, k, m);
        }
        if (r < 68) { const f = pick(macros); return f + (/[a-zA-Z]$/.test(f) ? " " : "") + (rnd(2) ? group(k - 1, m) : ""); }
        if (r < 73) return pick(odd) + (rnd(4) ? "" : pick(accents)) + maybe(3, k, m);
        if (r < 78) {
            const middle = rnd(3) ? "" : `\\middle${pick(delims)} ${seq(1, k - 1, m)}`;
            return `\\left${pick(delims)}${seq(2, k - 1, m)}${middle}\\right${pick(delims)}`;
        }
        if (r < 83) return array(k, m);
        if (r < 86) return pick(definitions)(k - 1);
        if (r < 89) return `{${seq(2, k - 1, m)}${pick(["\\over", "\\atop", "\\choose", `\\above{${size()}}`, "\\brace"])} ${seq(2, k - 1, m)}}`;
        if (r < 92) return `\\text{${seq(3, k - 1, "t")}$${seq(2, k - 1)}$}`;
        if (r < 94) return pick(["\\not", "\\mathchoice{a}{b}{c}{d}", "\\operatorname*{ar g-*}", "\\operatorname{a\\,b}", "\\tag{q}", "\\\\",
            "\\%", "%c\n", "\\kern" + size(), "\\hskip 1em", `\\rule{1em}{${size()}}`, "\\begingroup x\\endgroup", "---", "``a''", "\\dots", "1.2,3", "{,}"]);
        return group(k, m) + maybe(1, k, m);
    }
    for (let i = 0; i < +count; i++) add(seq(4, 1 + rnd(4)));
}

if (mode === "suite") suite(); else fuzz();
process.stdout.write([...out].join("\0") + "\0");

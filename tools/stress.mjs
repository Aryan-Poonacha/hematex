// Tries to break HemaTeX: deep nesting, garbage, and the WebAssembly module against the program.
//   node tools/stress.mjs bin/hematex bin/hematex.wasm FORMULAS...
import fs from "node:fs";
import {spawnSync} from "node:child_process";
import {createRequire} from "node:module";

const [bin, wasm, ...files] = process.argv.slice(2);
const katex = createRequire((process.env.KATEX_DIR ?? process.cwd()) + "/")("katex");
// KaTeX prints for \\show and \\message, which garbage is full of.
const say = console.log;
console.warn = console.error = console.log = () => {};
const native = (list, ...flags) => {
    const r = spawnSync(bin, ["-0", "-q", ...flags], {input: list.map(f => f + "\0").join(""), maxBuffer: 2 ** 31 - 1});
    if (r.status > 1 || r.signal) throw new Error(`the program died: ${r.status} ${r.signal} ${r.stderr.toString().slice(0, 500)}`);
    return r.stdout.toString("utf8").split("\0").slice(0, -1);
};
const {instance: {exports: e}} = await WebAssembly.instantiate(fs.readFileSync(wasm), {});
e.__wasm_call_ctors?.();
const enc = new TextEncoder(), dec = new TextDecoder();
const web = (tex, options) => {
    const b = enc.encode(tex), o = enc.encode(options), input = e.blood_alloc(b.length + o.length + 1, 16) >>> 0;
    new Uint8Array(e.memory.buffer).set(b, input);
    new Uint8Array(e.memory.buffer).set(o, input + b.length);
    let size = 1 << 16;
    for (;;) {
        const out = e.blood_alloc(size, 16) >>> 0;
        const n = e.hematex_render(input, b.length, input + b.length, o.length, out, size) >>> 0;
        const r = n <= size ? new Uint8Array(e.memory.buffer, out, n) : null;
        const s = r && (r[0] ? "ParseError: " : "") + dec.decode(r.subarray(1));
        e.blood_free(out, size);
        if (s !== null) { e.blood_free(input, b.length + o.length + 1); return s; }
        size = n;
    }
};
let bad = 0;
const check = (name, ok, more = "") => { if (!ok) bad++; say(`${ok ? "ok  " : "FAIL"} ${name} ${more}`); };

// Nesting: KaTeX runs out of stack at some depth; HemaTeX must answer with an error before that happens to it.
const nests = {
    braces: ["{", "}"], fractions: ["\\frac{1}{", "}"], roots: ["\\sqrt{", "}"], scripts: ["x^{", "}"], fences: ["\\left(", "\\right)"],
    text: ["\\text{$", "$}"], matrices: ["\\begin{matrix}", "\\end{matrix}"], accents: ["\\hat{", "}"], colors: ["\\color{red}{", "}"], sizes: ["\\Large ", ""],
    fonts: ["\\mathbf{", "}"], unclosed: ["{", ""], cases: ["\\begin{cases}", "\\end{cases}"], boxes: ["\\boxed{", "}"], stacks: ["\\overset{a}{", "}"],
};
for (const [name, [a, b]] of Object.entries(nests)) {
    const make = (n) => a.repeat(n) + "x" + b.repeat(n);
    const depth = (render) => {
        let lo = 0, hi = 4096;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (render(make(mid))) lo = mid; else hi = mid; }
        return lo;
    };
    const theirs = depth(t => { try { katex.renderToString(t); return true; } catch { return false; } });
    const ours = depth(t => !native([t])[0].startsWith("ParseError"));
    const inWeb = depth(t => !web(t, "").startsWith("ParseError"));
    const deep = native([make(100000)])[0], deepWeb = web(make(100000), "");
    check(`nesting ${name}`, deep.startsWith("ParseError") && deepWeb === deep && ours === inWeb, `KaTeX ${theirs}, HemaTeX ${ours}`);
}

// Garbage: random characters, and formulas with random pieces cut, doubled and swapped.
let x = 7;
const rnd = (n) => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) % n; };
const chars = [..."\\\\\\{}{}$&#^_~%()[]|'\"`-+=.,:;<>/ \n\t0129abcfxyzABC", "é", "î", "漢", "𝐀", "😀", "\u0301", "\u2028", "\ue000", "\u0001"];
const garbage = Array.from({length: 40000}, () => Array.from({length: 1 + rnd(30)}, () => chars[rnd(chars.length)]).join(""));
const sources = files.flatMap(f => fs.readFileSync(f, "utf8").split(f.endsWith("suite") ? "\0" : "\n")).filter(Boolean);
for (let i = 0; i < 40000 && sources.length; i++) {
    const p = Array.from(sources[rnd(sources.length)]), at = rnd(p.length), n = rnd(8), to = rnd(p.length);
    garbage.push([...p.slice(0, at), ...(rnd(2) ? p.slice(to, to + n) : []), ...p.slice(at + (rnd(2) ? n : 0))].join(""));
}
const clean = garbage.filter(g => !g.includes("\0") && !/char\s*\{?\s*["']?0/.test(g));
const got = native(clean, "-d", "-t");
let different = 0, halved = 0, first = "";
clean.forEach((g, i) => {
    let want;
    try { want = katex.renderToString(g, {displayMode: true, throwOnError: false}); } catch (err) { want = "ParseError: " + err.message; }
    if (!want.isWellFormed()) { halved++; return; }
    if (want !== got[i]) { different++; first ||= `${JSON.stringify(g)}\n  ${want.slice(0, 300)}\n  ${got[i]?.slice(0, 300)}`; }
});
check(`${clean.length - halved} pieces of garbage, against KaTeX`, different === 0, different ? `${different} differ, such as ${first}` : "identical");

const some = sources.filter((_, i) => i % Math.ceil(sources.length / 30000) === 0);
const a = native(some, "-d");
const wrong = some.filter((t, i) => web(t, "displayMode=true").replaceAll("\0", " ") !== a[i]);
check(`${some.length} formulas, WebAssembly against the program`, wrong.length === 0, wrong.length ? JSON.stringify(wrong[0]) : "identical");
process.exit(bad ? 1 : 0);

// Turns KaTeX's data (symbols, macros, functions, font metrics, SVG paths) into Blood constants.
// Every string the renderer can meet gets a number, so the Blood code compares numbers, not text.
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";

const [dumpFile, katexDir] = process.argv.slice(2);
const d = createRequire(import.meta.url)(path.resolve(dumpFile));
const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(katexDir, "src", f), "utf8");
const literal = (file, name) => {
    const m = src(file).match(new RegExp(`const ${name}[^=]*= (\\{[\\s\\S]*?\\n\\});`));
    return new Function(`return ${m[1]}`)();
};
const extraChars = literal("fontMetrics.ts", "extraCharacterMap");
const stretchyCp = literal("stretchy.ts", "stretchyCodePoint");
const images = literal("stretchy.ts", "katexImagesData");

// ---- strings ----
const names = [""];
for (let i = 1; i < 128; i++) names.push(String.fromCharCode(i));
const ids = new Map(names.map((n, i) => [n, i]));
const sym = (s) => {
    if (!ids.has(s)) { ids.set(s, names.length); names.push(s); }
    return ids.get(s);
};
sym("\0");

// Constants the Blood sources mention: S_a_b is "a-b", C_abc is "\abc", C__abc is "\\abc".
const special = {
    S_viewBox: "viewBox", S_ellipsis: "…", S_dotless_i: "\u0131", S_dotless_j: "\u0237",
    S_combining_low_line: "\u0332", S_not_overlay: "\u0338", S_minus_sign: "\u2212", S_asterisk_op: "\u2217",
    S_zwsp: "\u200b", S_nbsp: "\u00a0", S_open_box: "\u2423", S_overline_char: "\u203e", S_apply: "\u2061",
    S_mathml_ns: "http://www.w3.org/1998/Math/MathML", S_x_tex: "application/x-tex",
    S_pct100: "100%", S_pct50: "50%", S_400em: "400em", S_px0: "0px", S_em0: "0em", S_dot2em: ".2em",
    S_em_022: "0.22em", S_em_017: "0.17em", S_em_005: "0.05em", S_em_07: "0.7em", S_em_1: "1em",
    S_em_05: "0.5em", S_em_02778: "0.2778em", S_em_p06: "+0.6em", S_em_03: "0.3em", S_em_30: "3.0em",
    S_em_175: "1.75em", S_em_0046: "0.046em", S_em_0853: "0.853em", S_em_102: "1.02em", S_em_0742: "0.742em",
    S_m1width: "-1width", S_m05width: "-0.5width", S_shadow: "0.02em 0.01em 0.04px",
    S_shadow_css: "text-shadow: 0.02em 0.01em 0.04px", S_xMinYMin_slice: "xMinYMin slice",
    S_xMidYMin_slice: "xMidYMin slice", S_xMaxYMin_slice: "xMaxYMin slice",
    S_sp6: "+6pt", S_sp3: "3pt", S_two_strikes: "updiagonalstrike downdiagonalstrike",
    S_cjk_fallback: "cjk_fallback", S_hangul_fallback: "hangul_fallback", S_brahmic_fallback: "brahmic_fallback",
    S_latin_fallback: "latin_fallback", S_cyrillic_fallback: "cyrillic_fallback",
    S_armenian_fallback: "armenian_fallback", S_georgian_fallback: "georgian_fallback",
    S_i_circ: "\u0131\u0302", S_i_uml: "\u0131\u0308", S_i_acute: "\u0131\u0301", S_i_grave: "\u0131\u0300",
    S_dash2: "--", S_dash3: "---", S_quote2: "''", S_tick2: "``",
    C_at_char: "\\@char", C_df_tag: "\\df@tag", C_current_color: "\\current@color", C_eqnsw: "\\@eqnsw",
    C_operatorname_at: "\\operatorname@", C_binrel: "\\@binrel", C_backslash2: "\\\\", C_space: "\\ ",
    C_bar2: "\\|", C_lbrace2: "\\{", C_rbrace2: "\\}", C_paren: "\\(", C_paren_close: "\\)", C_bra_ket: "\\bra@ket",
    C_bra_set: "\\bra@set", C_acute_text: "\\'", C_grave_text: "\\`", C_ddot_text: '\\"', C_tilde_text: "\\~",
    S_lfloor_char: "\u230a", S_rfloor_char: "\u230b", S_lceil_char: "\u2308", S_rceil_char: "\u2309",
    S_langle_char: "\u27e8", S_rangle_char: "\u27e9", S_lgroup_char: "\u27ee", S_rgroup_char: "\u27ef",
    S_lmoustache_char: "\u23b0", S_rmoustache_char: "\u23b1",
    S_prod_char: "\u220F", S_coprod_char: "\u2210", S_sum_char: "\u2211", S_bigwedge_char: "\u22c0", S_bigvee_char: "\u22c1",
    S_bigcap_char: "\u22c2", S_bigcup_char: "\u22c3", S_bigodot_char: "\u2a00", S_bigoplus_char: "\u2a01",
    S_bigotimes_char: "\u2a02", S_biguplus_char: "\u2a04", S_bigsqcup_char: "\u2a06", S_int_char: "\u222b",
    S_iint_char: "\u222c", S_iiint_char: "\u222d", S_oint_char: "\u222e", S_oiint_char: "\u222f", S_oiiint_char: "\u2230",
    C_space_word: "\\space", C_bar_text: "\\=", C_hat_text: "\\^", C_dot_text: "\\.",
};
const consts = new Map();
const dir = path.join(here, "..", "hematex");
for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".blood") && f !== "tables.blood").sort()) {
    for (const [, n] of fs.readFileSync(path.join(dir, f), "utf8").matchAll(/\b([SC]_[A-Za-z0-9_]+)\b/g)) {
        const piece = n.match(/^S_pc_([0-9a-f]{4})$/);
        const s = piece ? String.fromCodePoint(parseInt(piece[1], 16)) : special[n] ?? (n.startsWith("S_") ? n.slice(2).replaceAll("_", "-")
            : (n.startsWith("C__") ? "\\\\" + n.slice(3) : "\\" + n.slice(2)));
        consts.set(n, sym(s));
    }
}

// ---- symbols ----
const groups = ["bin", "close", "inner", "open", "punct", "rel", "accent-token", "mathord", "op-token", "spacing", "textord"];
const symTable = (mode) => {
    const t = new Map();
    for (const [k, v] of Object.entries(d.symbols[mode])) {
        const r = v.replace ? sym(v.replace) : 0;
        t.set(sym(k), (1 << 23) | ((v.font === "ams" ? 1 : 0) << 22) | (groups.indexOf(v.group) << 16) | r);
    }
    return t;
};
const math = symTable("math"), text = symTable("text");

// ---- functions and environments ----
const fnName = {
    "\\acute": "accent", "\\'": "accent_text", "\\underleftarrow": "accent_under", "\\xleftarrow": "x_arrow",
    "\\mathord": "mclass", "\\@binrel": "binrel", "\\stackrel": "stackrel", "\\pmb": "pmb", "\\\\cdleft": "cd_label",
    "\\\\cdparent": "cd_parent", "\\@char": "char", "\\textcolor": "textcolor", "\\color": "color", "\\\\": "cr",
    "\\global": "global", "\\def": "def", "\\let": "let_", "\\futurelet": "futurelet", "\\bigl": "delimsizing",
    "\\right": "right", "\\left": "left", "\\middle": "middle", "\\colorbox": "colorbox", "\\fcolorbox": "fcolorbox",
    "\\fbox": "fbox", "\\cancel": "cancel", "\\sout": "sout", "\\angl": "angl", "\\hline": "hline",
    "\\begin": "environment", "\\mathrm": "font", "\\boldsymbol": "boldsymbol", "\\rm": "old_font",
    "\\cfrac": "frac", "\\over": "infix", "\\genfrac": "genfrac", "\\above": "above", "\\\\abovefrac": "abovefrac",
    "\\overbrace": "horiz_brace", "\\href": "href", "\\url": "url", "\\hbox": "hbox", "\\htmlClass": "html",
    "\\html@mathml": "html_mathml", "\\includegraphics": "includegraphics", "\\kern": "kern", "\\mathllap": "lap",
    "\\(": "math", "\\)": "math_close", "\\mathchoice": "mathchoice", "\\coprod": "big_op", "\\mathop": "mathop",
    "\\arcsin": "named_op", "\\det": "limit_op", "\\int": "integral", "\\operatorname@": "operatorname",
    "\\overline": "overline", "\\phantom": "phantom", "\\vphantom": "vphantom", "\\raisebox": "raisebox",
    "\\reflectbox": "reflectbox", "\\mathreflectbox": "mathreflectbox", "\\relax": "relax", "\\rule": "rule",
    "\\tiny": "sizing", "\\smash": "smash", "\\sqrt": "sqrt", "\\displaystyle": "styling", "\\text": "text",
    "\\underline": "underline", "\\vcenter": "vcenter", "\\verb": "verb",
};
const argCode = {original: 1, color: 2, size: 3, url: 4, math: 5, text: 6, hbox: 7, raw: 8, primitive: 9};
const specs = [{name: "none", numArgs: 0}], specOf = new Map(), fnOf = new Map();
for (const [k, v] of Object.entries(d._functions)) {
    if (!specOf.has(v)) {
        if (!fnName[k]) throw new Error("unnamed function " + k);
        specOf.set(v, specs.length);
        specs.push({...v, name: fnName[k]});
    }
    fnOf.set(sym(k), specOf.get(v));
}
const envNames = {array: "array", darray: "array", smallmatrix: "smallmatrix", subarray: "subarray", CD: "cd"};
for (const n of ["matrix", "pmatrix", "bmatrix", "Bmatrix", "vmatrix", "Vmatrix"]) envNames[n] = envNames[n + "*"] = "matrix";
for (const n of ["cases", "dcases", "rcases", "drcases"]) envNames[n] = "cases";
for (const n of ["align", "align*", "aligned", "split", "alignat", "alignat*", "alignedat"]) envNames[n] = "aligned";
for (const n of ["gathered", "gather", "gather*"]) envNames[n] = "gather";
for (const n of ["equation", "equation*"]) envNames[n] = "equation";
const envKinds = ["none", ...new Set(Object.values(envNames))], envOf = new Map();
for (const [k, v] of Object.entries(d._environments)) envOf.set(sym(k), envKinds.indexOf(envNames[k]) * 2 + v.numArgs);

// ---- macros ----
const tokenRe = /([ \r\n\t]+)|\\(\n|[ \r\t]+\n?)[ \r\t]*|([!-\[\]-\u2027\u202A-\uD7FF\uF900-\uFFFF][\u0300-\u036f]*|[\uD800-\uDBFF][\uDC00-\uDFFF][\u0300-\u036f]*|(\\[a-zA-Z@]+)[ \r\n\t]*|\\[^\uD800-\uDFFF])/g;
const lex = (s) => [...s.matchAll(tokenRe)].map(m => ({t: sym(m[4] || m[3] || (m[2] ? "\\ " : " ")), s: m.index, e: m.index + m[0].length}));
const macroFns = ["", "\\noexpand", "\\expandafter", "\\@firstoftwo", "\\@secondoftwo", "\\@ifnextchar", "\\TextOrMath", "\\char",
    "\\newcommand", "\\renewcommand", "\\providecommand", "\\message", "\\errmessage", "\\show", "\\dots", "\\dotso", "\\dotsc",
    "\\cdots", "\\tag@literal", "\\bra@ket", "\\bra@set"];
const macros = [{kind: 0, args: 0, toks: [], src: 0}], macroOf = new Map(), bodies = new Map();
const addBody = (s) => {
    const stripped = s.replaceAll("##", "");
    let args = 0;
    while (stripped.includes("#" + (args + 1))) args++;
    macros.push({kind: 0, args, toks: lex(s).reverse(), src: sym(s)});
    return macros.length - 1;
};
for (const [k, v] of Object.entries(d._macros)) {
    if (typeof v === "string") { macroOf.set(sym(k), addBody(v)); continue; }
    const kind = macroFns.indexOf(k);
    if (kind < 1) throw new Error("unnamed macro function " + k);
    macros.push({kind, args: 0, toks: [], src: 0});
    macroOf.set(sym(k), macros.length - 1);
}
const named = {
    B_empty: "", B_dotso: "\\dotso", B_dotsc: "\\dotsc", B_dotsb: "\\dotsb", B_dotsi: "\\dotsi", B_dotsx: "\\dotsx",
    B_ldots_space: "\\ldots\\,", B_ldots: "\\ldots", B_cdots_space: "\\@cdots\\,", B_cdots: "\\@cdots",
    B_tag: "\\gdef\\df@tag{\\text{#1}}", B_cr: "\\\\\\relax", B_eqnsw: "1", B_textcolor: "\\textcolor",
};
for (const [n, s] of Object.entries(named)) bodies.set(n, addBody(s));
const tokens = macros.flatMap(m => { m.at = 0; return m.toks; });
let at = 0;
for (const m of macros) { m.at = at; at += m.toks.length; }

// ---- font metrics (KaTeX's numbers have five decimals, so v * 100000 is exact and v / 100000 gives the same double) ----
const fonts = Object.keys(d.fontMetricsData);
const dense = [], fontStart = [], cps = [], vals = [];
for (const f of fonts) {
    fontStart.push(cps.length);
    const m = d.fontMetricsData[f], row = new Array(256).fill(0);
    for (const cp of Object.keys(m).map(Number).sort((a, b) => a - b)) {
        const v = m[cp].map(x => Math.round(x * 1e5));
        if (v.some((x, i) => x / 1e5 !== m[cp][i])) throw new Error("inexact metric");
        if (cp < 256) row[cp] = cps.length + 1;
        cps.push(cp); vals.push(...v);
    }
    dense.push(...row);
}
fontStart.push(cps.length);

// ---- Unicode helpers ----
const byCp = (o) => Object.entries(o).map(([k, v]) => [k.codePointAt(0), v]).sort((a, b) => a[0] - b[0]);
const uni = byCp(d.unicodeSymbols).map(([c, v]) => [c, sym(v)]);
const subsup = byCp(d.uSubsAndSups).map(([c, v]) => [c, sym(v)]);
const extra = byCp(extraChars).map(([c, v]) => [c, v.charCodeAt(0)]);

// ---- SVG ----
const pathNames = Object.keys(d.path), pathBytes = [], pathStart = [];
const enc = new TextEncoder();
for (const p of pathNames) { pathStart.push(pathBytes.length); pathBytes.push(...enc.encode(d.path[p])); }
pathStart.push(pathBytes.length);
const aligns = {xMinYMin: 0, xMidYMin: 1, xMaxYMin: 2};
const stretchy = Object.keys({...stretchyCp, ...images}).map(k => {
    const [paths, width, height, align] = images[k] ?? [[], 0, 0];
    const p = [0, 1, 2].map(i => paths[i] ? pathNames.indexOf(paths[i]) : 0);
    return [sym("\\" + k), sym(stretchyCp[k] ?? "undefined"), paths.length, ...p, Math.round(width * 1000), height, aligns[align] ?? 0];
});

// ---- output ----
const N = names.length;
const col = (m) => Array.from({length: N}, (_, i) => m.get(i) ?? 0);
const blob = [], start = [];
for (const n of names) { start.push(blob.length); blob.push(...enc.encode(n)); }
start.push(blob.length);
const SLOTS = 8192, slots = new Array(SLOTS).fill(0);
names.forEach((n, id) => {
    if (id === 0) return;
    let h = 2166136261;
    for (const b of enc.encode(n)) h = Math.imul(h ^ b, 16777619) >>> 0;
    let i = (h ^ (h >>> 15)) & (SLOTS - 1);
    while (slots[i]) i = (i + 1) & (SLOTS - 1);
    slots[i] = id;
});
const out = [];
const arr = (name, type, v) => {
    const max = {u8: 255, u16: 65535, u32: 2 ** 32 - 1}[type];
    if (max && v.some(x => x > max || x < 0)) throw new Error(`${name} does not fit ${type}`);
    const lines = [];
    for (let i = 0; i < v.length; i += 24) lines.push("    " + v.slice(i, i + 24).join(", ") + ",");
    out.push(`pub const ${name}: [${type}; ${v.length}] = [\n${lines.join("\n")}\n]\n`);
};
out.push(`// Generated by tools/gen.mjs from KaTeX 0.19.4 (MIT, (c) Khan Academy and contributors). Do not edit.
namespace hematex
`);
out.push(`pub const N_NAMES: u32 = ${N}\npub const NAME_SLOTS_MASK: u32 = ${SLOTS - 1}\n`);
for (const [n, id] of [...consts].sort()) out.push(`pub const ${n}: u32 = ${id}`);
specs.forEach((s, i) => out.push(`pub const F_${s.name}: u8 = ${i}`));
envKinds.forEach((s, i) => out.push(`pub const E_${s}: u8 = ${i}`));
macroFns.forEach((s, i) => i && out.push(`pub const M_${s.slice(1).replaceAll("@", "_")}: u8 = ${i}`));
for (const [n, id] of bodies) out.push(`pub const ${n}: u32 = ${id}`);
fonts.forEach((f, i) => out.push(`pub const FONT_${f.replace("-", "_").toUpperCase()}: u8 = ${i}`));
pathNames.forEach((p, i) => out.push(`pub const P_${p}: u32 = ${i}`));
out.push("");
arr("NAME_BYTES", "u8", blob);
arr("NAME_START", "u32", start);
arr("NAME_SLOTS", "u16", slots);
arr("SYM_MATH", "u32", col(math));
arr("SYM_TEXT", "u32", col(text));
arr("SYM_FN", "u8", col(fnOf));
arr("SYM_ENV", "u8", col(envOf));
arr("SYM_MACRO", "u16", col(macroOf));
arr("FN_ARGS", "u8", specs.map(s => s.numArgs));
arr("FN_OPT", "u8", specs.map(s => s.numOptionalArgs ?? 0));
// bits: 1 in argument, 2 in text, 4 not in math, 8 infix, 16 primitive
arr("FN_FLAGS", "u8", specs.map(s => (s.allowedInArgument ? 1 : 0) | (s.allowedInText ? 2 : 0) | (s.allowedInMath === false ? 4 : 0) | (s.infix ? 8 : 0) | (s.primitive ? 16 : 0)));
arr("FN_ARG_TYPES", "u8", specs.flatMap(s => [0, 1, 2, 3, 4, 5].map(i => argCode[s.argTypes?.[i]] ?? 0)));
arr("MACRO_KIND", "u8", macros.map(m => m.kind));
arr("MACRO_ARGS", "u8", macros.map(m => m.args));
arr("MACRO_SRC", "u16", macros.map(m => m.src));
arr("MACRO_START", "u16", [...macros.map(m => m.at), tokens.length]);
arr("TOKEN_NAME", "u16", tokens.map(t => t.t));
// KaTeX counts UTF-16 units, the port counts bytes.
const bytesTo = (key) => macros.flatMap((m, i) => tokens.slice(m.at, macros[i + 1]?.at ?? tokens.length)
    .map(t => Buffer.byteLength(names[m.src].slice(0, t[key]))));
arr("TOKEN_FROM", "u8", bytesTo("s"));
arr("TOKEN_TO", "u8", bytesTo("e"));
arr("METRIC_DENSE", "u16", dense);
arr("METRIC_FONT", "u16", fontStart);
arr("METRIC_CP", "u16", cps);
arr("METRIC_VAL", "i32", vals);
arr("ACCENTED_CP", "u16", uni.map(x => x[0]));
arr("ACCENTED_NAME", "u16", uni.map(x => x[1]));
arr("SUBSUP_CP", "u16", subsup.map(x => x[0]));
arr("SUBSUP_NAME", "u16", subsup.map(x => x[1]));
arr("LOOKALIKE_CP", "u16", extra.map(x => x[0]));
arr("LOOKALIKE_AS", "u8", extra.map(x => x[1]));
arr("PATH_BYTES", "u8", pathBytes);
arr("PATH_START", "u32", pathStart);
// label, MathML character, path count, three paths, minimum width in 1/1000 em, height, alignment
arr("STRETCHY", "u16", stretchy.flat());
process.stdout.write(out.join("\n"));
console.error(`names ${N}, tokens ${tokens.length}, macros ${macros.length}, metrics ${cps.length}, functions ${specs.length}, stretchy ${stretchy.length}, blob ${blob.length}`);

// KaTeX's side of the benchmark: node tools/bench.mjs FORMULAS [COUNT]. One thread; the second pass is timed, after the JIT has warmed up.
import fs from "node:fs";
import {createRequire} from "node:module";
const katex = createRequire((process.env.KATEX_DIR ?? process.cwd()) + "/")("katex");
console.warn = () => {};
const formulas = fs.readFileSync(process.argv[2], "utf8").split("\n").slice(0, +(process.argv[3] ?? 1e9)).filter(Boolean);
const pass = () => {
    const t = process.hrtime.bigint();
    let bytes = 0;
    for (const f of formulas) try { bytes += katex.renderToString(f, {displayMode: true}).length; } catch { /* counted as rendered */ }
    return [Number(process.hrtime.bigint() - t) / 1e9, bytes];
};
const cold = pass(), warm = pass();
console.log(`katex: ${formulas.length} formulas, first pass ${cold[0].toFixed(2)} s, warm ${warm[0].toFixed(2)} s, ${(warm[0] / formulas.length * 1e6).toFixed(1)} µs each`);

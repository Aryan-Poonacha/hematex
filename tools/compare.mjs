// Renders formulas with KaTeX and with HemaTeX and compares the results byte by byte.
//   node tools/compare.mjs FORMULAS [--sep=nl|nul] [--bin=bin/hematex] [--jobs=8] [--from=0] [--count=N] [--set=NAME,...] [--show=N]
// KaTeX is the npm package katex@0.19.4 (KATEX_DIR points at a folder that has it installed).
import fs from "node:fs";
import {spawnSync} from "node:child_process";
import {createRequire} from "node:module";
import {Worker, isMainThread, parentPort, workerData} from "node:worker_threads";

// Every setting that changes the output, as KaTeX options and as HemaTeX flags.
const SETS = {
    inline: [{}, []],
    display: [{displayMode: true}, ["-d"]],
    html: [{output: "html"}, ["-F", "html"]],
    mathml: [{displayMode: true, output: "mathml"}, ["-d", "-F", "mathml"]],
    soft: [{displayMode: true, throwOnError: false}, ["-d", "-t"]],
    trust: [{displayMode: true, trust: true, strict: false}, ["-d", "-T", "-q"]],
    strict: [{displayMode: true, strict: true}, ["-d", "-S"]],
    strictsoft: [{displayMode: true, strict: true, throwOnError: false}, ["-d", "-S", "-t"]],
    rules: [{displayMode: true, minRuleThickness: 0.07, maxSize: 5, leqno: true, fleqn: true}, ["-d", "--min-rule-thickness", "0.07", "-s", "5", "--leqno", "--fleqn"]],
    macros: [{displayMode: true, colorIsTextColor: true, macros: {"\\RR": "\\mathbb{R}", "\\pair": "\\langle #1,#2\\rangle", "x": "\\hat{y}"}},
        ["-d", "-b", "-m", "\\RR:\\mathbb{R}", "-m", "\\pair:\\langle #1,#2\\rangle", "-m", "x:\\hat{y}"]],
};

if (isMainThread) {
    const opt = Object.fromEntries(process.argv.slice(3).map(a => a.replace(/^--/, "").split("=")));
    const sep = opt.sep === "nul" ? "\0" : "\n";
    let all = fs.readFileSync(process.argv[2], "utf8").split(sep);
    if (all.at(-1) === "") all.pop();
    const from = +(opt.from ?? 0);
    all = all.slice(from, from + +(opt.count ?? all.length)).map(s => s.replace(/\r$/, ""));
    const jobs = +(opt.jobs ?? 8), show = +(opt.show ?? 5), step = Math.ceil(all.length / jobs);
    const sets = (opt.set ?? "inline,display").split(",");
    let failed = 0;
    for (const set of sets) {
        const parts = Array.from({length: jobs}, (_, i) => all.slice(i * step, (i + 1) * step)).filter(p => p.length);
        const results = await Promise.all(parts.map((formulas, i) => new Promise((ok, bad) => {
            const w = new Worker(new URL(import.meta.url), {workerData: {formulas, set, bin: opt.bin ?? "bin/hematex", at: from + i * step}});
            w.on("message", ok); w.on("error", bad);
        })));
        const diffs = results.flatMap(r => r.diffs), errors = results.reduce((a, r) => a + r.errors, 0);
        const bytes = results.reduce((a, r) => a + r.bytes, 0);
        const broken = results.reduce((a, r) => a + r.broken, 0), deep = results.reduce((a, r) => a + r.deep, 0), n = all.length - broken - deep;
        failed += diffs.length;
        console.log(`${set}: ${n - diffs.length} of ${n} identical (${errors} of them errors in both${broken ? `; ${broken} more where KaTeX's own output is not valid Unicode` : ""}${deep ? `; ${deep} more fail in both, in HemaTeX for their nesting` : ""}), ${(bytes / 1e6).toFixed(1)} MB`);
        for (const d of diffs.slice(0, show)) console.log(`  #${d.i} ${JSON.stringify(d.tex).slice(0, 200)}\n    katex   …${d.a}\n    hematex …${d.b}`);
        if (opt.save && diffs.length) fs.writeFileSync(opt.save, diffs.map(d => d.tex).join("\0") + "\0");
    }
    process.exit(failed ? 1 : 0);
} else {
    const {formulas, set, bin, at} = workerData;
    const dir = process.env.KATEX_DIR ?? process.cwd();
    const katex = createRequire(dir + "/")("katex");
    console.warn = console.log = console.error = () => {};
    const [options, flags] = SETS[set];
    const r = spawnSync(bin, ["-0", "-q", ...flags], {input: formulas.map(f => f + "\0").join(""), maxBuffer: 2 ** 31 - 1});
    const out = r.stdout.toString("utf8").split("\0");
    const diffs = [];
    let errors = 0, bytes = 0, broken = 0, deep = 0;
    formulas.forEach((tex, i) => {
        let a;
        try { a = katex.renderToString(tex, {...options, macros: {...options.macros}}); } catch (e) { a = "ParseError: " + e.message; errors++; }
        // The program separates its results with NUL, so it writes a space for one inside a result.
        a = a.replaceAll("\0", " ");
        // KaTeX cuts characters beyond U+FFFF in half in some messages; HemaTeX keeps them whole.
        if (!a.isWellFormed()) { broken++; return; }
        const b = out[i] ?? `(nothing: exit ${r.status} ${r.signal} ${r.stderr.toString().slice(0, 300)})`;
        bytes += a.length;
        if (a === b) return;
        // A macro that calls itself: KaTeX counts the expansions, HemaTeX reaches its nesting limit before that.
        if (a.startsWith("ParseError") && b.endsWith("Too deeply nested")) { deep++; return; }
        let k = 0;
        while (a[k] === b[k]) k++;
        const cut = (s) => JSON.stringify(s.slice(Math.max(0, k - 60), k + 100));
        diffs.push({i: at + i, tex, a: cut(a), b: cut(b)});
    });
    parentPort.postMessage({diffs, errors, bytes, broken, deep});
}

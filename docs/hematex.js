// Loads the Blood module. `const {render} = await load("hematex.wasm")`, then `render("x^2", {displayMode: true})`.
const plain = {
    displayMode: "boolean", output: "string", leqno: "boolean", fleqn: "boolean", throwOnError: "boolean", errorColor: "string",
    minRuleThickness: "number", colorIsTextColor: "boolean", maxSize: "number", maxExpand: "number", trust: "boolean",
};

export class ParseError extends Error { name = "ParseError"; }

/// KaTeX's options as text. What the module cannot do is an error and never a guess: `trust` as a function
/// would otherwise count as yes.
function text(options) {
    const out = [];
    for (const [name, value] of Object.entries(options)) {
        if (value === undefined) continue;
        if (name === "macros") {
            for (const [macro, body] of Object.entries(value)) {
                if (typeof body !== "string") throw new TypeError(`HemaTeX takes macros as strings only: ${macro}`);
                out.push(`macro=${macro}:${body}`);
            }
        } else if (name === "strict" && ["boolean", "string"].includes(typeof value) || typeof value === plain[name]) {
            out.push(`${name}=${value}`);
        } else throw new TypeError(name in plain || name === "strict" ? `HemaTeX does not take ${name} as a ${typeof value}` : `HemaTeX has no option ${name}`);
    }
    return out.join("\0");
}

/// `source` is a URL, or the bytes of the module.
export async function load(source) {
    const bytes = typeof source === "string" || source instanceof URL ? await (await fetch(source)).arrayBuffer() : source;
    const {instance: {exports: e}} = await WebAssembly.instantiate(bytes, {});
    e.__wasm_call_ctors?.();
    const encoder = new TextEncoder(), decoder = new TextDecoder();
    let size = 1 << 20, out = e.blood_alloc(size, 16) >>> 0;
    const call = (name, source, options) => {
        const a = encoder.encode(source), b = encoder.encode(text(options)), input = e.blood_alloc(a.length + b.length + 1, 16) >>> 0;
        const memory = new Uint8Array(e.memory.buffer);
        memory.set(a, input);
        memory.set(b, input + a.length);
        const run = () => e[name](input, a.length, input + a.length, b.length, out, size) >>> 0;
        let n = run();
        if (n > size) {
            e.blood_free(out, size);
            size = n;
            out = e.blood_alloc(size, 16) >>> 0;
            n = run();
        }
        e.blood_free(input, a.length + b.length + 1);
        const result = new Uint8Array(e.memory.buffer, out, n), message = decoder.decode(result.subarray(1));
        if (result[0] === 1) throw new ParseError(message);
        if (result[0] === 2) throw new TypeError(message);
        return message;
    };
    return {render: (tex, options = {}) => call("hematex_render", tex, options)};
}

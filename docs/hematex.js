// Loads the Blood module. `const render = await load("hematex.wasm")`, then `render("x^2", {displayMode: true})`.
export async function load(url) {
    const {instance: {exports: e}} = await WebAssembly.instantiate(await (await fetch(url)).arrayBuffer(), {});
    e.__wasm_call_ctors?.();
    const encoder = new TextEncoder(), decoder = new TextDecoder();
    let size = 1 << 20, out = e.blood_alloc(size, 16) >>> 0;
    return (tex, {displayMode, output, throwOnError = true, trust} = {}) => {
        const bytes = encoder.encode(tex), input = e.blood_alloc(bytes.length + 1, 16) >>> 0;
        const flags = (displayMode ? 1 : 0) | (output === "html" ? 2 : output === "mathml" ? 4 : 0) | (throwOnError ? 0 : 8) | (trust ? 16 : 0);
        new Uint8Array(e.memory.buffer).set(bytes, input);
        let n = e.hematex_render(input, bytes.length, out, size, flags) >>> 0;
        if (n > size) {
            e.blood_free(out, size);
            size = n;
            out = e.blood_alloc(size, 16) >>> 0;
            n = e.hematex_render(input, bytes.length, out, size, flags) >>> 0;
        }
        e.blood_free(input, bytes.length + 1);
        const text = decoder.decode(new Uint8Array(e.memory.buffer, out, n));
        if (text.startsWith("ParseError: ")) throw new Error(text.slice(12));
        return text;
    };
}

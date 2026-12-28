// Makes speech away from the page, so the game keeps moving. The weights come as 8-bit numbers with a scale for each row (and 16-bit
// ones for the part that makes the sound), and are turned back into 32-bit ones here.
let session = null;
const half = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return s * (e === 0 ? f * 2 ** -24 : (1 + f / 1024) * 2 ** (e - 15)); };
function unpack(w8, layout) {
  const R = layout.parts.reduce((n, [r]) => n + r, 0), H = layout.parts.reduce((n, [r, k]) => n + (r ? 0 : k), 0);
  const scale = new Float32Array(w8, 0, R), h = new Uint16Array(w8, R * 4, H), q = new Int8Array(w8, R * 4 + H * 2), out = new Float32Array(layout.bytes / 4);
  const table = new Float32Array(65536); for (let i = 0; i < 65536; i++) table[i] = half(i);
  let o = 0, a = 0, c = 0, d = 0;
  for (const [r, k] of layout.parts) {
    if (!r) { for (let i = 0; i < k; i++) out[o++] = table[h[d++]]; continue; }
    for (let i = 0; i < r; i++) { const s = scale[a++]; for (let j = 0; j < k; j++) out[o++] = q[c++] * s; }
  }
  return new Uint8Array(out.buffer);
}
onmessage = async ({ data: m }) => {
  try {
    if (m.do === 'load') {
      const t0 = performance.now();
      if (!self.ort) { self.ort = new Function(m.ort + ';return ort')(); self.ort.env.wasm.numThreads = 1; self.ort.env.wasm.wasmPaths = { mjs: URL.createObjectURL(new Blob([m.mjs], { type: 'text/javascript' })), wasm: URL.createObjectURL(new Blob([m.wasm], { type: 'application/wasm' })) }; }
      if (session) { await session.release(); session = null; }
      const w = unpack(m.w8, m.layout), t1 = performance.now();
      session = await self.ort.InferenceSession.create(new Uint8Array(m.graph), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', externalData: [{ path: 'w.bin', data: w }] });
      postMessage({ id: m.id, unpack: t1 - t0, open: performance.now() - t1 });
    } else {
      const t0 = performance.now(), ids = BigInt64Array.from(m.ids, BigInt), T = self.ort.Tensor;
      const out = await session.run({ input: new T('int64', ids, [1, ids.length]), input_lengths: new T('int64', BigInt64Array.of(BigInt(ids.length)), [1]), scales: new T('float32', Float32Array.of(0.667, m.slow || 1, 0.8), [3]) });
      const pcm = Float32Array.from(out[session.outputNames[0]].data);
      postMessage({ id: m.id, pcm, ms: performance.now() - t0 }, [pcm.buffer]);
    }
  } catch (e) { postMessage({ id: m.id, error: String(e && e.message || e) }); }
};

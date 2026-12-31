import * as ort from 'onnxruntime-web/wasm';
import type { Grid } from '../core/types';
export const SURF = ['ouvert', 'eau', 'foret', 'lande', 'vigne', 'urbain', 'activites', 'estran', 'glacier', 'prairie', 'sol_nu'] as const;
export const LINE = ['autoroute', 'route_principale', 'route_secondaire', 'voie_ferree', 'cours_eau', 'batiment', 'pente20', 'pente50', 'texte'] as const;
const S = SURF.length, C = S + LINE.length;
const cache = new Map<string, Promise<ort.InferenceSession>>();
/** Charge le binaire en asynchrone avant ONNX : certains navigateurs bloquent
 * la requête XMLHttpRequest synchrone d'Emscripten au sein d'un Worker. */
export async function chargerWasm(url: string, request: typeof fetch = fetch): Promise<Uint8Array> {
  let cause: unknown;
  for (const cache of ['default', 'reload'] as const) {
    try {
      const r = await request(url, { cache });
      if (!r.ok) throw Error(`HTTP ${r.status}`);
      const b = new Uint8Array(await r.arrayBuffer());
      if (b.length < 8 || b[0] !== 0 || b[1] !== 97 || b[2] !== 115 || b[3] !== 109) throw Error('fichier WebAssembly incomplet ou invalide');
      return b;
    } catch (e) { cause = e; }
  }
  throw Error(`Impossible de charger le moteur de lecture (${cause instanceof Error ? cause.message : String(cause)}). Vérifiez votre connexion, puis réessayez. Si le problème persiste, ouvrez le site dans Safari, Firefox ou Chrome plutôt que dans un navigateur intégré.`);
}
let moteur: Promise<void> | null = null;
async function preparerMoteur(base: string): Promise<void> {
  const wasm = base + 'ort/ort-wasm-simd-threaded.wasm', mjs = base + 'ort/ort-wasm-simd-threaded.mjs';
  ort.env.wasm.numThreads = (globalThis as any).crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  ort.env.wasm.proxy = false;
  ort.env.wasm.wasmPaths = { wasm, mjs };
  ort.env.wasm.wasmBinary = await chargerWasm(wasm);
}
export function session(url: string, base: string): Promise<ort.InferenceSession> {
  let p = cache.get(url);
  if (!p) {
    moteur ??= preparerMoteur(base).catch(e => { moteur = null; throw e; });
    p = moteur.then(() => ort.InferenceSession.create(url, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }));
    p.catch(() => cache.delete(url)); cache.set(url, p);
  }
  return p;
}
/** Inférence par tuiles recouvrantes, fondues par une fenêtre pyramidale. Sortie à demi-résolution. */
export async function infer(img: ImageData, sess: ort.InferenceSession, onP: (f: number) => void, T = 448, ov = 64): Promise<Grid> {
  const { width: W, height: H, data } = img, w = Math.floor(W / 2), h = Math.floor(H / 2), n = w * h, A = Array.from({ length: C }, () => new Float32Array(n)), Q = new Float32Array(n);
  const pos = (L: number) => { if (L <= T) return [0]; const m = Math.ceil((L - ov) / (T - ov)), o: number[] = []; for (let i = 0; i < m; i++) o.push(2 * Math.round(i * (L - T) / (m - 1) / 2)); return o; };
  const X = pos(W), Y = pos(H), t = T / 2, win = new Float32Array(t); for (let i = 0; i < t; i++) win[i] = Math.min(1, (Math.min(i, t - 1 - i) + 1) / (ov / 2)); let done = 0;
  const buf = new Float32Array(3 * T * T);
  for (const y0 of Y) for (const x0 of X) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const xx = x0 + x, yy = y0 + y, o = y * T + x; if (xx >= W || yy >= H) { buf[o] = buf[o + T * T] = buf[o + 2 * T * T] = 1; continue; } const i = (yy * W + xx) * 4; buf[o] = data[i] / 255; buf[o + T * T] = data[i + 1] / 255; buf[o + 2 * T * T] = data[i + 2] / 255; }
    const r = await sess.run({ x: new ort.Tensor('float32', buf, [1, 3, T, T]) }), D = r.y.data as Float32Array, m = t * t, e = new Float32Array(S);
    for (let y = 0; y < t; y++) { const gy = y + y0 / 2; if (gy >= h) break; for (let x = 0; x < t; x++) { const gx = x + x0 / 2; if (gx >= w) break; const q = win[x] * win[y], i = y * t + x, g = gy * w + gx; let mx = -1e9, s = 0; for (let c = 0; c < S; c++) mx = Math.max(mx, D[c * m + i]); for (let c = 0; c < S; c++) s += e[c] = Math.exp(D[c * m + i] - mx); for (let c = 0; c < S; c++) A[c][g] += q * e[c] / s; for (let c = S; c < C; c++) A[c][g] += q / (1 + Math.exp(-D[c * m + i])); Q[g] += q; } }
    onP(++done / (X.length * Y.length));
  }
  for (const a of A) for (let i = 0; i < n; i++) a[i] /= Q[i] || 1;
  return { w, h, k: 2, surf: A.slice(0, S), line: A.slice(S) };
}

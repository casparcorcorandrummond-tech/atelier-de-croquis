import { infer, session } from './infer';
import { controler } from './temoins';
self.onmessage = async (e: MessageEvent) => {
  const { img, model, base } = e.data as { img: ImageData; model: string; base: string };
  try { const s = await session(base + 'models/' + model, base); self.postMessage({ p: .1 }); const g = await infer(img, s, f => self.postMessage({ p: .1 + .9 * f })); const t = model === 'carte.onnx' ? controler(g, img) : undefined; (self as any).postMessage({ g, t }, [...g.surf, ...g.line].map(a => a.buffer)); }
  catch (err) { self.postMessage({ err: String((err as Error)?.message || err) }); }
};

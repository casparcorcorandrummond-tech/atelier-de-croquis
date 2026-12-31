/** Lecture des toponymes : le réseau localise les écritures, Tesseract (WASM local) les lit bloc par bloc. */
import { createWorker, PSM, type Worker } from 'tesseract.js';
import type { Grid, Pt } from '../core/types';
import { dist, fair, resample } from '../core/geom';
import { blur, components } from './raster';
export interface Word { text: string; conf: number; x: number; y: number; w: number; h: number; blue: boolean; caps: boolean; num: boolean; part?: boolean; fil?: boolean }
let wk: Promise<Worker> | null = null;
export function ocrWorker(base: string) { if (!wk) { wk = createWorker('fra', 1, { workerPath: base + 'ocr/worker.min.js', corePath: base + 'ocr', langPath: base + 'ocr', gzip: true, workerBlobURL: false, cacheMethod: 'none' }); wk.catch(() => { wk = null; }); } return wk; }
export interface Box { x: number; y: number; w: number; h: number; a?: number }
/** Boîtes de texte : composantes du canal « texte », jointes horizontalement. */
export function textBoxes(g: Grid, max: number): Box[] {
  const { w, h, k } = g, p = blur(g.line[8], w, h, .6), m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = +(p[i] > .45);
  const d = m.slice(); for (let y = 0; y < h; y++) { let last = -99; for (let x = 0; x < w; x++) if (m[y * w + x]) { if (x - last > 1 && x - last <= 7) for (let q = last + 1; q < x; q++) d[y * w + q] = 1; last = x; } }
  const B: Box[] = []; for (const c of components(d, w, h).C) { if (c.lab !== 1 || c.px.length < 18) continue; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (const i of c.px) { const x = i % w, y = (i - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (bh < 3 || bw < bh * .9 || bh > 60) continue; B.push({ x: x0 * k, y: y0 * k, w: bw * k, h: bh * k }); }
  // écritures obliques (hydronymes, massifs) : axe principal de la composante
  const O: Box[] = [], q = new Uint8Array(w * h); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (m[y * w + x]) for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) q[(y + v) * w + x + u] = 1;
  for (const c of components(q, w, h).C) { if (c.lab !== 1 || c.px.length < 90 || c.px.length > w * h * .01) continue; let X = 0, Y = 0; for (const i of c.px) { X += i % w; Y += Math.floor(i / w); } X /= c.px.length; Y /= c.px.length; let a = 0, b = 0, e = 0; for (const i of c.px) { const x = i % w - X, y = Math.floor(i / w) - Y; a += x * x; b += y * y; e += x * y; } const t = .5 * Math.atan2(2 * e, a - b), C = Math.cos(t), Q = Math.sin(t); if (Math.abs(t) < .2) continue; let l0 = 0, l1 = 0, s0 = 0, s1 = 0; for (const i of c.px) { const x = i % w - X, y = Math.floor(i / w) - Y, u = x * C + y * Q, v = y * C - x * Q; l0 = Math.min(l0, u); l1 = Math.max(l1, u); s0 = Math.min(s0, v); s1 = Math.max(s1, v); } if ((l1 - l0) < 3 * (s1 - s0) || s1 - s0 > 40) continue; const mu = (l0 + l1) / 2, mv = (s0 + s1) / 2; O.push({ x: (X + mu * C - mv * Q) * k, y: (Y + mu * Q + mv * C) * k, w: (l1 - l0) * k, h: (s1 - s0) * k, a: t }); }
  O.sort((a, b) => b.w - a.w).splice(18);
  // priorité aux grandes écritures : les communes structurent la lecture de la carte
  return B.sort((a, b) => b.h * Math.sqrt(b.w) - a.h * Math.sqrt(a.w)).slice(0, max).concat(O);
}
export async function readWords(img: HTMLCanvasElement | OffscreenCanvas, boxes: Box[], base: string, onP: (f: number) => void, stop?: () => boolean): Promise<Word[]> {
  const W = await ocrWorker(base); await W.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
  const out: Word[] = [], src = img.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D; let n = 0;
  for (const b of boxes) {
    if (stop?.()) break; const pad = b.a ? 4 : Math.max(4, b.h * .3); let S2 = src, x0 = Math.max(0, Math.floor(b.x - pad)), y0 = Math.max(0, Math.floor(b.y - pad)), w = Math.min(img.width, Math.ceil(b.x + b.w + pad)) - x0, h = Math.min(img.height, Math.ceil(b.y + b.h + pad)) - y0;
    if (b.a) { w = Math.ceil(b.w + 2 * pad); h = Math.ceil(b.h + 2 * pad); const r = document.createElement('canvas'); r.width = w; r.height = h; S2 = r.getContext('2d', { willReadFrequently: true })!; S2.fillStyle = '#fff'; S2.fillRect(0, 0, w, h); S2.translate(w / 2, h / 2); S2.rotate(-b.a); S2.translate(-b.x, -b.y); S2.imageSmoothingQuality = 'high'; S2.drawImage(img, 0, 0); S2.setTransform(1, 0, 0, 1, 0, 0); }
    if (w < 8 || h < 6) { n++; continue; }
    const D = b.a ? S2.getImageData(0, 0, w, h) : src.getImageData(x0, y0, w, h), d = D.data; let bl = 0, dk = 0;
    for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (d[i + 2] - d[i] > 55 && d[i] < 130) bl++; if (mx < 120 && mx - mn < 60) dk++; }
    const blue = bl > dk * 1.3 && bl > w * h * .04; // écriture bleue : hydronyme
    // grandes écritures noires : contraste renforcé, le bâti gris s'efface
    for (let i = 0; i < d.length; i += 4) { const v = blue ? d[i] : Math.max(d[i], d[i + 1], d[i + 2]) * .8 + d[i + 1] * .2; const t = Math.max(0, Math.min(255, !blue && b.h > 17 ? (v - 38) * 3.6 : (v - 40) * 1.55)); d[i] = d[i + 1] = d[i + 2] = t; }
    const s = Math.max(1, Math.min(6, 44 / Math.max(8, Math.min(b.h, 44)) * 1.15)), c = document.createElement('canvas'), t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d')!.putImageData(D, 0, 0); c.width = Math.round(w * s) + 24; c.height = Math.round(h * s) + 24; const cx = c.getContext('2d')!; cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.imageSmoothingQuality = 'high'; cx.drawImage(t, 12, 12, c.width - 24, c.height - 24);
    const r = await W.recognize(c, {}, { blocks: true, text: true }); onP(++n / boxes.length);
    for (const bk of r.data.blocks || []) for (const pa of bk.paragraphs) for (const l of pa.lines) {
      const ws = l.words.filter(q => q.confidence > 35 && /[\p{L}\d]/u.test(q.text)); if (!ws.length) continue; const text = ws.map(q => q.text).join(' ').replace(/[|_~«»"“”*°<>\\[\]{}=+]/g, '').replace(/\s+/g, ' ').trim(); if (text.length < 2) continue;
      const conf = ws.reduce((a, q) => a + q.confidence * q.text.length, 0) / ws.reduce((a, q) => a + q.text.length, 0), bx = l.bbox;
      const num = /^\d{1,4}$/.test(text), lt = text.replace(/[^\p{L}]/gu, ''); if (!num && lt.length < 3) continue;
      out.push({ text, conf: conf / 100, x: b.a ? b.x : x0 + ((bx.x0 + bx.x1) / 2 - 12) / s, y: b.a ? b.y : y0 + ((bx.y0 + bx.y1) / 2 - 12) / s, w: (bx.x1 - bx.x0) / s, h: (bx.y1 - bx.y0) / s, blue, caps: lt.length > 2 && lt === lt.toUpperCase(), num });
    }
  }
  return joinLines(out);
}

/** Noms écrits sur deux ou trois lignes (« NESLES-LA- / MONTAGNE ») : on ajoute le nom complet et on marque les fragments. */
export function joinLines(ws: Word[]): Word[] {
  const add: Word[] = [], next = (a: Word) => ws.filter(b => b !== a && !b.num && !a.num && a.blue === b.blue && b.y > a.y && b.y - a.y < Math.max(a.h, b.h) * 2.1 && b.y - a.y > Math.min(a.h, b.h) * .6 && a.h / b.h < 1.7 && b.h / a.h < 1.7 && Math.abs(a.x - b.x) < Math.max(a.w, b.w) * .4 && (/[-–]\s*$/.test(a.text) || a.caps && b.caps)).sort((p, q) => p.y - q.y)[0];
  const join = (a: Word, b: Word): Word => { const x0 = Math.min(a.x - a.w / 2, b.x - b.w / 2), x1 = Math.max(a.x + a.w / 2, b.x + b.w / 2), y0 = Math.min(a.y - a.h / 2, b.y - b.h / 2), y1 = Math.max(a.y + a.h / 2, b.y + b.h / 2); return { text: a.text.replace(/\s+$/, '') + (/[-–]\s*$/.test(a.text) ? '' : ' ') + b.text, conf: Math.min(a.conf, b.conf), x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: Math.max(a.h, b.h), blue: a.blue, caps: a.caps && b.caps, num: false }; };
  for (const a of ws) { const b = next(a); if (!b) continue; a.part = b.part = true; const j = join(a, b); add.push(j); const c = next(b); if (c) { c.part = true; add.push(join(j, c)); } }
  return [...add, ...ws];
}

/** Noms écrits le long de l'eau : la rivière est « déroulée » en une bande droite, où son nom devient horizontal, puis lue.
 *  Seule l'encre bleue foncée est gardée : routes, limites et bâti disparaissent de la bande. */
export async function readAlong(img: HTMLCanvasElement | OffscreenCanvas, lines: { l: Pt[]; larg: number }[], base: string, stop?: () => boolean): Promise<Word[]> {
  if (!lines.length) return []; const W = await ocrWorker(base); await W.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, preserve_interword_spaces: '1' });
  const w = img.width, h = img.height, src = (img.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D).getImageData(0, 0, w, h).data, out: Word[] = [], Z = 4; let essais = 0;
  const encre = (x: number, y: number) => { // interpolation bilinéaire de l'encre : 1 = bleu foncé, 0 = tout le reste
    const X = Math.floor(x), Y = Math.floor(y); if (X < 0 || Y < 0 || X >= w - 1 || Y >= h - 1) return 0; const e = (i: number) => { const r = src[i], b = src[i + 2]; return b - r < 38 || src[i + 1] < r + 12 ? 0 : Math.max(0, Math.min(1, (162 - r) / 38)); }, i = (Y * w + X) * 4, a = x - X, b = y - Y; return (e(i) * (1 - a) + e(i + 4) * a) * (1 - b) + (e(i + w * 4) * (1 - a) + e(i + w * 4 + 4) * a) * b; };
  for (const { l, larg } of lines) { const p = resample(fair(resample(l, 4), 5, 12), 1), n = p.length, hh = Math.round(larg / 2 + 13); if (n < 60) continue;
    const at = (k: number, o: number) => { const j = Math.min(n - 2, Math.max(0, Math.floor(k))), A = p[Math.max(0, j - 6)], B = p[Math.min(n - 1, j + 7)], d = dist(A, B) || 1, u = (B[0] - A[0]) / d, v = (B[1] - A[1]) / d; return encre(p[j][0] + (p[j + 1][0] - p[j][0]) * (k - j) - v * o, p[j][1] + (p[j + 1][1] - p[j][1]) * (k - j) + u * o); };
    // colonnes hautes : des lettres ; les tirets du sens d'écoulement sont bas et ne comptent pas
    // un nom peut être décalé vers une rive : la bande est lue en trois couloirs si le lit est large
    for (const co of hh > 15 ? [0, -hh * .55, hh * .55] : [0]) { const o0 = Math.round(co - 10), o1 = Math.round(co + 10);
    const haut = new Uint8Array(n), ord = new Float32Array(n); for (let k = 0; k < n; k++) { let a = 99, b = -99, m = 0, c = 0; for (let o = o0; o < o1; o++) { const e = at(k, o); if (e > .25) { a = Math.min(a, o); b = Math.max(b, o); } m += e * o; c += e; } haut[k] = +(b - a >= 4 && b - a < 22); ord[k] = c > .5 ? m / c : 0; }
    const Z0: [number, number][] = []; let d = -1; for (let k = 0; k <= n; k++) { let c = 0; for (let j = -10; j <= 10; j++) c += haut[k + j] || 0; const ok = k < n && c >= 6; if (ok && d < 0) d = k; if (!ok && d >= 0) { const z = Z0[Z0.length - 1]; if (z && d - z[1] < 8) z[1] = k; else Z0.push([d, k]); d = -1; } }
    for (const [a, b] of Z0) { if (b - a < 16 || b - a > 170 || essais > 90) continue; if (stop?.()) return out; const s0 = Math.max(0, a - 6), s1 = Math.min(n - 1, b + 6), ys = [...ord.slice(a, b)].filter(v => v).sort((x, y) => x - y), mid = ys[ys.length >> 1] || 0, A = p[s0], B = p[s1], vert = Math.abs(B[0] - A[0]) < Math.abs(B[1] - A[1]) * .35;
      for (const inv of vert ? [false, true] : [B[0] < A[0]]) { const C = document.createElement('canvas'), r = 13; C.width = (s1 - s0) * Z + 40; C.height = r * 2 * Z + 20; const cx = C.getContext('2d')!, D = cx.createImageData(C.width, C.height); D.data.fill(255);
        for (let i = 0; i < (s1 - s0) * Z; i++) for (let t = 0; t < r * 2 * Z; t++) { const o = t / Z - r, e = inv ? at(s1 - i / Z, mid - o) : at(s0 + i / Z, mid + o), z = ((t + 10) * C.width + i + 20) * 4; D.data[z] = D.data[z + 1] = D.data[z + 2] = 255 * (1 - e); }
        cx.putImageData(D, 0, 0); essais++; const R = await W.recognize(C, {}, { blocks: true, text: true }), text = R.data.text.replace(/[^\p{L}'’ -]/gu, ' ').replace(/\s+/g, ' ').trim(), m = p[(a + b) >> 1]; if (text.replace(/[^\p{L}]/gu, '').length < 3) continue;
        out.push({ text, conf: R.data.confidence / 100, x: m[0], y: m[1], w: b - a, h: 12, blue: true, caps: false, num: false, fil: true }); } } } }
  return out;
}

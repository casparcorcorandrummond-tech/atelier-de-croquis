/** Rendu SVG déterministe : carte, toponymes sans chevauchement, légende complète, échelle, orientation, source. */
import { petit } from '../recognition/temoins';
import type { Feature, LegendItem, Project, Pt } from '../core/types';
import { along, dist, lineDist, lineLen, resample, sharedBorder } from '../core/geom';
import { FIG, lineSym, pattern, pointSym } from './symbols';
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const r1 = (n: number) => Math.round(n * 10) / 10, SANS = 'Arial, Helvetica, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
let mc: CanvasRenderingContext2D | null = null;
export function textW(s: string, size: number, bold = false, serif = false) { try { mc ??= document.createElement('canvas').getContext('2d'); if (mc) { mc.font = `${bold ? 700 : 400} ${size}px ${serif ? 'Georgia' : 'Arial'}`; return mc.measureText(s).width; } } catch { /* hors navigateur */ } return s.length * size * .54; }
export function wrap(s: string, size: number, max: number, bold = false): string[] { const o: string[] = []; let l = ''; for (const w of s.split(/\s+/)) { const t = l ? l + ' ' + w : w; if (textW(t, size, bold) > max && l) { o.push(l); l = w; } else l = t; } if (l) o.push(l); return o; }
export const pathD = (p: Pt[], close: boolean) => 'M' + p.map(q => r1(q[0]) + ' ' + r1(q[1])).join('L') + (close ? 'Z' : '');
const ROM = ['I', 'II', 'III', 'IV', 'V'];
type Box = [number, number, number, number]; const hit = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
export const visible = (P: Project, f: Feature) => { if (f.hidden) return false; if (f.kind === 'label') return true; const it = P.interp.items.find(i => i.id === f.item); return !!it && !it.hidden; };
function barbs(l: Pt[], u: number, c: string) { const L = lineLen(l), n = Math.floor(L / (11 * u)); let d = ''; for (let i = 0; i <= n; i++) { const { p, a } = along(l, (i + .5) / (n + 1)); d += `M${r1(p[0])} ${r1(p[1])}l${r1(Math.cos(a + Math.PI / 2) * 6 * u)} ${r1(Math.sin(a + Math.PI / 2) * 6 * u)}`; } return `<path d="${d}" stroke="${c}" stroke-width="${r1(1.5 * u)}" fill="none"/>`; }
export function scaleBar(P: Project, targetPx: number): { px: number; label: string } | null { const m = P.scaleM?.mPerPx; if (!m) return null; const T = targetPx * m; const N = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000].filter(v => v <= T).pop(); return N ? { px: N / m, label: N >= 1000 ? `${(N / 1000).toString().replace('.', ',')} km` : `${N} m` } : null; }
/** Trait de côte calculé : reprend exactement la limite commune mer-estran / terre. Un tracé sans limite correspondante garde sa géométrie. */
export function coastLines(P: Project): Map<string, Pt[][]> {
  const out = new Map<string, Pt[][]>(), C = P.features.filter(f => f.cat === 'trait_cote' && f.kind === 'line' && f.method === 'calcul'); if (!C.length) return out;
  const Z = P.features.filter(f => f.kind === 'zone'), salt = (f: Feature) => f.cat === 'mer' || f.cat === 'estran', D = Math.max(P.W, P.H) * .012;
  for (const b of sharedBorder(Z.filter(salt).flatMap(f => f.rings), Z.filter(f => !salt(f) && f.cat !== 'plan_eau').flatMap(f => f.rings))) { const q = b.filter((_, i) => i % Math.ceil(b.length / 40) === 0); let best: Feature | null = null, m = D; for (const f of C) { const d = q.reduce((s, p) => s + Math.min(D * 3, ...f.rings.map(l => lineDist(p, l))), 0) / q.length; if (d < m) { m = d; best = f; } } if (best) out.set(best.id, [...(out.get(best.id) || []), b]); }
  const len = (l: Pt[][]) => l.reduce((s, r) => s + lineLen(r), 0); for (const f of C) if (out.has(f.id) && len(out.get(f.id)!) < len(f.rings) * .6) out.delete(f.id); return out;
}
/** Carte seule, dans le repère de l'image. `sel` : identifiant mis en évidence. */
export function renderMap(P: Project, o: { sel?: string | null; pre?: string; interactive?: boolean } = {}): string {
  const u = Math.max(P.W, P.H) / 1000, pre = o.pre || 'm', it = new Map(P.interp.items.map(i => [i.id, i])), cr = P.style === 'crayon'; let defs = `<clipPath id="${pre}clip"><rect width="${P.W}" height="${P.H}"/></clipPath>`, body = '';
  P.interp.items.forEach((i, n) => { if (FIG[i.fig]?.k === 'zone') defs += pattern(`${pre}p${n}`, i.fig, i.color, u, cr); }); const idx = new Map(P.interp.items.map((i, n) => [i.id, n]));
  const F = P.features.filter(f => f.kind !== 'label' && visible(P, f)).sort((a, b) => FIG[it.get(a.item!)!.fig].z - FIG[it.get(b.item!)!.fig].z || (b.size || 0) - (a.size || 0)); const att = (f: Feature) => o.interactive ? ` data-id="${f.id}"` : '';
  const coast = coastLines(P);
  for (const f of F) { const i = it.get(f.item!)!, g = FIG[i.fig], n = idx.get(i.id)!;
    if (g.k === 'zone') body += `<path${att(f)} d="${f.rings.map(r => pathD(r, true)).join('')}" fill="url(#${pre}p${n})" fill-rule="evenodd" stroke="${g.t || (g.h || cr ? '#777' : '#8a8578')}" stroke-width="${r1((g.t ? 1.8 : .7) * u)}" stroke-opacity="${g.t ? .9 : .55}"/>`;
    else if (g.k === 'line') for (const l of coast.get(f.id) || f.rings) { const d = pathD(l, false); body += `<g${att(f)}>${lineSym(i.fig, d, u, i.color, `${pre}a${f.id}`, g.s === 'barbule' ? barbs(l, u, i.color || g.c) : '', f.ep)}${o.interactive ? `<path d="${d}" fill="none" stroke="transparent" stroke-width="${r1(14 * u)}"/>` : ''}</g>`; }
    else body += `<g${att(f)}>${f.rot ? `<g transform="rotate(${f.rot} ${r1(f.rings[0][0][0])} ${r1(f.rings[0][0][1])})">` : ''}${pointSym(i.fig, f.rings[0][0][0], f.rings[0][0][1], u, i.color)}${f.rot ? '</g>' : ''}</g>`;
    if (o.sel === f.id) body += `<path d="${f.rings.map(r => g.k === 'point' ? `M${r[0][0] - 18 * u} ${r[0][1]}a${18 * u} ${18 * u} 0 1 0 ${36 * u} 0a${18 * u} ${18 * u} 0 1 0 ${-36 * u} 0` : pathD(r, g.k === 'zone')).join('')}" fill="none" stroke="#0b57d0" stroke-width="${3 * u}" stroke-dasharray="${8 * u} ${5 * u}" pointer-events="none"/>`; }
  for (const f of P.features) if (f.kind === 'label' && !f.hidden && f.name) { const [x, y] = f.rings[0][0], s = STY[f.style || 'lieu'], z = r1(s.z * u * (f.size || 1)); body += `<text${att(f)} x="${r1(x)}" y="${r1(y)}" text-anchor="middle" font-family='${s.serif ? SERIF : SANS}' font-size="${z}" font-weight="${s.b ? 700 : 400}" font-style="${s.i ? 'italic' : 'normal'}" fill="${s.c}" stroke="#fff" stroke-width="${r1(z * (f.rot ? .3 : .2))}" stroke-linejoin="round" paint-order="stroke"${f.rot ? ` transform="rotate(${r1(f.rot)} ${r1(x)} ${r1(y)})"` : ''}>${esc(f.name)}</text>`; if (o.sel === f.id) body += `<circle cx="${x}" cy="${y - z * .3}" r="${z}" fill="none" stroke="#0b57d0" stroke-width="${2 * u}" pointer-events="none"/>`; }
  return `<defs>${defs}</defs><g clip-path="url(#${pre}clip)"><rect width="${P.W}" height="${P.H}" fill="#fff"/>${body}</g><rect width="${P.W}" height="${P.H}" fill="none" stroke="#222" stroke-width="${r1(1.6 * u)}"/>`;
}
export const STY = { commune: { z: 20, b: true, i: false, serif: false, c: '#111' }, lieu: { z: 15, b: false, i: false, serif: false, c: '#222' }, eau: { z: 17, b: false, i: true, serif: true, c: '#174f78' }, relief: { z: 17, b: false, i: true, serif: true, c: '#5a3516' } };
/** Placement des toponymes : positions candidates autour du point, refus en cas de chevauchement. */
export function placeLabels(P: Project, L: { p: Pt; name: string; style: NonNullable<Feature['style']>; prio: number; r: number; fixed?: boolean }[], max: number): { p: Pt; i: number }[] {
  const u = Math.max(P.W, P.H) / 1000, out: { p: Pt; i: number }[] = [], F = P.features.filter(f => visible(P, f));
  const taken: Box[] = F.filter(f => f.kind === 'point').map(f => { const [x, y] = f.rings[0][0], r = ((FIG[P.interp.items.find(i => i.id === f.item)!.fig].r || 8) + 2) * u; return [x - r, y - r, x + r, y + r]; });
  // les lignes ne bloquent pas un nom, mais chaque traversée coûte : on préfère la position libre la plus proche du point
  const ink: Pt[] = F.filter(f => f.kind === 'line').flatMap(f => f.rings.flatMap(l => resample(l, 4 * u)));
  L.map((l, i) => ({ ...l, i })).sort((a, b) => b.prio - a.prio).forEach(l => {
    if (out.length >= max) return; const s = STY[l.style], z = s.z * u * (l.style === 'commune' && l.prio < 1e6 ? .82 : 1), w = textW(l.name, z, s.b, s.serif) / 2 + 3 * u, g = l.r * u + 4 * u, [x, y] = l.p;
    const C: Pt[] = l.fixed ? [0, -.7, .7, -1.4, 1.4].flatMap(v => [0, -.5, .5].map(t => [x + t * w, y + z * (.35 + v)] as Pt)) : [0, .5 * z].flatMap(e => { const q = g + e; return [[x, y - q - z * .24], [x + q + w, y + z * .35], [x, y + q + z * .82], [x - q - w, y + z * .35], [x + q * .7 + w, y - q * .7], [x - q * .7 - w, y - q * .7], [x + q * .7 + w, y + q * .7 + z * .7], [x - q * .7 - w, y + q * .7 + z * .7]] as Pt[]; });
    let best: { c: Pt; b: Box; v: number } | null = null;
    C.forEach((c, n) => { const b: Box = [c[0] - w, c[1] - z * .82, c[0] + w, c[1] + z * .24]; if (b[0] < 4 * u || b[1] < 4 * u || b[2] > P.W - 4 * u || b[3] > P.H - 4 * u || taken.some(t => hit(t, b))) return; const v = n * .5 + ink.reduce((k, p) => k + +(p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]), 0); if (!best || v < best.v) best = { c, b, v }; });
    if (best) { const { c, b } = best as { c: Pt; b: Box }; taken.push(b); out.push({ p: [r1(c[0]), r1(c[1])], i: l.i }); } }); return out;
}
/** Planche A4 paysage : 1754 × 1240 (150 dpi). La légende est ajustée en corps jusqu'à tenir entièrement. */
export function renderSheet(P: Project, opt: { hand?: boolean } = {}): { svg: string; w: number; h: number } {
  const A = 1754, H = 1240, M = 46, I = P.interp, st = opt.hand ? { ...P, style: 'net' as const } : P; let ts = 32, T = wrap(I.title, ts, A - 2 * M, true); while (T.length > 2) { ts -= 2; T = wrap(I.title, ts, A - 2 * M, true); }
  const top = M + T.length * ts * 1.2 + 14, foot = 40, ah = H - top - M - foot; const LWs = [500, 540, 580, 460], ar = P.W / P.H; let LW = LWs[0], mw = 0, mh = 0; { mh = ah; mw = mh * ar; const maxW = A - 2 * M - LW - 28; if (mw > maxW) { mw = maxW; mh = mw / ar; } else LW = Math.min(640, A - 2 * M - mw - 28); }
  let g = `<rect width="${A}" height="${H}" fill="#fff"/>`; T.forEach((l, i) => g += `<text x="${M}" y="${r1(M + ts * (.9 + i * 1.2))}" font-family="${SANS}" font-size="${ts}" font-weight="700" fill="#111">${esc(l)}</text>`);
  const k = mw / P.W; g += `<svg x="${M}" y="${r1(top)}" width="${r1(mw)}" height="${r1(mh)}" viewBox="0 0 ${P.W} ${P.H}">${renderMap(st, { pre: 's' })}</svg>`;
  // légende
  const X = M + mw + 28, items = I.items.filter(i => !i.hidden && P.features.some(f => f.item === i.id && visible(P, f))); let z = 21, leg = '', y = 0, defs = '';
  const u = Math.max(mw, mh) / 1000; // même module que la carte : trame, épaisseur et taille identiques
  const avail = ah; for (; z >= 11; z -= .5) { leg = ''; defs = ''; y = top + z * 1.05; leg += `<text x="${r1(X)}" y="${r1(y)}" font-family="${SANS}" font-size="${r1(z * 1.12)}" font-weight="700">Légende</text>`; y += z * .75; let np = 0;
    for (const p of I.parts) { const L = items.filter(i => i.part === p.id); if (!L.length) continue; y += z * .75; wrap(`${ROM[np++]}. ${p.title}`, z, LW, true).forEach(l => { y += z * 1.2; leg += `<text x="${r1(X)}" y="${r1(y)}" font-family="${SANS}" font-size="${z}" font-weight="700" fill="#1d3b2f">${esc(l)}</text>`; }); y += z * .35;
      for (const i of L) { const n = P.interp.items.indexOf(i), f = FIG[i.fig], sw = z * 2.7, sh = z * 1.25, W = wrap(i.label, z * .94, LW - sw - z * .8), bh = Math.max(sh, W.length * z * 1.13, f.k === 'point' ? 2.3 * (f.r || 8) * u : 0), cy = y + bh / 2 + z * .15;
        if (f.k === 'zone') { defs += pattern(`lg${n}`, i.fig, i.color, u, st.style === 'crayon'); leg += `<rect x="${r1(X)}" y="${r1(cy - sh / 2)}" width="${r1(sw)}" height="${r1(sh)}" fill="url(#lg${n})" stroke="#555" stroke-width="1"/>`; }
        else if (f.k === 'line') { const e = f.s === 'rail' ? 0 : (f.w || 2) * u / 2, d = `M${r1(X + e)} ${r1(cy)}H${r1(X + sw - e)}`; leg += lineSym(i.fig, d, u, i.color, `lga${n}`, f.s === 'barbule' ? barbs([[X, cy], [X + sw, cy]], u, i.color || f.c) : ''); } else leg += pointSym(i.fig, X + sw / 2, cy, u, i.color);
        W.forEach((l, q) => leg += `<text x="${r1(X + sw + z * .7)}" y="${r1(cy + z * .33 + (q - (W.length - 1) / 2) * z * 1.13)}" font-family="${SANS}" font-size="${r1(z * .94)}" fill="#1a1a1a">${esc(l)}</text>`); y += bh + z * .42; } }
    const nb = P.mode !== 'synthese' && P.features.some(f => f.kind === 'zone' && !f.hidden && !visible(P, f)); if (nb) { y += z * .5; leg += `<rect x="${r1(X)}" y="${r1(y)}" width="${r1(z * 2.7)}" height="${r1(z * 1.25)}" fill="#fff" stroke="#555"/><text x="${r1(X + z * 3.4)}" y="${r1(y + z * .95)}" font-family="${SANS}" font-size="${r1(z * .94)}">Espace non représenté</text>`; y += z * 1.6; } if (y <= top + avail) break; }
  g += `<defs>${defs}</defs>${leg}`;
  // la problématique complète la planche quand la légende laisse de la place
  const pq = wrap(I.problematique, 17, LW), room = top + avail - y; if (I.problematique && !opt.hand && room > pq.length * 22 + 70) { y += 26; g += `<path d="M${r1(X)} ${r1(y)}h${r1(LW)}" stroke="#999" stroke-width="1"/><text x="${r1(X)}" y="${r1(y + 28)}" font-family="${SANS}" font-size="17" font-weight="700" fill="#1d3b2f">Problématique</text>`; pq.forEach((l, i) => g += `<text x="${r1(X)}" y="${r1(y + 52 + i * 22)}" font-family="${SANS}" font-size="17" fill="#1a1a1a">${esc(l)}</text>`); }
  // habillage : échelle et orientation seulement si elles sont établies
  let by = top + mh + 26; const sb = scaleBar(P, P.W * .24); if (sb) { const q = sb.px * k; g += `<path d="M${M} ${r1(by - 7)}v7h${r1(q)}v-7M${r1(M + q / 2)} ${r1(by - 5)}v5" fill="none" stroke="#111" stroke-width="2"/><text x="${r1(M + q + 10)}" y="${r1(by + 1)}" font-family="${SANS}" font-size="17">${sb.label}</text><text x="${M - 2}" y="${r1(by + 18)}" font-family="${SANS}" font-size="13">0</text>`; } else g += `<text x="${M}" y="${r1(by)}" font-family="${SANS}" font-size="15" fill="#8f1f1a">Échelle à établir (non lue sur le document)</text>`;
  if (P.north) { const nx = M + mw - 26, ny = by - 2; g += `<g transform="translate(${r1(nx)} ${r1(ny)}) rotate(${P.north.deg})"><path d="M0 -20L7 6L0 1L-7 6Z" fill="#111"/></g><text x="${r1(nx - 16)}" y="${r1(ny + 5)}" text-anchor="end" font-family="${SANS}" font-size="17" font-weight="700">N</text>`; } else g += `<text x="${r1(M + mw)}" y="${r1(by)}" text-anchor="end" font-family="${SANS}" font-size="15" fill="#8f1f1a">Orientation à vérifier</text>`;
  const ap = [...new Set((P.apports || []).filter(a => items.some(i => i.id === a.item)).map(a => a.source))]; const src = `Source : ${P.source || 'document fourni par l’étudiant'}${ap.length ? ` ; apports : ${ap.join(' ; ')}` : ''}.${P.author ? ` Réalisation : ${P.author}.` : ''} Croquis d’interprétation.${P.doc !== 'photo' && petit(P.W, P.H) ? ` Image source de petite taille (${P.W} × ${P.H} pixels) : tracés à vérifier.` : ''}`; const sl = wrap(src, 14, Math.max(300, mw - 0)); sl.slice(0, 2).forEach((l, i) => g += `<text x="${M}" y="${r1(H - 18 - (Math.min(2, sl.length) - 1 - i) * 17)}" font-family="${SANS}" font-size="14" fill="#444">${esc(l)}</text>`);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${A}" height="${H}" viewBox="0 0 ${A} ${H}">${g}</svg>`, w: A, h: H };
}
export const nearestFeature = (P: Project, p: Pt) => P.features.reduce((b, f) => { const d = dist(f.rings[0][0], p); return d < b.d ? { d, f } : b; }, { d: 1e9, f: null as Feature | null }).f;
export type { LegendItem };

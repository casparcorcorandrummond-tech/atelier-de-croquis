/** Exports : SVG modifiable, PNG haute définition, PDF A4 paysage, fiche de révision, version à recopier à la main. */
import type { Project } from '../core/types';
import { renderSheet } from '../render/render';
import { planDe } from '../reasoning/plan';
const load = (u: string) => new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(Error('Le rendu du croquis a échoué.')); i.src = u; });
export async function rasterise(svg: string, w: number, h: number, k: number): Promise<HTMLCanvasElement> { const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); try { const i = await load(u), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(u); } }
const blob = (c: HTMLCanvasElement, t: string, q?: number) => new Promise<Blob>((ok, ko) => c.toBlob(b => b ? ok(b) : ko(Error('Mémoire insuffisante pour cet export.')), t, q));
export const svgFile = (P: Project) => new Blob([renderSheet(P).svg], { type: 'image/svg+xml' });
export async function pngFile(P: Project) { const s = renderSheet(P); return blob(await rasterise(s.svg, s.w, s.h, 2), 'image/png'); }
/** Version à recopier : croquis éclairci, à repasser à la main ou à refaire en temps limité. */
export function handSheet(P: Project) { const s = renderSheet({ ...P, style: 'net' }, { hand: true }); return s; }
async function docPdf() { const { jsPDF } = await import('jspdf'); return new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true }); }
export async function pdfFile(P: Project, withStudy: boolean): Promise<Blob> {
  const s = renderSheet(P), c = await rasterise(s.svg, s.w, s.h, 2), d = await docPdf(); d.setProperties({ title: P.interp.title, creator: 'Atelier de croquis' }); d.addImage(c.toDataURL('image/jpeg', .93), 'JPEG', 0, 0, 297, 210);
  if (withStudy) { d.addPage('a4', 'portrait'); study(d, P); } return d.output('blob');
}
export async function sheetFile(P: Project) { const { jsPDF } = await import('jspdf'); const d = new jsPDF({ unit: 'mm', format: 'a4', compress: true }); study(d, P); return d.output('blob'); }
export async function handFile(P: Project) { const s = handSheet(P), svg = s.svg.replace(/<svg x=[\s\S]*?<\/svg>/, m => `<g opacity=".42">${m}</g>`); /* seule la carte est éclaircie : titre et légende restent lisibles */ const c = await rasterise(svg, s.w, s.h, 2), d = await docPdf(); d.addImage(c.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, 297, 210); return d.output('blob'); }
const clean = (s: string) => s.replace(/[’‘]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/×/g, 'x').replace(/\u202f|\u00a0/g, ' ').replace(/≥/g, '>=');
function study(d: any, P: Project) {
  const I = P.interp, M = 18, W = 210 - 2 * M; let y = 20; const line = (t: string, z = 10, st = 'normal', ind = 0, gap = 0) => { d.setFont('helvetica', st); d.setFontSize(z); const pu = t.startsWith('- ') ? 3 : 0, L: string[] = d.splitTextToSize(clean(pu ? t.slice(2) : t), W - ind - pu); L.forEach((l, i) => { if (y > 280) { d.addPage('a4', 'portrait'); y = 20; } if (pu && !i) d.text('-', M + ind, y); d.text(l, M + ind + pu, y); y += z * .45; }); y += gap; }; const h = (t: string) => { if (y > 262) { d.addPage('a4', 'portrait'); y = 20; } y += 4; d.setTextColor(31, 77, 58); line(t, 12, 'bold', 0, 1.5); d.setTextColor(20, 20, 20); };
  line(I.title, 15, 'bold', 0, 2); line(I.situation, 10, 'normal', 0, 1); h('Problématique'); line(I.problematique, 11, 'italic'); h('Plan'); planDe(P).forEach((p, i) => { line(`${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i] ?? i + 1}. ${p.title}`, 10.5, 'bold'); p.points.forEach(q => line('- ' + q, 10, 'normal', 5)); p.preuves.forEach(o => line('Argument : ' + o.text, 9.5, 'italic', 5)); y += 1; });
  h('Observations mesurées'); I.observations.forEach(o => line('- ' + o.text + (o.status === 'interprete' ? ' [interprétation]' : ''), 10, 'normal', 0, .8)); if (I.uncertainties.length) { h('À vérifier avant de conclure'); I.uncertainties.forEach(o => line('- ' + o, 10, 'normal', 0, .8)); }
  { const N = P.features.filter(f => f.note && !f.hidden); if (N.length) { h('Notes et sources de l’étudiant'); N.forEach(f => line(`- ${f.name || I.items.find(i => i.id === f.item)?.label || 'Élément'} : ${f.note}`, 10, 'normal', 0, .8)); } }
  h('Vocabulaire'); I.vocabulary.forEach(v => line(`${v.term} : ${v.def}`, 10, 'normal', 0, .8)); h('Questions possibles du jury'); I.questions.forEach(q => { if (y > 268) { d.addPage('a4', 'portrait'); y = 20; } line(q.q, 10, 'bold'); line(q.a, 10, 'normal', 0, 1.2); }); h('Erreurs à éviter'); I.errors.forEach(e => line('- ' + e, 10, 'normal', 0, .6)); y += 3; line('Document généré localement par l’Atelier de croquis. Interprétation automatique à contrôler sur la carte ; sans lien avec un jury de concours.', 8, 'italic');
}
export function download(b: Blob, name: string) { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
export const fileName = (P: Project, ext: string) => 'croquis-' + ((P.place || 'geographie').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'geographie') + ext;

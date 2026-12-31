import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const IMG = 'corpus/images/chateau_thierry_plan.jpg';
async function gen(p: Page, img = IMG) { await p.goto('./'); await p.setInputFiles('.drop input', img); await p.waitForSelector('.drop img'); await p.click('text=Générer mon croquis'); await expect(p.getByTestId('croquis')).toBeVisible({ timeout: 150000 }); }
const dl = async (p: Page, name: string) => { await p.getByRole('button', { name: 'Télécharger' }).click(); const [d] = await Promise.all([p.waitForEvent('download'), p.locator('.menu > div button', { hasText: name }).click()]); return readFileSync(await d.path()); };
const P = (p: Page) => p.evaluate(() => (globalThis as any).__atelier.project);

test('parcours complet : aucune requête externe, preuves, exports lisibles', async ({ page, baseURL }) => {
  const ext: string[] = [], errs: string[] = [], body: string[] = []; page.on('request', r => { if (!r.url().startsWith(baseURL!) && !/^(blob|data):/.test(r.url())) ext.push(r.url()); if (r.method() !== 'GET') body.push(r.method() + ' ' + r.url()); }); page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await gen(page); const q = await P(page); expect(q.features.length).toBeGreaterThan(8); expect(q.interp.parts.length).toBeGreaterThanOrEqual(2); expect(q.interp.title.length).toBeGreaterThan(15);
  for (const f of q.features) { expect(f.evidence.length, f.id).toBeGreaterThan(5); expect(f.conf).toBeGreaterThan(0); expect(f.conf).toBeLessThanOrEqual(1); }
  const used = new Set(q.features.map((f: any) => f.item)); for (const i of q.interp.items) expect(used.has(i.id) || i.fig === 'blanc', i.label).toBeTruthy(); // jamais d'entrée de légende vide
  expect(q.features.some((f: any) => f.cat === 'glacier')).toBeFalsy();
  const svg = (await dl(page, 'SVG modifiable')).toString(); expect(svg).toContain('<svg'); expect(svg).toContain('Légende'); expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
  const png = await dl(page, 'Image PNG'); expect(png.subarray(1, 4).toString()).toBe('PNG'); expect(png.readUInt32BE(16)).toBeGreaterThan(3000);
  for (const n of ['PDF A4 paysage', 'Fiche de révision', 'Modèle à recopier']) { const f = await dl(page, n); expect(f.subarray(0, 4).toString(), n).toBe('%PDF'); expect(f.length, n).toBeGreaterThan(8000); }
  const js = JSON.parse((await dl(page, 'Fichier de projet')).toString()); expect(js).toBeTruthy(); expect(ext).toEqual([]); expect(body).toEqual([]); expect(errs).toEqual([]);
});
test('édition, annulation, sauvegarde locale et réouverture', async ({ page }) => {
  await gen(page); const n0 = (await P(page)).features.length; const t = page.locator('.pan textarea').first(); await t.fill('Un titre corrigé'); expect((await P(page)).interp.title).toBe('Un titre corrigé');
  const z = page.locator('[data-testid=croquis] [data-id]').first(); await z.dispatchEvent('pointerdown', { pointerId: 1, clientX: 600, clientY: 300, bubbles: true }); await z.dispatchEvent('pointerup', { pointerId: 1, clientX: 600, clientY: 300, bubbles: true }); await expect(page.locator('.card.sel')).toBeVisible(); await expect(page.locator('.card.sel')).toContainText('Confiance');
  await page.locator('.card.sel').getByRole('button', { name: 'Supprimer' }).click(); expect((await P(page)).features.length).toBe(n0 - 1); await page.getByRole('button', { name: 'Annuler' }).click(); expect((await P(page)).features.length).toBe(n0); await page.getByRole('button', { name: 'Rétablir' }).click(); expect((await P(page)).features.length).toBe(n0 - 1);
  await page.getByRole('button', { name: 'Ligne', exact: true }).click(); const b = (await page.getByTestId('croquis').boundingBox())!; await page.mouse.click(b.x + b.width * .4, b.y + b.height * .4); await page.mouse.click(b.x + b.width * .5, b.y + b.height * .5); await page.mouse.dblclick(b.x + b.width * .6, b.y + b.height * .45); expect((await P(page)).features.some((f: any) => f.status === 'manuel' && f.kind === 'line')).toBeTruthy();
  await page.waitForTimeout(1300); await page.reload(); await page.click('.saved .link'); await expect(page.getByTestId('croquis')).toBeVisible(); expect((await P(page)).interp.title).toBe('Un titre corrigé');
});
test('échecs annoncés sans croquis inventé', async ({ page }) => {
  await page.goto('./'); const up = (name: string, mimeType: string, buffer: Buffer) => page.setInputFiles('.drop input', { name, mimeType, buffer });
  await up('x.jpg', 'image/jpeg', Buffer.from('%PDF-1.4 essai')); await expect(page.getByRole('alert')).toContainText('PDF'); await up('x.jpg', 'image/jpeg', Buffer.from('bonjour tout le monde')); await expect(page.getByRole('alert')).toContainText('Format non reconnu'); await up('x.png', 'image/png', Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(200)])); await expect(page.getByRole('alert')).toContainText('illisible');
  const blank = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 900; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 900); return c.toDataURL().split(',')[1]; }); await up('blanc.png', 'image/png', Buffer.from(blank, 'base64')); await page.waitForSelector('.drop img'); await page.click('text=Générer mon croquis'); await expect(page.getByRole('alert')).toContainText('Aucun croquis', { timeout: 120000 });
});
test('hors connexion après la première utilisation', async ({ page, context }) => { await gen(page); await page.reload(); await page.waitForTimeout(800); await gen(page); await page.waitForTimeout(500); await context.setOffline(true); await gen(page); await context.setOffline(false); });

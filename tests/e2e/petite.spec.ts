import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
/** Petite image, comme les extraits promotionnels de TOP 25 : l'outil prévient, s'abstient et le dit sur la feuille. L'image vient du Plan IGN (Licence Ouverte), réduite ici ; aucune TOP 25 n'est embarquée. */
test('petite image : avertissement, réseaux et bâti à vérifier, routes réelles gardées', async ({ page }) => {
  await page.goto('./'); const b64 = readFileSync('corpus/images/grenoble_plan.jpg').toString('base64');
  const r = await page.evaluate(async b => { const i = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + b)).blob()), c = document.createElement('canvas'); c.width = c.height = 800; const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 800, 800); return c.toDataURL('image/png').split(',')[1]; }, b64).catch(() => null); expect(r).toBeTruthy();
  await page.setInputFiles('.drop input', { name: 'petite.png', mimeType: 'image/png', buffer: Buffer.from(r!, 'base64') }); await expect(page.getByTestId('petite')).toContainText('800 × 800');
  await page.locator('.mode', { hasText: 'Synthèse' }).click(); await page.click('text=Générer mon croquis'); await expect(page.getByTestId('croquis')).toBeVisible({ timeout: 170000 });
  const P = await page.evaluate(() => (globalThis as any).__atelier.project), V = P.features.filter((f: any) => !f.hidden); expect(P.interp.uncertainties.join(' ')).toContain('Image de petite taille'); expect(V.filter((f: any) => f.cat === 'syn_route').length, 'les vraies routes ne sont pas prises pour des courbes de niveau').toBeGreaterThan(1);
  for (const f of V.filter((f: any) => /syn_(rail|route|riviere|pole|bati)/.test(f.cat))) expect(f.status, f.cat).toBe('incertain');
});

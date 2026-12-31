import { expect, test } from '@playwright/test';
test.use({ serviceWorkers: 'block' });
test('le moteur charge la carte Château-Thierry malgré un premier téléchargement WASM en échec', async ({ page, context }) => {
  let appels = 0;
  await context.route('**/ort/ort-wasm-simd-threaded.wasm', async route => {
    appels++;
    // XMLHttpRequest synchrone bloqué : seul le chargement asynchrone par fetch est accepté.
    if (route.request().resourceType() === 'xhr' || appels === 1) await route.abort('failed');
    else await route.continue();
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Château-Thierry', exact: true }).click();
  await page.locator('.mode', {hasText:'Synthèse'}).click();
  await page.getByRole('button', { name: 'Générer mon croquis' }).click();
  await expect(page.getByTestId('croquis')).toBeVisible({timeout:170000});
  expect(appels).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId('niveau')).toContainText('figurés');
});

import { expect, test } from '@playwright/test';
test('mise en page étroite : aucun débordement horizontal, génération possible', async ({ page }) => {
  await page.goto('./'); const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth); expect(await over()).toBeLessThanOrEqual(1); await page.setInputFiles('.drop input', 'corpus/images/chateau_thierry_plan.jpg'); await page.waitForSelector('.drop img'); await page.click('text=Générer mon croquis'); await expect(page.getByTestId('croquis')).toBeVisible({ timeout: 150000 }); expect(await over()).toBeLessThanOrEqual(1);
});

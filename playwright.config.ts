import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
const local = '/opt/pw-browsers/chromium', launchOptions = existsSync(local) ? { executablePath: local } : {};
// Le site est servi depuis dist/ sous un sous-chemin, comme sur GitHub Pages.
export default defineConfig({ testDir: 'tests/e2e', timeout: 180000, workers: 1, reporter: 'list', use: { baseURL: 'http://localhost:4173/atelier-de-croquis/', launchOptions, trace: 'off' },
  webServer: { command: 'node scripts/serve.mjs 4173', port: 4173, reuseExistingServer: true },
  projects: [{ name: 'bureau', use: { viewport: { width: 1440, height: 900 } } }, { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile/ }] });

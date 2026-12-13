import { defineConfig } from '@playwright/test';

// Prueba de humo: compila (npm run build antes) y sirve dist con vite preview.
// En local usa el Chrome instalado; en CI, el Chromium que instala Playwright.
const PORT = 4291;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/Juego3DIA/`,
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/Juego3DIA/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});

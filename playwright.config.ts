// Browser smoke test (issue #15): the production build, served by vite preview.
import { defineConfig } from '@playwright/test';

const URL = 'http://127.0.0.1:4317/';

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'tests/e2e/results',
  globalSetup: './tests/e2e/global-setup.ts',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { outputFolder: 'tests/e2e/report', open: 'never' }]] : 'list',
  use: { baseURL: URL, contextOptions: { reducedMotion: 'reduce' }, trace: 'retain-on-failure' },
  projects: [
    { name: '390px', use: { viewport: { width: 390, height: 844 } } },
    { name: '1280px', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4317 --strictPort',
    url: URL,
    timeout: 120_000,
  },
});

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: 'http://localhost:4173',
    // Optional: point at an already-installed Chromium (e.g. CHROMIUM_PATH=/opt/pw-browsers/chromium in cloud sessions).
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  // Test the production build, not the dev server.
  webServer: {
    command: 'VITE_LOCAL_STORE=1 npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'pixel', use: { ...devices['Pixel 7'] }, testIgnore: /repo-store|crypto/ },
  ],
});

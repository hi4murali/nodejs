import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const repoRoot = path.resolve(__dirname, '..');
const authFile = path.join(__dirname, '.auth', 'user.json');

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4201',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: 'chromium',
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: authFile,
      },
    },
  ],
  webServer: [
    {
      command: 'node apps/api/dist/main',
      cwd: repoRoot,
      url: 'http://localhost:3002/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        DATABASE_URL:
          'postgresql://ledger:ledger_secret@localhost:5434/ledger_test?schema=public',
        PORT: '3002',
        CORS_ORIGIN: 'http://localhost:4201',
        JWT_SECRET: 'e2e-test-secret-key-at-least-32-chars',
        JWT_EXPIRES_IN: '7d',
      },
    },
    {
      command: 'npm run start:e2e -w @ledgerflow/web',
      cwd: repoRoot,
      url: 'http://localhost:4201',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});

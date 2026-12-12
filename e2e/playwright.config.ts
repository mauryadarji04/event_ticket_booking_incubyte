import { defineConfig } from '@playwright/test';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const e2eDb = path.resolve(import.meta.dirname, '.e2e-data', 'e2e.db');

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:5174',
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'npm run start',
      cwd: path.join(root, 'backend'),
      url: 'http://localhost:4100/api/health',
      reuseExistingServer: false,
      env: {
        PORT: '4100',
        DB_PATH: e2eDb,
        JWT_SECRET: 'e2e-test-secret',
        ADMIN_EMAILS: 'admin@example.com',
        NODE_ENV: 'test',
      },
    },
    {
      command: 'npx vite --port 5174 --strictPort --bypass-lock',
      cwd: path.join(root, 'frontend'),
      url: 'http://localhost:5174',
      reuseExistingServer: false,
      env: {
        VITE_API_TARGET: 'http://localhost:4100',
      },
    },
  ],
});

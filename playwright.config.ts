import { defineConfig, devices } from '@playwright/test'

const storageState = process.env.MEDORA_E2E_STORAGE_STATE

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.pw.ts',
  timeout: 60_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:8788',
    storageState: storageState || undefined,
  },
  webServer: {
    command: 'npx wrangler pages dev dist --port 8788',
    url: 'http://127.0.0.1:8788',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})

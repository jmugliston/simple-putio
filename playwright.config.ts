import { defineConfig } from '@playwright/test'

const CI = !!process.env.CI

// Runs against the production build in .output/chrome-mv3 (`pnpm e2e`
// builds it first). Every put.io request is answered by e2e/mock/putio.ts.
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium' }],
})

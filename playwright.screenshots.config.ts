import { defineConfig } from '@playwright/test'

// `pnpm screenshots`: regenerates assets/screenshots from e2e/screenshots.ts.
// Kept out of playwright.config.ts so `pnpm e2e` never rewrites the images.
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'screenshots.ts',
  outputDir: 'test-results/screenshots',
  reporter: 'list',
  projects: [{ name: 'chromium' }],
})

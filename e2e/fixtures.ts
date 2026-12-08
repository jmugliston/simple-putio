import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import {
  chromium,
  expect,
  test as base,
  type BrowserContext,
  type Page,
  type Worker,
} from '@playwright/test'

import { FakePutio, TEST_TOKEN } from './mock/putio'

export { expect }

const EXTENSION_DIR = fileURLToPath(
  new URL('../.output/chrome-mv3', import.meta.url)
)

/** Hosts the extension may talk to; every other request is aborted. */
const API = 'https://api.put.io/'
const DOWNLOAD_HOSTS = /^https:\/\/(cdn|zips)\.put\.io\//

interface Options {
  /** Start each test with a stored access token. Default: true. */
  loggedIn: boolean
}

interface Fixtures {
  putio: FakePutio
  context: BrowserContext
  serviceWorker: Worker
  extensionId: string
  /** Store a token as if the OAuth flow had completed. */
  login: (token?: string) => Promise<void>
  /** Read a value from `chrome.storage` (e.g. `local`, `accessToken`). */
  readStorage: (area: 'local' | 'sync', key: string) => Promise<unknown>
  openPopup: () => Promise<Page>
  openOptions: () => Promise<Page>
}

export const test = base.extend<Fixtures & Options>({
  loggedIn: [true, { option: true }],

  // eslint-disable-next-line no-empty-pattern
  putio: async ({}, use) => {
    const putio = new FakePutio()
    await use(putio)
    expect(putio.unhandled, 'requests the fake put.io did not handle').toEqual(
      []
    )
  },

  context: async ({ putio, deviceScaleFactor, colorScheme }, use) => {
    if (!existsSync(EXTENSION_DIR)) {
      throw new Error(
        `${EXTENSION_DIR} not found: run \`pnpm build\` (or \`pnpm e2e\`) first`
      )
    }
    const context = await chromium.launchPersistentContext('', {
      // The full Chromium build: its headless mode can load extensions
      channel: 'chromium',
      // Playwright's standard `use` options, e.g. for crisp screenshots
      deviceScaleFactor,
      colorScheme,
      args: [
        `--disable-extensions-except=${EXTENSION_DIR}`,
        `--load-extension=${EXTENSION_DIR}`,
      ],
    })

    // Nothing leaves the machine: put.io is faked, everything else is blocked
    await context.route(
      (url) => url.protocol === 'http:' || url.protocol === 'https:',
      async (route) => {
        const request = route.request()
        const url = request.url()
        if (url.startsWith(API)) {
          const { status, json } = putio.handle({
            method: request.method(),
            url,
            headers: await request.allHeaders(),
            body: request.postData(),
          })
          await route.fulfill({ status, json })
        } else if (DOWNLOAD_HOSTS.test(url)) {
          await route.fulfill({ status: 200, body: 'fake file contents' })
        } else {
          await route.abort('blockedbyclient')
        }
      }
    )

    await use(context)
    await context.close()
  },

  serviceWorker: async ({ context }, use) => {
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent('serviceworker'))
    await use(worker)
  },

  extensionId: async ({ serviceWorker }, use) => {
    await use(new URL(serviceWorker.url()).host)
  },

  login: async ({ serviceWorker }, use) => {
    await use(async (token = TEST_TOKEN) => {
      // WXT's `local:accessToken` item (src/lib/storage.ts)
      await serviceWorker.evaluate(
        (value) => chrome.storage.local.set({ accessToken: value }),
        token
      )
    })
  },

  readStorage: async ({ serviceWorker }, use) => {
    await use((area, key) =>
      serviceWorker.evaluate(
        async ([area, key]) => (await chrome.storage[area].get(key))[key],
        [area, key] as const
      )
    )
  },

  openPopup: async ({ context, extensionId, loggedIn, login }, use) => {
    if (loggedIn) await login()
    await use(async () => {
      const page = await context.newPage()
      // The popup's own size (Popup.tsx)
      await page.setViewportSize({ width: 600, height: 560 })
      await page.goto(`chrome-extension://${extensionId}/popup.html`)
      return page
    })
  },

  openOptions: async ({ context, extensionId, loggedIn, login }, use) => {
    if (loggedIn) await login()
    await use(async () => {
      const page = await context.newPage()
      await page.goto(`chrome-extension://${extensionId}/options.html`)
      return page
    })
  },
})

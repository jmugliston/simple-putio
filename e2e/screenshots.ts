/**
 * Generates the README and Chrome Web Store screenshots (1280x800) in
 * assets/screenshots.
 *
 *   pnpm screenshots
 *
 * Each screen is captured from the real popup or options page (backed by the
 * fake put.io API).
 *
 * Chrome styles extension pages with the platform's UI font, so on Linux they
 * would render in Noto Sans. To match Chrome on Windows, the pages use Segoe UI
 * from the Windows fonts folder: run this from WSL or set WINDOWS_FONTS_DIR to
 * a folder containing segoeui.ttf, seguisb.ttf and segoeuib.ttf.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { BrowserContext, Page } from '@playwright/test'

import { makeFile, makeTransfer } from '../src/test/factories'
import { expect, test } from './fixtures'
import type { FakePutio } from './mock/putio'

const OUT_DIR = fileURLToPath(
  new URL('../assets/screenshots/', import.meta.url)
)

const GiB = 1024 ** 3
const MiB = 1024 ** 2

/** An API timestamp (UTC, no zone) `minutes` before now. */
const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString().slice(0, 19)

const ISOS = [
  { name: 'ubuntu-26.10-desktop-amd64.iso', size: 5.9 * GiB, minutes: 2 },
  { name: 'ubuntu-26.10-live-server-amd64.iso', size: 2.1 * GiB, minutes: 3 },
  { name: 'ubuntu-26.04-desktop-amd64.iso', size: 6.2 * GiB, minutes: 26 },
  { name: 'ubuntu-26.04-live-server-amd64.iso', size: 3.2 * GiB, minutes: 27 },
]

function seed(putio: FakePutio, { withFolder = true } = {}) {
  putio.state.account = {
    username: 'ubuntu-fan',
    disk: { size: 100 * GiB, used: 21.4 * GiB, avail: 78.6 * GiB },
  }
  putio.state.files = [
    ...(withFolder
      ? [
          makeFile({
            id: 100,
            name: 'Ubuntu',
            file_type: 'FOLDER',
            size: Math.round(17.4 * GiB),
            created_at: ago(60 * 24 * 3),
          }),
          makeFile({
            id: 101,
            name: 'Older releases',
            parent_id: 100,
            file_type: 'FOLDER',
            size: 0,
          }),
          makeFile({
            id: 102,
            name: 'Flavours',
            parent_id: 100,
            file_type: 'FOLDER',
            size: 0,
          }),
        ]
      : []),
    ...ISOS.map((iso, index) =>
      makeFile({
        id: 200 + index,
        name: iso.name,
        file_type: 'FILE',
        content_type: 'application/x-iso9660-image',
        size: Math.round(iso.size),
        created_at: ago(iso.minutes),
      })
    ),
  ]

  putio.state.transfers = [
    makeTransfer({
      id: 1,
      name: 'ubuntu-24.04.3-desktop-amd64.iso',
      status: 'DOWNLOADING',
      percent_done: 62,
      size: Math.round(6.1 * GiB),
      downloaded: Math.round(3.8 * GiB),
      down_speed: Math.round(48.6 * MiB),
      estimated_time: 48,
      created_at: ago(1),
    }),
    makeTransfer({
      id: 2,
      name: 'ubuntu-24.04.3-live-server-amd64.iso',
      status: 'IN_QUEUE',
      percent_done: 0,
      size: Math.round(3.1 * GiB),
      downloaded: 0,
      down_speed: 0,
      estimated_time: null,
      created_at: ago(1),
    }),
    makeTransfer({
      id: 3,
      name: 'ubuntu-26.04-desktop-amd64.iso',
      status: 'SEEDING',
      percent_done: 100,
      size: Math.round(6.2 * GiB),
      finished_at: ago(26),
      created_at: ago(30),
    }),
    ...ISOS.filter((iso) => !iso.name.startsWith('ubuntu-26.04-desktop')).map(
      (iso, index) =>
        makeTransfer({
          id: 10 + index,
          name: iso.name,
          status: 'COMPLETED',
          percent_done: 100,
          size: Math.round(iso.size),
          finished_at: ago(iso.minutes),
          created_at: ago(iso.minutes + 3),
        })
    ),
  ]
}

const FONTS_DIR = process.env.WINDOWS_FONTS_DIR ?? '/mnt/c/Windows/Fonts'
const SEGOE_UI = [
  { file: 'segoeui.ttf', weight: 400 },
  { file: 'seguisb.ttf', weight: 600 },
  { file: 'segoeuib.ttf', weight: 700 },
]

let segoeCss: string | undefined
function segoeStyles() {
  if (segoeCss) return segoeCss
  const faces = SEGOE_UI.map(({ file, weight }) => {
    const path = join(FONTS_DIR, file)
    if (!existsSync(path)) {
      throw new Error(
        `${path} not found: set WINDOWS_FONTS_DIR to a folder with the Segoe UI fonts`
      )
    }
    const data = readFileSync(path).toString('base64')
    return `@font-face {
      font-family: 'Segoe UI';
      font-weight: ${weight};
      src: url(data:font/ttf;base64,${data}) format('truetype');
    }`
  })
  // Chrome injects `body { font-family: <platform font>; font-size: 75% }`
  // into extension pages; this swaps in the font Chrome uses on Windows.
  segoeCss = `${faces.join('\n')}
    html body { font-family: 'Segoe UI', Tahoma, sans-serif; }`
  return segoeCss
}

/** Render `page` in Segoe UI, as Chrome on Windows would. */
async function useWindowsFont(page: Page) {
  await page.addStyleTag({ content: segoeStyles() })
  await page.evaluate(() => document.fonts.ready)
  return page
}

/*
 * The Chrome Web Store needs screenshots of exactly 1280x800. Pages are laid
 * out in a 1024x640 window at 1.25x, which renders natively at that size.
 */
const STORE = { width: 1024, height: 640, scale: 1.25 }
const BACKGROUND = '#f6f6f7'

/** Wait until `page` has settled, then screenshot its viewport. */
async function settle(page: Page, path?: string) {
  // Let fonts load, the tab-focus refetch settle and animations finish
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState('networkidle')
  await page.mouse.move(0, 0)
  return page.screenshot({ path, animations: 'disabled', caret: 'hide' })
}

/** Save the popup, at its real size, centred on a plain 1280x800 image. */
async function capturePopup(
  context: BrowserContext,
  popup: Page,
  name: string
) {
  const shot = await settle(popup)
  const { width } = popup.viewportSize()!

  const canvas = await context.newPage()
  await canvas.setViewportSize(STORE)
  await canvas.setContent(
    `<body style="margin: 0; height: 100vh; display: grid; place-items: center; background: ${BACKGROUND}">
       <img width="${width}" src="data:image/png;base64,${shot.toString('base64')}">
     </body>`
  )
  await canvas.locator('img').evaluate((img: HTMLImageElement) => img.decode())
  await canvas.screenshot({ path: `${OUT_DIR}${name}` })
  await canvas.close()
}

/** Save a full page, laid out in the 1280x800 window. */
async function capturePage(page: Page, name: string) {
  await page.setViewportSize(STORE)
  await settle(page, `${OUT_DIR}${name}`)
}

test.use({ deviceScaleFactor: STORE.scale, colorScheme: 'light' })

test('files', async ({ context, putio, openPopup }) => {
  seed(putio)
  const popup = await useWindowsFont(await openPopup())
  await expect(popup.getByText(ISOS[0]!.name)).toBeVisible()
  await expect(popup.getByText('% used')).toBeVisible()

  await capturePopup(context, popup, 'open-files.png')
})

test('transfers', async ({ context, putio, openPopup }) => {
  seed(putio)
  const popup = await useWindowsFont(await openPopup())
  await popup.getByRole('tab', { name: 'Transfers' }).click()
  await expect(popup.getByText('2 active · 4 finished')).toBeVisible()

  await capturePopup(context, popup, 'open-transfers.png')
})

test('new folder dialog', async ({ context, putio, openPopup }) => {
  seed(putio, { withFolder: false })
  const popup = await useWindowsFont(await openPopup())
  await expect(popup.getByText(ISOS[0]!.name)).toBeVisible()

  await popup.getByRole('button', { name: 'New folder' }).click()
  await popup.getByLabel('Folder name').fill('Ubuntu')

  await capturePopup(context, popup, 'add-folder.png')
})

test('move dialog', async ({ context, putio, openPopup }) => {
  seed(putio)
  const popup = await useWindowsFont(await openPopup())
  await popup.getByRole('checkbox', { name: `Select ${ISOS[0]!.name}` }).check()
  await popup.getByRole('checkbox', { name: `Select ${ISOS[1]!.name}` }).check()
  await popup.getByRole('button', { name: 'Move', exact: true }).click()

  const dialog = popup.getByRole('dialog', { name: 'Move 2 items' })
  await dialog.getByRole('button', { name: 'Ubuntu' }).click()
  await expect(dialog.getByRole('button', { name: 'Flavours' })).toBeVisible()

  await capturePopup(context, popup, 'move-files.png')
})

test('settings', async ({ putio, openOptions, serviceWorker }) => {
  seed(putio)
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({
      settings: { saveFolderId: 100, saveFolderName: 'Ubuntu' },
    })
  )
  const options = await useWindowsFont(await openOptions())
  await expect(options.getByText('Ubuntu', { exact: true })).toBeVisible()

  await capturePage(options, 'settings.png')
})

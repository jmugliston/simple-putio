import { expect, test } from './fixtures'

const badgeText = (worker: import('@playwright/test').Worker) =>
  worker.evaluate(() => chrome.action.getBadgeText({}))

test('the toolbar badge counts transfers once logged in', async ({
  serviceWorker,
  login,
}) => {
  expect(await badgeText(serviceWorker)).toBe('')

  await login()
  // 1 active (DOWNLOADING) / 1 completed in the default fake account
  await expect.poll(() => badgeText(serviceWorker)).toBe('1/1')
})

test('the badge follows the badge setting', async ({
  serviceWorker,
  login,
}) => {
  await login()
  await expect.poll(() => badgeText(serviceWorker)).toBe('1/1')

  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({ settings: { badgeMode: 'active' } })
  )
  await expect.poll(() => badgeText(serviceWorker)).toBe('1')

  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({ settings: { badgeMode: 'off' } })
  )
  await expect.poll(() => badgeText(serviceWorker)).toBe('')
})

test('logging out clears the badge', async ({ serviceWorker, login }) => {
  await login()
  await expect.poll(() => badgeText(serviceWorker)).toBe('1/1')

  await serviceWorker.evaluate(() => chrome.storage.local.remove('accessToken'))
  await expect.poll(() => badgeText(serviceWorker)).toBe('')
})

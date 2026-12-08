import { fakeBrowser } from 'wxt/testing/fake-browser'

import {
  accessTokenItem,
  DEFAULT_SETTINGS,
  getSettings,
  LEGACY_TOKEN_GRACE_MS,
  migrateLegacyToken,
  removeLegacyToken,
  updateSettings,
  watchSettings,
} from './storage'

describe('migrateLegacyToken', () => {
  const syncToken = async () =>
    (await fakeBrowser.storage.sync.get('accessToken')).accessToken

  it('copies a v2 token from sync to local storage', async () => {
    await fakeBrowser.storage.sync.set({ accessToken: 'old' })
    await migrateLegacyToken()
    expect(await accessTokenItem.getValue()).toBe('old')
  })

  it('keeps the synced copy during the grace period for other browsers', async () => {
    await fakeBrowser.storage.sync.set({ accessToken: 'old' })
    const start = Date.parse('2026-12-01T00:00:00Z')
    await migrateLegacyToken(start)
    await migrateLegacyToken(start + LEGACY_TOKEN_GRACE_MS - 1)
    expect(await syncToken()).toBe('old')

    await migrateLegacyToken(start + LEGACY_TOKEN_GRACE_MS)
    expect(await syncToken()).toBeUndefined()
    expect(await accessTokenItem.getValue()).toBe('old')
  })

  it('only imports once, so logging out sticks', async () => {
    await fakeBrowser.storage.sync.set({ accessToken: 'old' })
    await migrateLegacyToken()
    await accessTokenItem.removeValue()
    await migrateLegacyToken()
    expect(await accessTokenItem.getValue()).toBeNull()
  })

  it('keeps an existing local token', async () => {
    await accessTokenItem.setValue('new')
    await fakeBrowser.storage.sync.set({ accessToken: 'old' })
    await migrateLegacyToken()
    expect(await accessTokenItem.getValue()).toBe('new')
  })

  it('does nothing without a legacy token', async () => {
    await migrateLegacyToken()
    expect(await accessTokenItem.getValue()).toBeNull()
  })

  it('removes the legacy token on request', async () => {
    await fakeBrowser.storage.sync.set({ accessToken: 'old' })
    await removeLegacyToken()
    expect(await syncToken()).toBeUndefined()
  })
})

describe('settings', () => {
  it('defaults every value', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('merges updates with defaults', async () => {
    await updateSettings({ badgeMode: 'off' })
    expect(await getSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      badgeMode: 'off',
    })
  })

  it('notifies watchers with complete settings', async () => {
    const callback = vi.fn()
    const unwatch = watchSettings(callback)
    await updateSettings({ pollIntervalSeconds: 10 })
    expect(callback).toHaveBeenCalledWith({
      ...DEFAULT_SETTINGS,
      pollIntervalSeconds: 10,
    })
    unwatch()
  })
})

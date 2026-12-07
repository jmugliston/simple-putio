import { fakeBrowser } from 'wxt/testing/fake-browser'

import {
  accessTokenItem,
  DEFAULT_SETTINGS,
  getSettings,
  migrateLegacyToken,
  updateSettings,
  watchSettings,
} from './storage'

describe('migrateLegacyToken', () => {
  it('moves a v2 token from sync to local storage', async () => {
    await fakeBrowser.storage.sync.set({ accessToken: 'old' })
    await migrateLegacyToken()
    expect(await accessTokenItem.getValue()).toBe('old')
    expect(await fakeBrowser.storage.sync.get('accessToken')).toEqual({})
  })

  it('keeps an existing local token', async () => {
    await accessTokenItem.setValue('new')
    await fakeBrowser.storage.sync.set({ accessToken: 'old' })
    await migrateLegacyToken()
    expect(await accessTokenItem.getValue()).toBe('new')
    expect(await fakeBrowser.storage.sync.get('accessToken')).toEqual({})
  })

  it('does nothing without a legacy token', async () => {
    await migrateLegacyToken()
    expect(await accessTokenItem.getValue()).toBeNull()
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

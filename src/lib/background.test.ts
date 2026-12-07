import { fakeBrowser } from 'wxt/testing/fake-browser'

import { createFakeClient, makeTransfer, type FakeClient } from '@/test/utils'
import {
  BADGE_ALARM,
  createContextMenu,
  LEGACY_ALARM,
  linksFromClick,
  migrateFromV2,
  refreshBadge,
  requestBadgeRefresh,
  scheduleBadgeAlarm,
  sendToPutio,
} from './background'
import { UnauthorizedError } from './putio/errors'
import { accessTokenItem, updateSettings } from './storage'

let client: FakeClient

vi.mock('./putio/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./putio/client')>()),
  createPutioClient: () => client,
}))

const notifications = async () =>
  vi.mocked(fakeBrowser.notifications.create).mock.calls.map((call) => call[0])

beforeEach(async () => {
  client = createFakeClient()
  fakeBrowser.runtime.getURL = vi.fn(
    (path: string) => `chrome-extension://id${path}`
  )
  vi.spyOn(fakeBrowser.notifications, 'create')
})

describe('refreshBadge', () => {
  it('clears the badge when logged out', async () => {
    await fakeBrowser.action.setBadgeText({ text: '9' })
    await refreshBadge()
    expect(await fakeBrowser.action.getBadgeText({})).toBe('')
    expect(client.listTransfers).not.toHaveBeenCalled()
  })

  it('shows transfer counts', async () => {
    await accessTokenItem.setValue('tok')
    client.listTransfers.mockResolvedValue([
      makeTransfer({ status: 'DOWNLOADING' }),
      makeTransfer({ status: 'COMPLETED' }),
    ])
    await refreshBadge()
    expect(await fakeBrowser.action.getBadgeText({})).toBe('1/1')
  })

  it('respects the badge mode', async () => {
    await accessTokenItem.setValue('tok')
    await updateSettings({ badgeMode: 'off' })
    await refreshBadge()
    expect(client.listTransfers).not.toHaveBeenCalled()
  })

  it('logs out on 401', async () => {
    await accessTokenItem.setValue('tok')
    client.listTransfers.mockRejectedValue(new UnauthorizedError())
    await refreshBadge()
    expect(await accessTokenItem.getValue()).toBeNull()
  })

  it('keeps the session on other errors', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await accessTokenItem.setValue('tok')
    client.listTransfers.mockRejectedValue(new Error('offline'))
    await refreshBadge()
    expect(await accessTokenItem.getValue()).toBe('tok')
    expect(warn).toHaveBeenCalled()
  })
})

describe('scheduleBadgeAlarm', () => {
  beforeEach(() => {
    fakeBrowser.alarms.clear = vi.fn().mockResolvedValue(true)
  })

  it('creates a periodic alarm from settings', async () => {
    await updateSettings({ badgeIntervalMinutes: 5 })
    await scheduleBadgeAlarm()
    const alarms = await fakeBrowser.alarms.getAll()
    expect(alarms).toEqual([
      expect.objectContaining({ name: BADGE_ALARM, periodInMinutes: 5 }),
    ])
  })

  it('does not schedule when the badge is off', async () => {
    await updateSettings({ badgeMode: 'off' })
    await scheduleBadgeAlarm()
    expect(await fakeBrowser.alarms.getAll()).toEqual([])
    expect(fakeBrowser.alarms.clear).toHaveBeenCalledWith(BADGE_ALARM)
  })
})

describe('context menu', () => {
  it('registers for links and selections', async () => {
    fakeBrowser.contextMenus.removeAll = vi.fn().mockResolvedValue(undefined)
    fakeBrowser.contextMenus.create = vi.fn()
    await createContextMenu()
    expect(fakeBrowser.contextMenus.removeAll).toHaveBeenCalled()
    expect(fakeBrowser.contextMenus.create).toHaveBeenCalledWith(
      expect.objectContaining({ contexts: ['link', 'selection'] })
    )
  })

  it('prefers the link over the selection', () => {
    expect(
      linksFromClick({
        menuItemId: 'x',
        editable: false,
        pageUrl: '',
        linkUrl: 'https://link',
        selectionText: 'magnet:?xt=urn:btih:abc',
      })
    ).toEqual(['https://link'])
    expect(
      linksFromClick({
        menuItemId: 'x',
        editable: false,
        pageUrl: '',
        selectionText: 'a magnet:?xt=urn:btih:abc b',
      })
    ).toEqual(['magnet:?xt=urn:btih:abc'])
    expect(
      linksFromClick({ menuItemId: 'x', editable: false, pageUrl: '' })
    ).toEqual([])
  })
})

describe('sendToPutio', () => {
  it('explains when no links were found', async () => {
    await sendToPutio([])
    expect(await notifications()).toEqual([
      expect.objectContaining({ title: 'No link found' }),
    ])
  })

  it('asks the user to log in first', async () => {
    await sendToPutio(['https://x'])
    expect(client.addTransfer).not.toHaveBeenCalled()
    expect(await notifications()).toEqual([
      expect.objectContaining({ title: 'Not logged in' }),
    ])
  })

  it('adds every link to the configured folder', async () => {
    await accessTokenItem.setValue('tok')
    await updateSettings({ saveFolderId: 9, saveFolderName: 'Movies' })
    await sendToPutio(['https://a', 'magnet:?xt=b'], { refreshDelayMs: 0 })
    expect(client.addTransfer).toHaveBeenCalledWith('https://a', 9)
    expect(client.addTransfer).toHaveBeenCalledWith('magnet:?xt=b', 9)
    expect(await notifications()).toEqual([
      expect.objectContaining({
        title: 'Sent 2 links to put.io',
        message: 'Saving to Movies',
      }),
    ])
    expect(client.listTransfers).toHaveBeenCalled()
  })

  it('can skip the success notification', async () => {
    await accessTokenItem.setValue('tok')
    await updateSettings({ notifyOnAdd: false })
    await sendToPutio(['https://a'], { refreshDelayMs: 0 })
    expect(await notifications()).toEqual([])
  })

  it('reports failures', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await accessTokenItem.setValue('tok')
    await updateSettings({ notifyOnAdd: false })
    client.addTransfer.mockRejectedValue(new Error('Invalid URL'))
    await sendToPutio(['https://bad'], { refreshDelayMs: 0 })
    expect(await notifications()).toEqual([
      expect.objectContaining({
        title: 'Could not send link',
        message: 'Invalid URL',
      }),
    ])
  })

  it('reports partial failures', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await accessTokenItem.setValue('tok')
    await updateSettings({ notifyOnAdd: false })
    client.addTransfer
      .mockResolvedValueOnce(makeTransfer())
      .mockRejectedValueOnce(new Error('Nope'))
    await sendToPutio(['https://a', 'https://b'], { refreshDelayMs: 0 })
    expect(await notifications()).toEqual([
      expect.objectContaining({ title: '1 of 2 links failed' }),
    ])
  })

  it('logs out when the session expired', async () => {
    await accessTokenItem.setValue('tok')
    client.addTransfer.mockRejectedValue(new UnauthorizedError())
    await sendToPutio(['https://a'])
    expect(await accessTokenItem.getValue()).toBeNull()
    expect(await notifications()).toEqual([
      expect.objectContaining({ title: 'Session expired' }),
    ])
  })
})

describe('requestBadgeRefresh', () => {
  it('ignores a missing receiver', async () => {
    fakeBrowser.runtime.sendMessage = vi
      .fn()
      .mockRejectedValue(new Error('no receiver'))
    await expect(requestBadgeRefresh()).resolves.toBeUndefined()
    expect(fakeBrowser.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'refresh-badge',
    })
  })
})

describe('migrateFromV2', () => {
  it('imports the v2 token and removes the v2 alarm', async () => {
    fakeBrowser.alarms.clear = vi.fn().mockResolvedValue(true)
    await fakeBrowser.storage.sync.set({ accessToken: 'v2-token' })
    await migrateFromV2()
    expect(await accessTokenItem.getValue()).toBe('v2-token')
    expect(fakeBrowser.alarms.clear).toHaveBeenCalledWith(LEGACY_ALARM)
  })
})

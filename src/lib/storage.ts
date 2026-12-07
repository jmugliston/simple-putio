import { storage } from 'wxt/utils/storage'

export type BadgeMode = 'all' | 'active' | 'off'

export interface Settings {
  /** Folder new transfers are saved to (0 = put.io default). */
  saveFolderId: number
  saveFolderName: string
  /** How often the popup refreshes, in seconds. */
  pollIntervalSeconds: number
  /** How often the toolbar badge refreshes, in minutes. */
  badgeIntervalMinutes: number
  badgeMode: BadgeMode
  notifyOnAdd: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  saveFolderId: 0,
  saveFolderName: 'Your Files',
  pollIntervalSeconds: 5,
  badgeIntervalMinutes: 1,
  badgeMode: 'all',
  notifyOnAdd: true,
}

/**
 * The OAuth token lives in local storage: it should stay on this device and
 * not be synced to every browser signed in to the same Google account.
 */
export const accessTokenItem = storage.defineItem<string | null>(
  'local:accessToken',
  { fallback: null }
)

/** v2 stored the token in sync storage under the same key. */
const legacyAccessTokenItem = storage.defineItem<string | null>(
  'sync:accessToken',
  { fallback: null }
)

export const settingsItem = storage.defineItem<Partial<Settings>>(
  'sync:settings',
  { fallback: {} }
)

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await settingsItem.getValue()) }
}

export async function updateSettings(patch: Partial<Settings>) {
  const current = await getSettings()
  const next = { ...current, ...patch }
  await settingsItem.setValue(next)
  return next
}

export function watchSettings(callback: (settings: Settings) => void) {
  return settingsItem.watch((value) =>
    callback({ ...DEFAULT_SETTINGS, ...value })
  )
}

/** Move a token saved by v2 into local storage and delete the synced copy. */
export async function migrateLegacyToken() {
  const legacy = await legacyAccessTokenItem.getValue()
  if (!legacy) return
  if (!(await accessTokenItem.getValue())) {
    await accessTokenItem.setValue(legacy)
  }
  await legacyAccessTokenItem.removeValue()
}

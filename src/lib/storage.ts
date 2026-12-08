import { storage } from 'wxt/utils/storage'

import type { Theme } from './theme'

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
  theme: Theme
}

export const DEFAULT_SETTINGS: Settings = {
  saveFolderId: 0,
  saveFolderName: 'Your Files',
  pollIntervalSeconds: 5,
  badgeIntervalMinutes: 1,
  badgeMode: 'all',
  notifyOnAdd: true,
  theme: 'system',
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

/**
 * How long a v2 token stays in sync storage after this device migrates it, so
 * the user's other browsers can migrate too before it is deleted.
 */
export const LEGACY_TOKEN_GRACE_MS = 14 * 24 * 60 * 60 * 1000

const legacyMigratedAtItem = storage.defineItem<number | null>(
  'local:legacyTokenMigratedAt',
  { fallback: null }
)

/**
 * Copy a token saved by v2 (in sync storage) into local storage, once.
 *
 * The synced copy is kept for a grace period, because deleting it straight
 * away would log out the user's other browsers before they update.
 */
export async function migrateLegacyToken(now = Date.now()) {
  const legacy = await legacyAccessTokenItem.getValue()
  if (!legacy) return

  let migratedAt = await legacyMigratedAtItem.getValue()
  if (migratedAt === null) {
    if (!(await accessTokenItem.getValue())) {
      await accessTokenItem.setValue(legacy)
    }
    migratedAt = now
    await legacyMigratedAtItem.setValue(migratedAt)
  }

  if (now - migratedAt >= LEGACY_TOKEN_GRACE_MS) {
    await legacyAccessTokenItem.removeValue()
  }
}

/** Delete the v2 synced token (e.g. on logout) so it cannot be re-imported. */
export const removeLegacyToken = () => legacyAccessTokenItem.removeValue()

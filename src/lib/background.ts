import { browser, type Browser } from 'wxt/browser'

import { logout } from './auth'
import { applyBadge, clearBadge, computeBadge } from './badge'
import { extractLinks } from './links'
import { createPutioClient } from './putio/client'
import { errorMessage, isUnauthorized } from './putio/errors'
import { accessTokenItem, getSettings, migrateLegacyToken } from './storage'

export const BADGE_ALARM = 'refresh-badge'
export const CONTEXT_MENU_ID = 'send-to-putio'

export type RuntimeMessage = { type: 'refresh-badge' }

/** Ask the background to refresh the badge now (e.g. after a popup action). */
export const requestBadgeRefresh = () =>
  browser.runtime
    .sendMessage({ type: 'refresh-badge' } satisfies RuntimeMessage)
    .catch(() => undefined)

async function getClient() {
  const token = await accessTokenItem.getValue()
  return token ? createPutioClient({ token }) : null
}

export function notify(title: string, message: string) {
  return browser.notifications.create({
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icon/128.png'),
    title,
    message,
  })
}

export async function refreshBadge() {
  const settings = await getSettings()
  const client = await getClient()
  if (!client || settings.badgeMode === 'off') {
    await clearBadge()
    return
  }
  try {
    const transfers = await client.listTransfers()
    await applyBadge(computeBadge(transfers, settings.badgeMode))
  } catch (error) {
    if (isUnauthorized(error)) {
      await logout()
    } else {
      console.warn('Failed to refresh badge', error)
    }
  }
}

export async function scheduleBadgeAlarm() {
  const { badgeMode, badgeIntervalMinutes } = await getSettings()
  await browser.alarms.clear(BADGE_ALARM)
  if (badgeMode === 'off') return
  const period = Math.max(0.5, badgeIntervalMinutes)
  await browser.alarms.create(BADGE_ALARM, {
    delayInMinutes: period,
    periodInMinutes: period,
  })
}

/** The alarm v2 used for its badge; it can survive the update to v3. */
export const LEGACY_ALARM = 'getTransfers'

/** Carry state over from v2: the login token, and drop its old alarm. */
export async function migrateFromV2() {
  await migrateLegacyToken()
  await browser.alarms.clear(LEGACY_ALARM)
}

export async function createContextMenu() {
  // Menus survive extension updates; recreate to avoid duplicate-id errors
  await browser.contextMenus.removeAll()
  browser.contextMenus.create({
    id: CONTEXT_MENU_ID,
    title: 'Send to put.io',
    contexts: ['link', 'selection'],
  })
}

export function linksFromClick(info: Browser.contextMenus.OnClickData) {
  if (info.linkUrl) return [info.linkUrl]
  if (info.selectionText) return extractLinks(info.selectionText)
  return []
}

export async function sendToPutio(
  urls: string[],
  { refreshDelayMs = 1000 } = {}
) {
  if (urls.length === 0) {
    await notify(
      'No link found',
      'The selected text does not contain a magnet link or URL.'
    )
    return
  }

  const client = await getClient()
  if (!client) {
    await notify(
      'Not logged in',
      'Open simple put.io from the toolbar and log in to send links.'
    )
    return
  }

  const { saveFolderId, saveFolderName, notifyOnAdd } = await getSettings()
  const results = await Promise.allSettled(
    urls.map((url) => client.addTransfer(url, saveFolderId))
  )

  const failures = results.filter(
    (r): r is PromiseRejectedResult => r.status === 'rejected'
  )
  const sent = results.length - failures.length

  if (failures.some((f) => isUnauthorized(f.reason))) {
    await logout()
    await notify(
      'Session expired',
      'Your put.io session has expired. Open simple put.io to log in again.'
    )
    return
  }

  if (failures.length > 0) {
    console.error('Failed to add transfers', failures)
    await notify(
      failures.length === 1 && sent === 0
        ? 'Could not send link'
        : `${failures.length} of ${results.length} links failed`,
      errorMessage(failures[0]!.reason)
    )
  }

  if (sent > 0 && notifyOnAdd) {
    await notify(
      sent === 1 ? 'Sent to put.io' : `Sent ${sent} links to put.io`,
      `Saving to ${saveFolderName}`
    )
  }

  if (sent > 0) {
    await new Promise((resolve) => setTimeout(resolve, refreshDelayMs))
    await refreshBadge()
  }
}

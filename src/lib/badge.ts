import { browser } from 'wxt/browser'

import type { Transfer, TransferStatus } from './putio/types'
import type { BadgeMode } from './storage'

export const BADGE_COLORS = {
  ACTIVE: '#f59e0b',
  DONE: '#16a34a',
} as const

export const ACTIVE_STATUSES: TransferStatus[] = [
  'IN_QUEUE',
  'WAITING',
  'PREPARING_DOWNLOAD',
  'DOWNLOADING',
  'COMPLETING',
]

export interface Badge {
  text: string
  color?: string
}

/**
 * - active + completed → "2/3" (amber)
 * - completed only     → "3" (green)
 * - active only        → "2" (amber)
 * - nothing            → "" (hidden)
 */
export function computeBadge(
  transfers: Pick<Transfer, 'status'>[],
  mode: BadgeMode = 'all'
): Badge {
  if (mode === 'off') return { text: '' }

  const active = transfers.filter((t) =>
    ACTIVE_STATUSES.includes(t.status)
  ).length
  const completed =
    mode === 'all'
      ? transfers.filter((t) => t.status === 'COMPLETED').length
      : 0

  if (active > 0 && completed > 0) {
    return { text: `${active}/${completed}`, color: BADGE_COLORS.ACTIVE }
  }
  if (completed > 0) {
    return { text: String(completed), color: BADGE_COLORS.DONE }
  }
  if (active > 0) {
    return { text: String(active), color: BADGE_COLORS.ACTIVE }
  }
  return { text: '' }
}

export async function applyBadge({ text, color }: Badge) {
  await browser.action.setBadgeText({ text })
  if (color) {
    await browser.action.setBadgeBackgroundColor({ color })
  }
}

export const clearBadge = () => applyBadge({ text: '' })

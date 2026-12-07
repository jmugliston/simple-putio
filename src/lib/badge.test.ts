import { fakeBrowser } from 'wxt/testing/fake-browser'

import type { TransferStatus } from './putio/types'
import { applyBadge, BADGE_COLORS, computeBadge } from './badge'

const t = (...statuses: TransferStatus[]) =>
  statuses.map((status) => ({ status }))

describe('computeBadge', () => {
  it('shows active/completed when both exist', () => {
    expect(computeBadge(t('DOWNLOADING', 'IN_QUEUE', 'COMPLETED'))).toEqual({
      text: '2/1',
      color: BADGE_COLORS.ACTIVE,
    })
  })

  it('shows completed count in green', () => {
    expect(computeBadge(t('COMPLETED', 'COMPLETED', 'SEEDING'))).toEqual({
      text: '2',
      color: BADGE_COLORS.DONE,
    })
  })

  it('shows active count in amber', () => {
    expect(computeBadge(t('COMPLETING', 'ERROR'))).toEqual({
      text: '1',
      color: BADGE_COLORS.ACTIVE,
    })
  })

  it('hides when nothing is happening', () => {
    expect(computeBadge(t('ERROR', 'SEEDING'))).toEqual({ text: '' })
    expect(computeBadge([])).toEqual({ text: '' })
  })

  it('counts only active transfers in active mode', () => {
    expect(computeBadge(t('DOWNLOADING', 'COMPLETED'), 'active')).toEqual({
      text: '1',
      color: BADGE_COLORS.ACTIVE,
    })
    expect(computeBadge(t('COMPLETED'), 'active')).toEqual({ text: '' })
  })

  it('is hidden when off', () => {
    expect(computeBadge(t('DOWNLOADING'), 'off')).toEqual({ text: '' })
  })
})

describe('applyBadge', () => {
  it('sets text and colour', async () => {
    await applyBadge({ text: '4', color: BADGE_COLORS.ACTIVE })
    expect(await fakeBrowser.action.getBadgeText({})).toBe('4')
  })
})

import {
  diskUsage,
  formatBytes,
  formatDuration,
  formatRelativeTime,
  formatSpeed,
  parseApiDate,
  transferStatus,
  truncate,
} from './format'

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [null, '0 B'],
    [-5, '0 B'],
    [512, '512 B'],
    [1024, '1 KiB'],
    [1536, '1.5 KiB'],
    [5 * 1024 ** 3, '5 GiB'],
    [1024 ** 8, '1048576 EiB'],
  ])('formats %s as %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected)
  })

  it('formats speed', () => {
    expect(formatSpeed(2048)).toBe('2 KiB/s')
  })
})

describe('formatDuration', () => {
  it.each([
    [null, ''],
    [-1, ''],
    [Infinity, ''],
    [0.2, '1s'],
    [45, '45s'],
    [90, '2m'],
    [3 * 3600 + 15 * 60, '3h 15m'],
    [26 * 3600, '1d 2h'],
  ])('formats %s as %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected)
  })
})

describe('parseApiDate', () => {
  it('treats zone-less timestamps as UTC', () => {
    expect(parseApiDate('2026-01-02T03:04:05')?.toISOString()).toBe(
      '2026-01-02T03:04:05.000Z'
    )
  })

  it('respects explicit zones', () => {
    expect(parseApiDate('2026-01-02T03:04:05+01:00')?.toISOString()).toBe(
      '2026-01-02T02:04:05.000Z'
    )
  })

  it('handles empty and invalid values', () => {
    expect(parseApiDate(null)).toBeNull()
    expect(parseApiDate('nope')).toBeNull()
  })
})

describe('formatRelativeTime', () => {
  const now = Date.parse('2026-06-01T12:00:00Z')
  const ago = (seconds: number) => new Date(now - seconds * 1000)

  it('describes recent times', () => {
    expect(formatRelativeTime(ago(10), now)).toBe('just now')
    expect(formatRelativeTime(ago(5 * 60), now)).toMatch(/5 minutes ago/)
    expect(formatRelativeTime(ago(2 * 3600), now)).toMatch(/2 hours ago/)
    expect(formatRelativeTime(ago(3 * 86400), now)).toMatch(/3 days ago/)
    expect(formatRelativeTime(null)).toBe('')
  })
})

describe('transferStatus', () => {
  it('maps known statuses', () => {
    expect(transferStatus('SEEDING')).toEqual({
      label: 'Finished & seeding',
      tone: 'success',
    })
  })

  it('passes unknown statuses through', () => {
    expect(transferStatus('NEW_THING')).toEqual({
      label: 'NEW_THING',
      tone: 'pending',
    })
  })
})

describe('diskUsage', () => {
  it('computes the used percentage', () => {
    expect(diskUsage({ disk: { used: 25, avail: 75, size: 100 } })).toEqual({
      usedPercent: 25,
      used: 25,
      avail: 75,
      total: 100,
    })
  })

  it('handles missing size and empty disks', () => {
    expect(
      diskUsage({ disk: { used: 1, avail: 3, size: 0 } }).usedPercent
    ).toBe(25)
    expect(
      diskUsage({ disk: { used: 0, avail: 0, size: 0 } }).usedPercent
    ).toBe(0)
  })
})

describe('truncate', () => {
  it('leaves short text alone', () => {
    expect(truncate('Movies', 24)).toBe('Movies')
    expect(truncate('a'.repeat(24), 24)).toBe('a'.repeat(24))
  })

  it('shortens long text to the limit with an ellipsis', () => {
    const out = truncate('A very long folder name that keeps going', 24)
    expect(out).toBe('A very long folder name…')
    expect(out).toHaveLength(24)
  })

  it('does not leave a space before the ellipsis', () => {
    expect(truncate('Hello world again', 7)).toBe('Hello…')
  })
})

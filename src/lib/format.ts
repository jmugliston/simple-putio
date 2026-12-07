import type { AccountInfo, TransferStatus } from './putio/types'

const BYTE_UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB']

/** Shortens text to at most `max` characters, ending with an ellipsis. */
export const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text

export function formatBytes(bytes: number | null | undefined, decimals = 1) {
  if (!bytes || bytes < 0) return '0 B'
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    BYTE_UNITS.length - 1
  )
  const value = bytes / 1024 ** i
  return `${parseFloat(value.toFixed(i === 0 ? 0 : Math.max(0, decimals)))} ${BYTE_UNITS[i]}`
}

export const formatSpeed = (bytesPerSecond: number | null | undefined) =>
  `${formatBytes(bytesPerSecond)}/s`

export function formatDuration(seconds: number | null | undefined) {
  if (seconds == null || seconds < 0 || !Number.isFinite(seconds)) return ''
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ${minutes % 60}m`
  return `${Math.floor(hours / 24)}d ${hours % 24}h`
}

/** put.io timestamps have no zone designator but are UTC. */
export function parseApiDate(value: string | null | undefined) {
  if (!value) return null
  const hasZone = /(?:Z|[+-]\d\d:?\d\d)$/i.test(value)
  const time = Date.parse(hasZone ? value : `${value}Z`)
  return Number.isNaN(time) ? null : new Date(time)
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
]

const relativeFormatter = new Intl.RelativeTimeFormat(undefined, {
  numeric: 'auto',
})

export function formatRelativeTime(date: Date | null, now = Date.now()) {
  if (!date) return ''
  const diffSeconds = (date.getTime() - now) / 1000
  const abs = Math.abs(diffSeconds)
  if (abs < 60) return 'just now'
  for (const [unit, size] of RELATIVE_UNITS) {
    if (abs >= size) {
      return relativeFormatter.format(Math.round(diffSeconds / size), unit)
    }
  }
  return 'just now'
}

export type StatusTone = 'success' | 'progress' | 'pending' | 'danger'

export const TRANSFER_STATUS: Record<
  TransferStatus,
  { label: string; tone: StatusTone }
> = {
  COMPLETED: { label: 'Completed', tone: 'success' },
  SEEDING: { label: 'Finished & seeding', tone: 'success' },
  COMPLETING: { label: 'Completing', tone: 'progress' },
  DOWNLOADING: { label: 'Downloading', tone: 'progress' },
  PREPARING_DOWNLOAD: { label: 'Preparing download', tone: 'progress' },
  WAITING: { label: 'Waiting', tone: 'pending' },
  WAITING_FOR_COMPLETE_QUEUE: {
    label: 'Waiting for complete queue',
    tone: 'pending',
  },
  WAITING_FOR_DOWNLOAD: { label: 'Waiting for download', tone: 'pending' },
  IN_QUEUE: { label: 'In queue', tone: 'pending' },
  STOPPING: { label: 'Stopping', tone: 'pending' },
  ERROR: { label: 'Error', tone: 'danger' },
}

export const transferStatus = (status: string) =>
  TRANSFER_STATUS[status as TransferStatus] ?? {
    label: status,
    tone: 'pending' as StatusTone,
  }

export function diskUsage({ disk }: Pick<AccountInfo, 'disk'>) {
  const used = disk.used || 0
  const avail = disk.avail || 0
  const total = disk.size || used + avail
  return {
    usedPercent: total > 0 ? Math.round((used / total) * 100) : 0,
    used,
    avail,
    total,
  }
}

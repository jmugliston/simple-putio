import { RotateCw, X } from 'lucide-react'

import {
  formatBytes,
  formatDuration,
  formatRelativeTime,
  formatSpeed,
  parseApiDate,
  transferStatus,
  type StatusTone,
} from '@/lib/format'
import type { Transfer } from '@/lib/putio/types'
import { IconButton } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { ProgressBar } from '@/ui/Feedback'
import { isFinished } from './queries'

// Labels stay muted; a small dot carries the status colour. Downloading uses
// the brand accent to match the progress bar, queued states stay neutral.
const TONE_DOT: Record<StatusTone, string> = {
  success: 'bg-success',
  progress: 'bg-accent',
  pending: 'bg-fg-subtle',
  danger: 'bg-danger',
}

export interface TransferRowProps {
  transfer: Transfer
  cancelling: boolean
  retrying: boolean
  onCancel: () => void
  onRetry: () => void
}

function details(transfer: Transfer) {
  if (transfer.status === 'ERROR') {
    return transfer.error_message || 'The transfer failed'
  }
  if (isFinished(transfer)) {
    const finished = parseApiDate(transfer.finished_at)
    return [
      formatBytes(transfer.size),
      finished && formatRelativeTime(finished),
    ]
      .filter(Boolean)
      .join(' · ')
  }
  const parts = [`${transfer.percent_done ?? 0}%`]
  if (transfer.size) {
    parts.push(
      `${formatBytes(transfer.downloaded)} of ${formatBytes(transfer.size)}`
    )
  }
  if (transfer.down_speed) parts.push(formatSpeed(transfer.down_speed))
  const eta = formatDuration(transfer.estimated_time)
  if (eta && transfer.status === 'DOWNLOADING') parts.push(`${eta} left`)
  return parts.join(' · ')
}

export function TransferRow({
  transfer,
  cancelling,
  retrying,
  onCancel,
  onRetry,
}: TransferRowProps) {
  const status = transferStatus(transfer.status)
  const showProgress = !isFinished(transfer) && transfer.status !== 'ERROR'

  return (
    <li className="group flex items-center gap-3 border-b border-line py-2.5 pr-2 pl-4 hover:bg-surface-muted">
      <div className="min-w-0 grow">
        <p className="truncate" title={transfer.name}>
          {transfer.name}
        </p>
        <p className="flex min-w-0 gap-1.5 text-xs">
          <span
            className={cx(
              'inline-flex shrink-0 items-center gap-1.5 font-medium',
              status.tone === 'danger' ? 'text-danger' : 'text-fg-muted'
            )}
          >
            <span
              aria-hidden
              className={cx('size-1.5 rounded-full', TONE_DOT[status.tone])}
            />
            {status.label}
          </span>
          <span className="truncate text-fg-muted">{details(transfer)}</span>
        </p>
        {showProgress && (
          <ProgressBar
            className="mt-1.5"
            label={`${transfer.name} progress`}
            value={transfer.percent_done ?? 0}
          />
        )}
      </div>
      <div className="flex shrink-0 gap-0.5 opacity-70 group-hover:opacity-100 focus-within:opacity-100">
        {transfer.status === 'ERROR' && (
          <IconButton
            label={`Retry ${transfer.name}`}
            icon={RotateCw}
            loading={retrying}
            onClick={onRetry}
          />
        )}
        {transfer.status !== 'COMPLETED' && (
          <IconButton
            label={
              transfer.status === 'SEEDING'
                ? `Stop seeding ${transfer.name}`
                : `Cancel ${transfer.name}`
            }
            icon={X}
            loading={cancelling}
            onClick={onCancel}
            className="hover:text-danger"
          />
        )}
      </div>
    </li>
  )
}

import type { ReactNode } from 'react'
import { CircleAlert, LoaderCircle, type LucideIcon } from 'lucide-react'

import { Button } from './Button'
import { cx } from './cx'

export function Spinner({
  label = 'Loading',
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <LoaderCircle
      role="status"
      aria-label={label}
      className={cx('size-5 animate-spin text-fg-muted', className)}
    />
  )
}

export function CenteredSpinner({ label }: { label?: string }) {
  return (
    <div className="flex h-full min-h-32 items-center justify-center">
      <Spinner label={label} />
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 p-6 text-center">
      <Icon aria-hidden className="size-8 text-fg-subtle" />
      <p className="font-medium">{title}</p>
      {children && <div className="text-fg-muted">{children}</div>}
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="flex h-full min-h-40 flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <CircleAlert aria-hidden className="size-8 text-danger" />
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function ProgressBar({
  value,
  label,
  tone = 'accent',
  className,
}: {
  value: number
  label: string
  tone?: 'accent' | 'progress' | 'success' | 'danger'
  className?: string
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const fill = {
    accent: 'bg-accent',
    progress: 'bg-progress',
    success: 'bg-success',
    danger: 'bg-danger',
  }[tone]
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={cx(
        'h-1.5 overflow-hidden rounded-full bg-surface-hover',
        className
      )}
    >
      <div
        className={cx('h-full rounded-full transition-[width]', fill)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

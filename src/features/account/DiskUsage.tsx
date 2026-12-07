import { diskUsage, formatBytes } from '@/lib/format'
import { ProgressBar } from '@/ui/Feedback'
import { useAccount } from './queries'

export function DiskUsage() {
  const { data } = useAccount()
  if (!data) return <div className="h-4" />

  const { usedPercent, avail, total } = diskUsage(data)
  return (
    <div className="flex items-center gap-3 text-xs text-fg-muted">
      <ProgressBar
        label="Storage used"
        value={usedPercent}
        tone={usedPercent >= 90 ? 'danger' : 'accent'}
        className="w-32"
      />
      <span>
        {usedPercent}% used · {formatBytes(avail)} free of {formatBytes(total)}
      </span>
    </div>
  )
}

import { ChevronRight } from 'lucide-react'

import { cx } from '@/ui/cx'
import { ROOT_NAME, type Crumb } from './path'

export function Breadcrumbs({
  path,
  onNavigate,
  className,
}: {
  path: Crumb[]
  onNavigate: (path: Crumb[]) => void
  className?: string
}) {
  const crumbs = [{ id: 0, name: ROOT_NAME }, ...path]
  return (
    <nav aria-label="Folder path" className={cx('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-0.5">
        {crumbs.map((crumb, index) => {
          const isCurrent = index === crumbs.length - 1
          return (
            <li key={crumb.id} className="flex min-w-0 items-center gap-0.5">
              {index > 0 && (
                <ChevronRight
                  aria-hidden
                  className="size-3.5 shrink-0 text-fg-subtle"
                />
              )}
              <button
                type="button"
                aria-current={isCurrent ? 'page' : undefined}
                disabled={isCurrent}
                onClick={() => onNavigate(path.slice(0, index))}
                className={cx(
                  'max-w-40 truncate rounded px-1 py-0.5',
                  isCurrent
                    ? 'font-semibold text-fg'
                    : 'text-fg-muted hover:bg-surface-hover hover:text-fg'
                )}
              >
                {crumb.name}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'

import { IconButton } from './Button'
import { cx } from './cx'
import { ToastContext, type ToastApi, type ToastOptions } from './toast-context'

interface ToastItem extends ToastOptions {
  id: number
}

const ICONS = { info: Info, success: CircleCheck, error: CircleAlert }
const ICON_COLORS = {
  info: 'text-progress',
  success: 'text-success',
  error: 'text-danger',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id))
  }, [])

  const show = useCallback(
    (toast: ToastOptions) => {
      const id = nextId.current++
      setToasts((current) => [...current.slice(-2), { ...toast, id }])
      const duration =
        toast.duration === undefined
          ? toast.tone === 'error'
            ? 8000
            : 4000
          : toast.duration
      if (duration !== null) setTimeout(() => dismiss(id), duration)
      return id
    },
    [dismiss]
  )

  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <section
        aria-label="Notifications"
        aria-live="polite"
        className="pointer-events-none fixed right-3 bottom-3 z-50 flex w-80 flex-col gap-2"
      >
        {toasts.map(({ id, title, description, tone = 'info' }) => {
          const Icon = ICONS[tone]
          return (
            <div
              key={id}
              role={tone === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex gap-2.5 rounded-lg border border-line bg-surface-raised p-3 shadow-lg"
            >
              <Icon
                aria-hidden
                className={cx('mt-0.5 size-4 shrink-0', ICON_COLORS[tone])}
              />
              <div className="min-w-0 grow">
                <p className="font-medium">{title}</p>
                {description && (
                  <div className="mt-1 text-fg-muted">{description}</div>
                )}
              </div>
              <IconButton
                label="Dismiss notification"
                icon={X}
                className="-mt-1 -mr-1 size-6"
                onClick={() => dismiss(id)}
              />
            </div>
          )
        })}
      </section>
    </ToastContext.Provider>
  )
}

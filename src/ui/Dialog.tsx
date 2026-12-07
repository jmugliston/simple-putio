import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

import { IconButton } from './Button'
import { cx } from './cx'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  className?: string
}

/**
 * A modal built on the native `<dialog>` element, which provides focus
 * trapping, Esc to close and an inert background for free.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        // Clicking the backdrop (outside the panel) closes the dialog
        if (event.target === event.currentTarget) onClose()
      }}
      className={cx(
        'm-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-surface-raised p-0 text-fg shadow-2xl',
        className
      )}
    >
      {open && (
        <div className="flex max-h-[calc(100vh-3rem)] flex-col">
          <header className="flex items-start gap-2 border-b border-line px-4 py-3">
            <div className="grow">
              <h2 id={titleId} className="text-base font-semibold">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="mt-0.5 text-fg-muted">
                  {description}
                </p>
              )}
            </div>
            <IconButton label="Close" icon={X} onClick={onClose} />
          </header>
          {children && (
            <div className="min-h-0 grow overflow-auto">{children}</div>
          )}
          {footer && (
            <footer className="flex justify-end gap-2 border-t border-line px-4 py-3">
              {footer}
            </footer>
          )}
        </div>
      )}
    </dialog>
  )
}

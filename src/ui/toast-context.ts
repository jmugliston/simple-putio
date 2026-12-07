import { createContext, useContext, type ReactNode } from 'react'

export type ToastTone = 'info' | 'success' | 'error'

export interface ToastOptions {
  title: string
  description?: ReactNode
  tone?: ToastTone
  /** Milliseconds before dismissing; `null` keeps it until closed. */
  duration?: number | null
}

export interface ToastApi {
  show: (toast: ToastOptions) => number
  dismiss: (id: number) => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast() {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast must be used inside <ToastProvider>')
  return api
}

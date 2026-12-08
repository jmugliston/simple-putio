import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'

import { createPutioClient } from '@/lib/putio/client'
import { applyTheme } from '@/lib/theme'
import { ToastProvider } from '@/ui/Toast'
import { CenteredSpinner } from '@/ui/Feedback'
import {
  ClientContext,
  createQueryClient,
  SettingsContext,
  useAccessToken,
  useStoredSettings,
} from './session'

export interface AppShellProps {
  /** Rendered when nobody is logged in. */
  loggedOut: ReactNode
  children: ReactNode
}

/**
 * Providers shared by the popup and the options page. Children only render
 * with a logged-in API client available through `useClient()`.
 */
export function AppShell({ loggedOut, children }: AppShellProps) {
  const token = useAccessToken()
  const { settings, loaded } = useStoredSettings()
  const [queryClient] = useState(createQueryClient)

  // Wait for the stored value so the defaults don't override the cached theme
  useEffect(() => {
    if (loaded) applyTheme(settings.theme)
  }, [loaded, settings.theme])

  // Drop cached account data as soon as the user logs out
  useEffect(() => {
    if (token === null) queryClient.clear()
  }, [token, queryClient])

  const client = useMemo(
    () => (token ? createPutioClient({ token }) : null),
    [token]
  )

  let content: ReactNode
  if (token === undefined) {
    content = <CenteredSpinner />
  } else if (!client) {
    content = loggedOut
  } else {
    content = (
      // Remount on account change so no cached data leaks between sessions
      <ClientContext.Provider key={token} value={client}>
        {children}
      </ClientContext.Provider>
    )
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SettingsContext.Provider value={settings}>
        <ToastProvider>{content}</ToastProvider>
      </SettingsContext.Provider>
    </QueryClientProvider>
  )
}

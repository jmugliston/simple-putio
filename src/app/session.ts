import { createContext, useContext, useEffect, useState } from 'react'
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'

import { logout } from '@/lib/auth'
import type { PutioClient } from '@/lib/putio/client'
import { isUnauthorized } from '@/lib/putio/errors'
import {
  accessTokenItem,
  DEFAULT_SETTINGS,
  getSettings,
  migrateLegacyToken,
  watchSettings,
  type Settings,
} from '@/lib/storage'

/**
 * The stored access token: `undefined` while loading, `null` when logged out.
 * Updates live when another view logs in or out.
 */
export function useAccessToken() {
  const [token, setToken] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    let active = true
    const load = async () => {
      await migrateLegacyToken()
      let value = await accessTokenItem.getValue()
      // `wxt dev` only (not tests or builds): the redirect URL of an unpacked
      // extension is not registered with put.io, so use a token from .env.
      if (
        !value &&
        import.meta.env.MODE === 'development' &&
        import.meta.env.VITE_ACCESS_TOKEN
      ) {
        value = import.meta.env.VITE_ACCESS_TOKEN as string
        await accessTokenItem.setValue(value)
      }
      if (active) setToken(value)
    }
    void load()
    const unwatch = accessTokenItem.watch((value) => setToken(value))
    return () => {
      active = false
      unwatch()
    }
  }, [])

  return token
}

export function useStoredSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    void getSettings().then((value) => {
      if (!active) return
      setSettings(value)
      setLoaded(true)
    })
    const unwatch = watchSettings(setSettings)
    return () => {
      active = false
      unwatch()
    }
  }, [])

  return { settings, loaded }
}

export const SettingsContext = createContext<Settings>(DEFAULT_SETTINGS)

export const useSettings = () => useContext(SettingsContext)

export const ClientContext = createContext<PutioClient | null>(null)

export function useClient() {
  const client = useContext(ClientContext)
  if (!client) throw new Error('useClient must be used inside <ClientContext>')
  return client
}

/** An expired or revoked token logs the user out wherever it is noticed. */
const handleError = (error: unknown) => {
  if (isUnauthorized(error)) void logout()
}

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: {
      queries: {
        retry: (failureCount, error) =>
          !isUnauthorized(error) && failureCount < 2,
        refetchOnWindowFocus: true,
      },
      mutations: { retry: false },
    },
  })
}

import type { ReactElement, ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { vi } from 'vitest'

import { ClientContext, SettingsContext } from '@/app/session'
import type { PutioClient } from '@/lib/putio/client'
import { DEFAULT_SETTINGS, type Settings } from '@/lib/storage'
import { ToastProvider } from '@/ui/Toast'
import { makeFile, makeTransfer } from './factories'

export { makeFile, makeTransfer }

export type FakeClient = { [K in keyof PutioClient]: ReturnType<typeof vi.fn> }

export function createFakeClient(overrides: Partial<FakeClient> = {}) {
  const client: FakeClient = {
    getAccountInfo: vi.fn().mockResolvedValue({
      username: 'tester',
      disk: { avail: 75, used: 25, size: 100 },
    }),
    listFiles: vi.fn().mockResolvedValue([]),
    listFolders: vi.fn().mockResolvedValue([]),
    createFolder: vi.fn().mockResolvedValue(makeFile({ file_type: 'FOLDER' })),
    moveFiles: vi.fn().mockResolvedValue(undefined),
    deleteFiles: vi.fn().mockResolvedValue(undefined),
    getFileUrl: vi.fn().mockResolvedValue('https://cdn.put.io/file'),
    createZip: vi
      .fn()
      .mockResolvedValue({ url: 'https://zip.put.io/z', size: 2048 }),
    createDownloadLinks: vi.fn().mockResolvedValue(['https://a', 'https://b']),
    listTransfers: vi.fn().mockResolvedValue([]),
    addTransfer: vi.fn().mockResolvedValue(makeTransfer()),
    cancelTransfers: vi.fn().mockResolvedValue(undefined),
    retryTransfer: vi.fn().mockResolvedValue(undefined),
    clearFinishedTransfers: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
  return client
}

export function renderWithClient(
  ui: ReactElement,
  {
    client = createFakeClient(),
    settings = DEFAULT_SETTINGS,
  }: { client?: FakeClient; settings?: Settings } = {}
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchInterval: false },
      mutations: { retry: false },
    },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <SettingsContext.Provider
        value={{ ...settings, pollIntervalSeconds: 3600 }}
      >
        <ToastProvider>
          <ClientContext.Provider value={client as unknown as PutioClient}>
            {children}
          </ClientContext.Provider>
        </ToastProvider>
      </SettingsContext.Provider>
    </QueryClientProvider>
  )
  return { client, queryClient, ...render(ui, { wrapper }) }
}

/** A `fetch` stand-in returning queued JSON responses in order. */
export function mockFetch(...responses: { status?: number; body?: unknown }[]) {
  const queue = [...responses]
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
    const next = queue.shift() ?? { status: 200, body: {} }
    const status = next.status ?? 200
    return new Response(JSON.stringify(next.body ?? {}), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
}

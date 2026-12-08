import type { PutioFile, Transfer } from '@/lib/putio/types'

// Plain data factories, free of vitest so the e2e suite can share them.

export const makeFile = (overrides: Partial<PutioFile> = {}): PutioFile => ({
  id: 1,
  name: 'file.mkv',
  parent_id: 0,
  file_type: 'VIDEO',
  size: 1024 * 1024,
  created_at: '2026-01-01T10:00:00',
  ...overrides,
})

export const makeTransfer = (overrides: Partial<Transfer> = {}): Transfer => ({
  id: 1,
  name: 'transfer',
  status: 'DOWNLOADING',
  percent_done: 50,
  down_speed: 1024,
  estimated_time: 120,
  size: 2048,
  downloaded: 1024,
  created_at: '2026-01-01T10:00:00',
  finished_at: null,
  error_message: null,
  file_id: null,
  save_parent_id: 0,
  ...overrides,
})

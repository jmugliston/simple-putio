import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import { createFakeClient, makeTransfer, renderWithClient } from '@/test/utils'
import { sortTransfers } from './queries'
import { TransfersPage } from './TransfersPage'

const downloading = makeTransfer({ id: 1, name: 'Downloading.iso' })
const failed = makeTransfer({
  id: 2,
  name: 'Broken.zip',
  status: 'ERROR',
  error_message: 'Tracker unreachable',
})
const done = makeTransfer({
  id: 3,
  name: 'Done.mkv',
  status: 'COMPLETED',
  percent_done: 100,
  finished_at: '2026-01-02T10:00:00',
})
const seeding = makeTransfer({
  id: 4,
  name: 'Seeding.mkv',
  status: 'SEEDING',
  finished_at: '2026-01-03T10:00:00',
})

const setup = (transfers = [done, downloading, failed, seeding]) => {
  fakeBrowser.runtime.sendMessage = vi.fn().mockResolvedValue(undefined)
  const client = createFakeClient({
    listTransfers: vi.fn().mockResolvedValue(transfers),
  })
  const user = userEvent.setup()
  renderWithClient(<TransfersPage />, { client })
  return { client, user }
}

describe('sortTransfers', () => {
  it('puts unfinished first, then most recently finished', () => {
    expect(
      sortTransfers([done, downloading, seeding, failed]).map((t) => t.id)
    ).toEqual([1, 2, 4, 3])
  })
})

describe('TransfersPage', () => {
  it('shows transfers with status and progress', async () => {
    setup()
    expect(await screen.findByText('Downloading.iso')).toBeInTheDocument()
    expect(screen.getByText('1 active · 2 finished')).toBeInTheDocument()
    expect(
      screen.getByText(/50% · 1 KiB of 2 KiB · 1 KiB\/s · 2m left/)
    ).toBeInTheDocument()
    expect(
      screen.getByRole('progressbar', { name: 'Downloading.iso progress' })
    ).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('Tracker unreachable')).toBeInTheDocument()
    expect(screen.getByText('Finished & seeding')).toBeInTheDocument()
  })

  it('retries failed transfers', async () => {
    const { user, client } = setup()
    await user.click(
      await screen.findByRole('button', { name: 'Retry Broken.zip' })
    )
    await waitFor(() => expect(client.retryTransfer).toHaveBeenCalledWith(2))
    expect(fakeBrowser.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'refresh-badge',
    })
  })

  it('confirms before cancelling an active transfer', async () => {
    const { user, client } = setup()
    await user.click(
      await screen.findByRole('button', { name: 'Cancel Downloading.iso' })
    )
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Keep' }))
    expect(client.cancelTransfers).not.toHaveBeenCalled()

    await user.click(
      screen.getByRole('button', { name: 'Cancel Downloading.iso' })
    )
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Cancel transfer',
      })
    )
    await waitFor(() =>
      expect(client.cancelTransfers).toHaveBeenCalledWith([1])
    )
  })

  it('stops seeding without confirmation', async () => {
    const { user, client } = setup()
    await user.click(
      await screen.findByRole('button', { name: 'Stop seeding Seeding.mkv' })
    )
    await waitFor(() =>
      expect(client.cancelTransfers).toHaveBeenCalledWith([4])
    )
    expect(
      screen.queryByRole('button', { name: /Cancel Done\.mkv/ })
    ).not.toBeInTheDocument()
  })

  it('clears finished transfers', async () => {
    const { user, client } = setup()
    await user.click(
      await screen.findByRole('button', { name: 'Clear finished' })
    )
    await waitFor(() =>
      expect(client.clearFinishedTransfers).toHaveBeenCalled()
    )
  })

  it('reports errors', async () => {
    const { user, client } = setup()
    client.retryTransfer.mockRejectedValue(new Error('Retry limit'))
    await user.click(
      await screen.findByRole('button', { name: 'Retry Broken.zip' })
    )
    expect(await screen.findByText('Retry limit')).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    setup([])
    expect(await screen.findByText('No transfers')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Clear finished' })
    ).toBeDisabled()
  })

  it('shows an error state', async () => {
    const client = createFakeClient()
    client.listTransfers.mockRejectedValue(new Error('Offline'))
    renderWithClient(<TransfersPage />, { client })
    expect(await screen.findByText('Offline')).toBeInTheDocument()
  })
})

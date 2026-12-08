import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'

const openTransfers = async (popup: Page) => {
  await popup.getByRole('tab', { name: 'Transfers' }).click()
  await expect(popup.getByRole('list', { name: 'Transfers' })).toBeVisible()
}

test('lists unfinished transfers before finished ones', async ({
  openPopup,
}) => {
  const popup = await openPopup()
  await openTransfers(popup)

  await expect(popup.getByText('1 active · 1 finished')).toBeVisible()
  const rows = popup
    .getByRole('list', { name: 'Transfers' })
    .getByRole('listitem')
  await expect(rows.last()).toContainText('debian.iso')
  await expect(popup.getByText('Tracker unreachable')).toBeVisible()
})

test('cancels an active transfer after confirmation', async ({
  openPopup,
  putio,
}) => {
  const popup = await openPopup()
  await openTransfers(popup)

  await popup.getByRole('button', { name: 'Cancel ubuntu.iso' }).click()
  await popup.getByRole('button', { name: 'Cancel transfer' }).click()

  await expect(popup.getByText('ubuntu.iso')).toBeHidden()
  expect(putio.callsTo('/transfers/cancel')[0]?.body).toEqual({
    transfer_ids: '1',
  })
})

test('retries a failed transfer', async ({ openPopup, putio }) => {
  const popup = await openPopup()
  await openTransfers(popup)

  await popup.getByRole('button', { name: 'Retry broken.torrent' }).click()

  await expect(popup.getByText('Tracker unreachable')).toBeHidden()
  expect(putio.state.transfers.find((t) => t.id === 3)?.status).toBe('IN_QUEUE')
})

test('clears finished transfers', async ({ openPopup }) => {
  const popup = await openPopup()
  await openTransfers(popup)

  await popup.getByRole('button', { name: 'Clear finished' }).click()

  await expect(popup.getByText('debian.iso')).toBeHidden()
  await expect(popup.getByText('ubuntu.iso')).toBeVisible()
  await expect(
    popup.getByRole('button', { name: 'Clear finished' })
  ).toBeDisabled()
})

test('shows an empty state with no transfers', async ({ openPopup, putio }) => {
  putio.state.transfers = []
  const popup = await openPopup()
  await popup.getByRole('tab', { name: 'Transfers' }).click()

  await expect(popup.getByText('No transfers')).toBeVisible()
})

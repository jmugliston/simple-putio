import { expect, test } from './fixtures'

test('browses folders with breadcrumbs and the up button', async ({
  openPopup,
}) => {
  const popup = await openPopup()
  const list = (name: string) =>
    popup.getByRole('list', { name: `Contents of ${name}` })

  await expect(list('Your Files').getByText('holiday.mkv')).toBeVisible()

  await popup.getByRole('button', { name: /^Movies/ }).click()
  await expect(list('Movies').getByText('film.mp4')).toBeVisible()

  await popup.getByRole('button', { name: /^Classics/ }).click()
  await expect(popup.getByText('This folder is empty')).toBeVisible()

  await popup.getByRole('button', { name: 'Up one folder' }).click()
  await expect(list('Movies')).toBeVisible()

  await popup.getByRole('button', { name: 'Your Files' }).click()
  await expect(list('Your Files')).toBeVisible()
})

test('creates a folder', async ({ openPopup, putio }) => {
  const popup = await openPopup()
  await expect(popup.getByText('holiday.mkv')).toBeVisible()

  await popup.getByRole('button', { name: 'New folder' }).click()
  await popup.getByLabel('Folder name').fill('Podcasts')
  await popup.getByRole('button', { name: 'Create' }).click()

  await expect(popup.getByRole('status')).toContainText('Created “Podcasts”')
  await expect(popup.getByText('Podcasts', { exact: true })).toBeVisible()
  expect(putio.callsTo('/files/create-folder')[0]?.body).toEqual({
    name: 'Podcasts',
    parent_id: '0',
  })
})

test('moves files into another folder', async ({ openPopup, putio }) => {
  const popup = await openPopup()
  await popup.getByRole('checkbox', { name: 'Select holiday.mkv' }).check()
  await popup.getByRole('checkbox', { name: 'Select notes.txt' }).check()
  await expect(popup.getByText('2 selected')).toBeVisible()

  await popup.getByRole('button', { name: 'Move', exact: true }).click()
  const dialog = popup.getByRole('dialog', { name: 'Move 2 items' })
  await dialog.getByRole('button', { name: 'Music' }).click()
  await dialog.getByRole('button', { name: 'Move to Music' }).click()

  await expect(popup.getByRole('status')).toContainText('Moved to Music')
  await expect(popup.getByText('holiday.mkv')).toBeHidden()
  expect(putio.filesIn(11).map((f) => f.name)).toEqual(
    expect.arrayContaining(['holiday.mkv', 'notes.txt'])
  )
})

test('deletes a file after confirmation', async ({ openPopup, putio }) => {
  const popup = await openPopup()
  await popup.getByRole('checkbox', { name: 'Select notes.txt' }).check()
  await popup.getByRole('button', { name: 'Delete', exact: true }).click()

  const dialog = popup.getByRole('dialog', { name: 'Delete “notes.txt”?' })
  await dialog.getByRole('button', { name: 'Delete' }).click()

  await expect(popup.getByText('notes.txt')).toBeHidden()
  expect(putio.state.files.some((f) => f.name === 'notes.txt')).toBe(false)
})

test('gets download links for the selection', async ({ openPopup }) => {
  const popup = await openPopup()
  await popup.getByRole('checkbox', { name: 'Select holiday.mkv' }).check()
  await popup.getByRole('button', { name: 'Get download links' }).click()

  const dialog = popup.getByRole('dialog', { name: 'Download links' })
  await expect(dialog.getByLabel('Links, one per line')).toHaveValue(
    'https://cdn.put.io/download/20'
  )
})

test('zips a folder for download', async ({ openPopup }) => {
  const popup = await openPopup()
  await popup.getByRole('button', { name: 'Download Movies as zip' }).click()

  const toast = popup.getByRole('status').filter({ hasText: 'Zip ready' })
  await expect(
    toast.getByRole('link', { name: 'Download zip' })
  ).toHaveAttribute('href', /^https:\/\/zips\.put\.io\//)
})

test('shows an error toast when an action fails', async ({
  openPopup,
  putio,
}) => {
  const popup = await openPopup()
  await popup.getByRole('checkbox', { name: 'Select notes.txt' }).check()

  putio.failNext('/files/delete', {
    status: 500,
    error_message: 'Disk on fire',
  })
  await popup.getByRole('button', { name: 'Delete', exact: true }).click()
  await popup
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete' })
    .click()

  await expect(popup.getByRole('alert')).toContainText('Could not delete')
  await expect(popup.getByRole('alert')).toContainText('Disk on fire')
  await expect(popup.getByText('notes.txt')).toBeVisible()
})

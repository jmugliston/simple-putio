import { expect, test } from './fixtures'

test('settings are saved and survive a reload', async ({
  openOptions,
  readStorage,
}) => {
  const options = await openOptions()
  const refresh = options.getByLabel('Popup refresh')
  const dark = options.getByRole('radio', { name: 'Dark' })
  const notify = options.getByLabel('Notify when links are sent')

  // The inputs are controlled by chrome.storage, so they only change once the
  // write has round-tripped. Click, then wait for each change to land, rather
  // than check()/uncheck(), which expect the state to flip immediately.
  await expect(notify).toBeChecked()
  await refresh.selectOption('10')
  await expect(refresh).toHaveValue('10')
  // The radio is visually hidden: click its label
  await options.getByText('Dark', { exact: true }).click()
  await expect(dark).toBeChecked()
  await notify.click()
  await expect(notify).not.toBeChecked()

  await expect
    .poll(() => readStorage('sync', 'settings'))
    .toMatchObject({
      pollIntervalSeconds: 10,
      theme: 'dark',
      notifyOnAdd: false,
    })

  await options.reload()
  await expect(refresh).toHaveValue('10')
  await expect(dark).toBeChecked()
  await expect(options.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(notify).not.toBeChecked()
})

test('chooses the folder new transfers are saved to', async ({
  openOptions,
  readStorage,
}) => {
  const options = await openOptions()

  await options.getByRole('button', { name: 'Change…' }).click()
  const dialog = options.getByRole('dialog', { name: 'Choose a folder' })
  await dialog.getByRole('button', { name: 'Movies' }).click()
  await dialog.getByRole('button', { name: 'Classics' }).click()
  await dialog.getByRole('button', { name: 'Use Classics' }).click()

  // The dialog closes once the setting is saved; until then its breadcrumb
  // and button also say "Classics"
  await expect(dialog).toBeHidden()
  await expect(options.getByText('Classics', { exact: true })).toBeVisible()
  await expect
    .poll(() => readStorage('sync', 'settings'))
    .toMatchObject({ saveFolderId: 31, saveFolderName: 'Classics' })
})

test.describe('logged out', () => {
  test.use({ loggedIn: false })

  test('shows the login screen', async ({ openOptions }) => {
    const options = await openOptions()
    await expect(
      options.getByRole('button', { name: 'Log in with put.io' })
    ).toBeVisible()
  })
})

import { expect, test } from './fixtures'
import { TEST_TOKEN } from './mock/putio'

test.describe('logged out', () => {
  test.use({ loggedIn: false })

  test('shows the login screen', async ({ openPopup, putio }) => {
    const popup = await openPopup()
    await expect(
      popup.getByRole('heading', { name: 'Welcome to simple put.io' })
    ).toBeVisible()
    await expect(
      popup.getByRole('button', { name: 'Log in with put.io' })
    ).toBeVisible()
    expect(putio.calls).toEqual([])
  })

  test('switches to the files view as soon as a token is stored', async ({
    openPopup,
    login,
  }) => {
    const popup = await openPopup()
    await expect(
      popup.getByRole('button', { name: 'Log in with put.io' })
    ).toBeVisible()

    await login()
    await expect(popup.getByText('holiday.mkv')).toBeVisible()
  })
})

test('logs out from the account menu', async ({ openPopup, readStorage }) => {
  const popup = await openPopup()
  await expect(popup.getByText('holiday.mkv')).toBeVisible()

  await popup.getByRole('button', { name: 'Account' }).click()
  await expect(popup.getByText('Signed in as e2e-user')).toBeVisible()
  await popup.getByRole('menuitem', { name: 'Log out' }).click()

  await expect(
    popup.getByRole('button', { name: 'Log in with put.io' })
  ).toBeVisible()
  expect(await readStorage('local', 'accessToken')).toBeUndefined()
})

test('an expired token logs the user out', async ({
  openPopup,
  putio,
  readStorage,
}) => {
  putio.token = 'a-different-token'
  const popup = await openPopup()

  await expect(
    popup.getByRole('button', { name: 'Log in with put.io' })
  ).toBeVisible()
  expect(await readStorage('local', 'accessToken')).toBeUndefined()
})

test('sends the token only in the Authorization header', async ({
  openPopup,
  putio,
}) => {
  const popup = await openPopup()
  await expect(popup.getByText('holiday.mkv')).toBeVisible()

  expect(putio.calls.length).toBeGreaterThan(0)
  for (const call of putio.calls) {
    expect(call.authorization).toBe(`token ${TEST_TOKEN}`)
    expect(call.url).not.toContain(TEST_TOKEN)
  }
})

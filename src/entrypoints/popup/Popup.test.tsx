import { screen, waitFor, within } from '@testing-library/react'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import { UnauthorizedError } from '@/lib/putio/errors'
import { accessTokenItem } from '@/lib/storage'
import { createFakeClient, type FakeClient } from '@/test/utils'
import { Popup } from './Popup'

let client: FakeClient

vi.mock('@/lib/putio/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/putio/client')>()),
  createPutioClient: () => client,
}))

beforeEach(() => {
  client = createFakeClient()
  fakeBrowser.runtime.sendMessage = vi.fn().mockResolvedValue(undefined)
})

describe('Popup', () => {
  it('asks the user to log in', async () => {
    fakeBrowser.identity.getRedirectURL = vi.fn(
      () => 'https://id.chromiumapp.org/oauth'
    )
    fakeBrowser.identity.launchWebAuthFlow = vi.fn(async ({ url }) => {
      const state = new URL(url).searchParams.get('state')
      return `https://id.chromiumapp.org/oauth#access_token=abc&state=${state}`
    })
    const user = userEvent.setup()
    render(<Popup />)

    await user.click(
      await screen.findByRole('button', { name: 'Log in with put.io' })
    )
    expect(
      await screen.findByRole('tab', { name: 'Files' })
    ).toBeInTheDocument()
    expect(await accessTokenItem.getValue()).toBe('abc')
  })

  it('shows login errors', async () => {
    fakeBrowser.identity.getRedirectURL = vi.fn(
      () => 'https://id.chromiumapp.org/oauth'
    )
    fakeBrowser.identity.launchWebAuthFlow = vi
      .fn()
      .mockRejectedValue(new Error('The user did not approve access.'))
    const user = userEvent.setup()
    render(<Popup />)
    await user.click(
      await screen.findByRole('button', { name: 'Log in with put.io' })
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'did not approve'
    )
  })

  it('migrates a v2 token and shows the app', async () => {
    await fakeBrowser.storage.sync.set({ accessToken: 'legacy' })
    render(<Popup />)
    expect(await screen.findByRole('tab', { name: 'Files' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    expect(await screen.findByText(/25% used/)).toBeInTheDocument()
  })

  it('links to the source code from the header', async () => {
    await accessTokenItem.setValue('tok')
    render(<Popup />)
    const header = (await screen.findByRole('tab', { name: 'Files' })).closest(
      'header'
    )!
    expect(
      within(header).getByRole('link', { name: 'Source on GitHub' })
    ).toHaveAttribute('href', 'https://github.com/jmugliston/simple-putio')
  })

  it('switches tabs with clicks and arrow keys', async () => {
    await accessTokenItem.setValue('tok')
    const user = userEvent.setup()
    render(<Popup />)
    await user.click(await screen.findByRole('tab', { name: 'Transfers' }))
    expect(await screen.findByText('No transfers')).toBeInTheDocument()

    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Files' })).toHaveFocus()
    expect(await screen.findByText('This folder is empty')).toBeInTheDocument()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Transfers' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  it('logs out from the account menu', async () => {
    await accessTokenItem.setValue('tok')
    const user = userEvent.setup()
    render(<Popup />)
    const menu = await screen.findByRole('menu', { hidden: true })
    expect(await within(menu).findByText('tester')).toBeInTheDocument()
    await user.click(
      within(menu).getByRole('menuitem', { name: 'Log out', hidden: true })
    )
    expect(
      await screen.findByRole('button', { name: 'Log in with put.io' })
    ).toBeInTheDocument()
    expect(await accessTokenItem.getValue()).toBeNull()
  })

  it('opens settings', async () => {
    await accessTokenItem.setValue('tok')
    fakeBrowser.runtime.openOptionsPage = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<Popup />)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    expect(fakeBrowser.runtime.openOptionsPage).toHaveBeenCalled()
  })

  it('logs out when the token is rejected', async () => {
    await accessTokenItem.setValue('expired')
    client.listFiles.mockRejectedValue(new UnauthorizedError())
    render(<Popup />)
    expect(
      await screen.findByRole('button', { name: 'Log in with put.io' })
    ).toBeInTheDocument()
    await waitFor(async () =>
      expect(await accessTokenItem.getValue()).toBeNull()
    )
  })
})

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { accessTokenItem, getSettings } from '@/lib/storage'
import { createFakeClient, makeFile, type FakeClient } from '@/test/utils'
import { Options } from './Options'

let client: FakeClient

vi.mock('@/lib/putio/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/putio/client')>()),
  createPutioClient: () => client,
}))

beforeEach(async () => {
  client = createFakeClient({
    listFolders: vi.fn(async (id: number) =>
      id === 0
        ? [makeFile({ id: 5, name: 'Downloads', file_type: 'FOLDER' })]
        : []
    ),
  })
})

describe('Options', () => {
  it('requires login', async () => {
    render(<Options />)
    expect(
      await screen.findByRole('button', { name: 'Log in with put.io' })
    ).toBeInTheDocument()
  })

  it('saves settings as they change', async () => {
    await accessTokenItem.setValue('tok')
    const user = userEvent.setup()
    render(<Options />)

    await user.click(
      await screen.findByRole('checkbox', {
        name: 'Notify when links are sent',
      })
    )
    await user.selectOptions(screen.getByLabelText('Popup refresh'), '10')
    await user.click(screen.getByRole('radio', { name: /Active only/ }))
    await user.selectOptions(screen.getByLabelText('Badge refresh'), '5')

    await waitFor(async () =>
      expect(await getSettings()).toMatchObject({
        notifyOnAdd: false,
        pollIntervalSeconds: 10,
        badgeMode: 'active',
        badgeIntervalMinutes: 5,
      })
    )

    await user.click(screen.getByRole('radio', { name: /Off/ }))
    await waitFor(() =>
      expect(screen.getByLabelText('Badge refresh')).toBeDisabled()
    )
  })

  it('switches the theme', async () => {
    await accessTokenItem.setValue('tok')
    const user = userEvent.setup()
    render(<Options />)

    const group = await screen.findByRole('radiogroup', { name: 'Theme' })
    expect(within(group).getByRole('radio', { name: 'System' })).toBeChecked()

    await user.click(within(group).getByRole('radio', { name: 'Dark' }))
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('dark')
    )
    expect((await getSettings()).theme).toBe('dark')

    await user.click(within(group).getByRole('radio', { name: 'Light' }))
    await waitFor(() =>
      expect(document.documentElement.dataset.theme).toBe('light')
    )
  })

  it('chooses the default save folder', async () => {
    await accessTokenItem.setValue('tok')
    const user = userEvent.setup()
    render(<Options />)

    await user.click(await screen.findByRole('button', { name: 'Change…' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      await within(dialog).findByRole('button', { name: 'Downloads' })
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Use Downloads' })
    )

    await waitFor(async () =>
      expect(await getSettings()).toMatchObject({
        saveFolderId: 5,
        saveFolderName: 'Downloads',
      })
    )
    expect(await screen.findByText('Downloads')).toBeInTheDocument()
  })
})

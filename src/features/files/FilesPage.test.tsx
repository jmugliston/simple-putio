import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import { ApiError } from '@/lib/putio/errors'
import { createFakeClient, makeFile, renderWithClient } from '@/test/utils'
import { FilesPage } from './FilesPage'

const movies = makeFile({
  id: 10,
  name: 'Movies',
  file_type: 'FOLDER',
  size: 0,
})
const video = makeFile({ id: 20, name: 'video.mkv', file_type: 'VIDEO' })
const notes = makeFile({ id: 30, name: 'notes.txt', file_type: 'TEXT' })

const setup = () => {
  const client = createFakeClient({
    listFiles: vi.fn(async (parentId: number) =>
      parentId === 0
        ? [movies, video, notes]
        : [makeFile({ id: 11, name: 'inside.mp4' })]
    ),
  })
  const user = userEvent.setup()
  renderWithClient(<FilesPage />, { client })
  return { client, user }
}

describe('FilesPage', () => {
  it('lists files in the root folder', async () => {
    setup()
    expect(await screen.findByText('video.mkv')).toBeInTheDocument()
    expect(screen.getByText('Movies')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Your Files' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('opens folders and navigates back with breadcrumbs', async () => {
    const { user, client } = setup()
    await user.click(await screen.findByText('Movies'))
    expect(await screen.findByText('inside.mp4')).toBeInTheDocument()
    expect(client.listFiles).toHaveBeenCalledWith(10, expect.anything())

    await user.click(screen.getByRole('button', { name: 'Your Files' }))
    expect(await screen.findByText('video.mkv')).toBeInTheDocument()
  })

  it('goes up with the toolbar button and Backspace', async () => {
    const { user } = setup()
    await user.click(await screen.findByText('Movies'))
    await user.click(
      await screen.findByRole('button', { name: 'Up one folder' })
    )
    expect(await screen.findByText('video.mkv')).toBeInTheDocument()

    await user.click(screen.getByText('Movies'))
    const inside = await screen.findByText('inside.mp4')
    inside.closest('button')!.focus()
    await user.keyboard('{Backspace}')
    expect(await screen.findByText('video.mkv')).toBeInTheDocument()
  })

  it('selects files by clicking, checkbox and select all', async () => {
    const { user } = setup()
    await user.click(await screen.findByText('video.mkv'))
    expect(screen.getByText('1 selected')).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'Select notes.txt' }))
    expect(screen.getByText('2 selected')).toBeInTheDocument()

    const selectAll = screen.getByRole('checkbox', { name: 'Select all' })
    expect(selectAll).toHaveProperty('indeterminate', true)
    await user.click(selectAll)
    expect(screen.getByText('3 selected')).toBeInTheDocument()
    await user.click(selectAll)
    expect(screen.getByText('Name')).toBeInTheDocument()
  })

  it('supports keyboard navigation and Space to select', async () => {
    const { user } = setup()
    const first = (await screen.findByText('Movies')).closest('button')!
    first.focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByText('video.mkv').closest('button')).toHaveFocus()
    await user.keyboard(' ')
    expect(screen.getByText('1 selected')).toBeInTheDocument()
    await user.keyboard('{ArrowUp}')
    expect(first).toHaveFocus()
  })

  it('deletes after confirmation', async () => {
    const { user, client } = setup()
    await user.click(await screen.findByText('video.mkv'))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Delete “video.mkv”?')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(client.deleteFiles).toHaveBeenCalledWith([20]))
  })

  it('creates a folder', async () => {
    const { user, client } = setup()
    await user.click(await screen.findByRole('button', { name: 'New folder' }))
    await user.type(screen.getByLabelText('Folder name'), '  Shows  ')
    await user.click(screen.getByRole('button', { name: 'Create' }))
    await waitFor(() =>
      expect(client.createFolder).toHaveBeenCalledWith('Shows', 0)
    )
    expect(await screen.findByText('Created “Shows”')).toBeInTheDocument()
  })

  it('moves files to another folder', async () => {
    const { user, client } = setup()
    client.listFolders.mockResolvedValue([movies])
    await user.click(await screen.findByText('video.mkv'))
    await user.click(screen.getByRole('button', { name: 'Move' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      await within(dialog).findByRole('button', { name: 'Movies' })
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Move to Movies' })
    )
    await waitFor(() => expect(client.moveFiles).toHaveBeenCalledWith([20], 10))
    expect(await screen.findByText('Moved to Movies')).toBeInTheDocument()
  })

  it('shows download links', async () => {
    const { user, client } = setup()
    await user.click(await screen.findByText('video.mkv'))
    await user.click(screen.getByRole('button', { name: 'Get download links' }))
    expect(client.createDownloadLinks).toHaveBeenCalledWith([20])
    expect(await screen.findByLabelText('Links, one per line')).toHaveValue(
      'https://a\nhttps://b'
    )
  })

  it('zips selections and offers the link', async () => {
    const { user, client } = setup()
    await user.click(await screen.findByText('video.mkv'))
    await user.click(screen.getByRole('button', { name: 'Zip and download' }))
    expect(client.createZip).toHaveBeenCalledWith([20])
    expect(
      await screen.findByRole('link', { name: 'Download zip' })
    ).toHaveAttribute('href', 'https://zip.put.io/z')
  })

  it('downloads single files and zips folders', async () => {
    fakeBrowser.downloads.download = vi.fn().mockResolvedValue(1)
    const { user, client } = setup()
    await user.click(
      await screen.findByRole('button', { name: 'Download video.mkv' })
    )
    await waitFor(() =>
      expect(fakeBrowser.downloads.download).toHaveBeenCalledWith({
        url: 'https://cdn.put.io/file',
      })
    )
    expect(client.getFileUrl).toHaveBeenCalledWith(20)

    await user.click(
      screen.getByRole('button', { name: 'Download Movies as zip' })
    )
    expect(client.createZip).toHaveBeenCalledWith([10])
  })

  it('shows errors from actions', async () => {
    const { user, client } = setup()
    client.deleteFiles.mockRejectedValue(new ApiError('Permission denied', 403))
    await user.click(await screen.findByText('video.mkv'))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Delete',
      })
    )
    expect(await screen.findByText('Permission denied')).toBeInTheDocument()
  })

  it('shows empty and error states', async () => {
    const client = createFakeClient()
    client.listFiles.mockRejectedValueOnce(new Error('Network down'))
    const user = userEvent.setup()
    renderWithClient(<FilesPage />, { client })
    expect(await screen.findByText('Network down')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('This folder is empty')).toBeInTheDocument()
  })
})

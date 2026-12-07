import { mockFetch } from '@/test/utils'
import { createPutioClient } from './client'
import { ApiError, UnauthorizedError } from './errors'

const setup = (...responses: Parameters<typeof mockFetch>) => {
  const fetch = mockFetch(...responses)
  const sleep = vi.fn().mockResolvedValue(undefined)
  const client = createPutioClient({ token: 'secret-token', fetch, sleep })
  const call = (n = 0) => {
    const [url, init] = fetch.mock.calls[n]!
    return {
      url: new URL(String(url)),
      init: init!,
      body: init?.body ? Object.fromEntries(init.body as URLSearchParams) : {},
    }
  }
  return { client, fetch, sleep, call }
}

describe('createPutioClient', () => {
  it('sends the token in the Authorization header, never in the URL', async () => {
    const { client, call } = setup({ body: { files: [] } })
    await client.listFiles(5)
    const { url, init } = call()
    expect(url.toString()).toBe('https://api.put.io/v2/files/list?parent_id=5')
    expect(url.toString()).not.toContain('secret-token')
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'token secret-token'
    )
  })

  it('throws UnauthorizedError on 401', async () => {
    const { client } = setup({
      status: 401,
      body: { error_type: 'invalid_grant' },
    })
    await expect(client.listTransfers()).rejects.toBeInstanceOf(
      UnauthorizedError
    )
  })

  it('throws ApiError with the API message on other failures', async () => {
    const { client } = setup({
      status: 400,
      body: { error_message: 'Bad folder', error_type: 'BAD' },
    })
    const error = await client.createFolder('x', 0).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      message: 'Bad folder',
      status: 400,
      type: 'BAD',
    })
  })

  it('falls back to a generic message when the body is not JSON', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response('oops', { status: 502 }))
    const client = createPutioClient({ token: 't', fetch })
    await expect(client.getAccountInfo()).rejects.toThrow(
      'Request failed (502)'
    )
  })

  it('returns account info', async () => {
    const info = { username: 'me', disk: { avail: 1, used: 2, size: 3 } }
    const { client } = setup({ body: { info } })
    expect(await client.getAccountInfo()).toEqual(info)
  })

  it('lists only folders', async () => {
    const { client, call } = setup({
      body: {
        files: [
          { id: 1, file_type: 'FOLDER' },
          { id: 2, file_type: 'VIDEO' },
        ],
      },
    })
    expect(await client.listFolders(0)).toEqual([
      { id: 1, file_type: 'FOLDER' },
    ])
    expect(call().url.searchParams.get('file_type')).toBe('FOLDER')
  })

  it('handles missing lists', async () => {
    const { client } = setup({ body: {} }, { body: {} }, { body: {} })
    expect(await client.listFiles(0)).toEqual([])
    expect(await client.listFolders(0)).toEqual([])
    expect(await client.listTransfers()).toEqual([])
  })

  it('posts form bodies for file operations', async () => {
    const { client, call } = setup({ body: { file: { id: 9 } } }, {}, {})
    await client.createFolder('New', 3)
    await client.moveFiles([1, 2], 7)
    await client.deleteFiles([4, 5])
    expect(call(0).body).toEqual({ name: 'New', parent_id: '3' })
    expect(call(1).url.pathname).toBe('/v2/files/move')
    expect(call(1).body).toEqual({ file_ids: '1,2', parent_id: '7' })
    expect(call(2).body).toEqual({ file_ids: '4,5' })
    expect(call(2).init.method).toBe('POST')
  })

  it('gets a token-free URL for a single file', async () => {
    const { client, call } = setup({ body: { url: 'https://cdn/x' } })
    expect(await client.getFileUrl(42)).toBe('https://cdn/x')
    expect(call().url.pathname).toBe('/v2/files/42/url')
  })

  it('polls a zip until it is done', async () => {
    const { client, sleep, call } = setup(
      { body: { zip_id: 11 } },
      { body: { zip_status: 'PROCESSING' } },
      { body: { zip_status: 'DONE', url: 'https://zip', size: 100 } }
    )
    expect(await client.createZip([1, 2])).toEqual({
      url: 'https://zip',
      size: 100,
    })
    expect(call(0).body).toEqual({ file_ids: '1,2' })
    expect(call(1).url.pathname).toBe('/v2/zips/11')
    expect(sleep).toHaveBeenCalledTimes(1)
  })

  it('reports zip errors', async () => {
    const { client } = setup(
      { body: { zip_id: 11 } },
      { body: { zip_status: 'ERROR', error_msg: 'Too big' } }
    )
    await expect(client.createZip([1])).rejects.toThrow('Too big')
  })

  it('times out when polling never finishes', async () => {
    const { client } = setup(
      { body: { zip_id: 1 } },
      { body: { zip_status: 'NEW' } },
      { body: { zip_status: 'NEW' } }
    )
    await expect(
      client.createZip([1], { attempts: 2, interval: 1000 })
    ).rejects.toThrow('Not ready after 2s')
  })

  it('stops polling when aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const { client } = setup({ body: { zip_id: 1 } })
    await expect(
      client.createZip([1], { signal: controller.signal })
    ).rejects.toThrow()
  })

  it('creates server-side download links', async () => {
    const { client, call } = setup(
      { body: { id: 3 } },
      { body: { links_status: 'PROCESSING' } },
      {
        body: {
          links_status: 'DONE',
          links: {
            download_links: ['https://l/1'],
            mp4_links: [],
            media_links: [],
          },
        },
      }
    )
    expect(await client.createDownloadLinks([1, 2])).toEqual(['https://l/1'])
    expect(call(0).url.pathname).toBe('/v2/download_links/create')
    expect(call(0).body).toEqual({ file_ids: '1,2' })
    expect(call(1).url.pathname).toBe('/v2/download_links/3')
  })

  it('reports download link errors', async () => {
    const { client } = setup(
      { body: { id: 3 } },
      { body: { links_status: 'ERROR' } }
    )
    await expect(client.createDownloadLinks([1])).rejects.toThrow(
      'Failed to create download links'
    )
  })

  it('manages transfers', async () => {
    const { client, call } = setup(
      { body: { transfer: { id: 1 } } },
      { body: { transfer: { id: 2 } } },
      {},
      {},
      {}
    )
    await client.addTransfer('magnet:?xt=1', 12)
    await client.addTransfer('https://x')
    await client.cancelTransfers([1, 2])
    await client.retryTransfer(3)
    await client.clearFinishedTransfers()
    expect(call(0).body).toEqual({ url: 'magnet:?xt=1', save_parent_id: '12' })
    expect(call(1).body).toEqual({ url: 'https://x' })
    expect(call(2).body).toEqual({ transfer_ids: '1,2' })
    expect(call(3).body).toEqual({ id: '3' })
    expect(call(4).url.pathname).toBe('/v2/transfers/clean')
  })
})

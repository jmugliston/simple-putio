import { ApiError, UnauthorizedError } from './errors'
import type {
  AccountInfo,
  DownloadLinksResult,
  PutioFile,
  Transfer,
  Zip,
} from './types'

export const API_BASE = 'https://api.put.io/v2'
export const CLIENT_ID = '3652'

type Params = Record<string, string | number | boolean | null | undefined>

interface RequestOptions {
  query?: Params
  body?: Params
  signal?: AbortSignal
}

export interface PollOptions {
  /** Milliseconds between attempts. */
  interval?: number
  /** Maximum number of attempts before giving up. */
  attempts?: number
  signal?: AbortSignal
}

export interface ClientOptions {
  token: string
  fetch?: typeof fetch
  sleep?: (ms: number) => Promise<void>
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

const toSearchParams = (params: Params = {}) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      search.append(key, String(value))
    }
  }
  return search
}

/**
 * A small typed client for the put.io v2 API.
 *
 * The access token is only ever sent in the `Authorization` header, never in a
 * URL, so it cannot leak through logs, history or shared links.
 */
export function createPutioClient({
  token,
  fetch: fetchImpl = globalThis.fetch.bind(globalThis),
  sleep = defaultSleep,
}: ClientOptions) {
  async function request<T>(
    method: 'GET' | 'POST',
    path: string,
    { query, body, signal }: RequestOptions = {}
  ): Promise<T> {
    const url = new URL(API_BASE + path)
    url.search = toSearchParams(query).toString()

    const response = await fetchImpl(url.toString(), {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        Authorization: `token ${token}`,
      },
      body: body ? toSearchParams(body) : undefined,
    })

    const data = await response.json().catch(() => ({}))

    if (response.status === 401) {
      throw new UnauthorizedError()
    }
    if (!response.ok) {
      throw new ApiError(
        data?.error_message || `Request failed (${response.status})`,
        response.status,
        data?.error_type
      )
    }
    return data as T
  }

  async function poll<T>(
    load: () => Promise<T>,
    isDone: (value: T) => boolean,
    { interval = 2000, attempts = 30, signal }: PollOptions = {}
  ): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      signal?.throwIfAborted()
      const value = await load()
      if (isDone(value)) return value
      if (attempt >= attempts) {
        throw new ApiError(
          `Not ready after ${Math.round((interval * attempts) / 1000)}s`,
          408,
          'TIMEOUT'
        )
      }
      await sleep(interval)
    }
  }

  return {
    async getAccountInfo(signal?: AbortSignal) {
      const { info } = await request<{ info: AccountInfo }>(
        'GET',
        '/account/info',
        { signal }
      )
      return info
    },

    async listFiles(parentId: number, signal?: AbortSignal) {
      const { files } = await request<{ files?: PutioFile[] }>(
        'GET',
        '/files/list',
        { query: { parent_id: parentId }, signal }
      )
      return files ?? []
    },

    async listFolders(parentId: number, signal?: AbortSignal) {
      const { files } = await request<{ files?: PutioFile[] }>(
        'GET',
        '/files/list',
        { query: { parent_id: parentId, file_type: 'FOLDER' }, signal }
      )
      return (files ?? []).filter((file) => file.file_type === 'FOLDER')
    },

    async createFolder(name: string, parentId: number) {
      const { file } = await request<{ file: PutioFile }>(
        'POST',
        '/files/create-folder',
        { body: { name, parent_id: parentId } }
      )
      return file
    },

    async moveFiles(ids: number[], parentId: number) {
      await request('POST', '/files/move', {
        body: { file_ids: ids.join(','), parent_id: parentId },
      })
    },

    async deleteFiles(ids: number[]) {
      await request('POST', '/files/delete', {
        body: { file_ids: ids.join(',') },
      })
    },

    /** A temporary, token-free URL for downloading a single file. */
    async getFileUrl(id: number) {
      const { url } = await request<{ url: string }>('GET', `/files/${id}/url`)
      return url
    },

    async createZip(ids: number[], options?: PollOptions) {
      const { zip_id } = await request<{ zip_id: number }>(
        'POST',
        '/zips/create',
        { body: { file_ids: ids.join(',') } }
      )
      const zip = await poll(
        () => request<Zip>('GET', `/zips/${zip_id}`),
        (z) => Boolean(z.error_msg) || ['DONE', 'ERROR'].includes(z.zip_status),
        options
      )
      if (zip.error_msg || zip.zip_status === 'ERROR' || !zip.url) {
        throw new ApiError(zip.error_msg || 'Failed to create zip', 500)
      }
      return { url: zip.url, size: zip.size ?? 0 }
    },

    /**
     * Download links for files and (recursively) folders, generated by put.io.
     * Unlike `/files/{id}/download?oauth_token=…` these are safe to share.
     */
    async createDownloadLinks(ids: number[], options?: PollOptions) {
      const { id } = await request<{ id: number }>(
        'POST',
        '/download_links/create',
        { body: { file_ids: ids.join(',') } }
      )
      const result = await poll(
        () => request<DownloadLinksResult>('GET', `/download_links/${id}`),
        (r) => ['DONE', 'ERROR'].includes(r.links_status),
        options
      )
      if (result.links_status === 'ERROR' || !result.links) {
        throw new ApiError(
          result.error_msg || 'Failed to create download links',
          500
        )
      }
      return result.links.download_links
    },

    async listTransfers(signal?: AbortSignal) {
      const { transfers } = await request<{ transfers?: Transfer[] }>(
        'GET',
        '/transfers/list',
        { signal }
      )
      return transfers ?? []
    },

    async addTransfer(url: string, saveParentId?: number) {
      const { transfer } = await request<{ transfer: Transfer }>(
        'POST',
        '/transfers/add',
        { body: { url, save_parent_id: saveParentId || undefined } }
      )
      return transfer
    },

    async cancelTransfers(ids: number[]) {
      await request('POST', '/transfers/cancel', {
        body: { transfer_ids: ids.join(',') },
      })
    },

    async retryTransfer(id: number) {
      await request('POST', '/transfers/retry', { body: { id } })
    },

    async clearFinishedTransfers() {
      await request('POST', '/transfers/clean')
    },
  }
}

export type PutioClient = ReturnType<typeof createPutioClient>

import type {
  AccountInfo,
  PutioFile,
  Transfer,
} from '../../src/lib/putio/types'
import { makeFile, makeTransfer } from '../../src/test/factories'

export const TEST_TOKEN = 'e2e-test-token'

export interface FakeRequest {
  method: string
  url: string
  headers: Record<string, string>
  body: string | null
}

export interface FakeResponse {
  status: number
  json: unknown
}

export interface RecordedCall {
  method: string
  path: string
  url: string
  query: Record<string, string>
  body: Record<string, string>
  authorization: string | undefined
}

interface Failure {
  status: number
  error_message?: string
  error_type?: string
}

export interface FakePutioState {
  account: AccountInfo
  files: PutioFile[]
  transfers: Transfer[]
}

/** A small, realistic account used unless a test seeds its own. */
export function defaultState(): FakePutioState {
  return {
    account: {
      username: 'e2e-user',
      disk: {
        size: 100 * 1024 ** 3,
        used: 25 * 1024 ** 3,
        avail: 75 * 1024 ** 3,
      },
    },
    files: [
      makeFile({ id: 10, name: 'Movies', file_type: 'FOLDER', size: 0 }),
      makeFile({ id: 11, name: 'Music', file_type: 'FOLDER', size: 0 }),
      makeFile({ id: 20, name: 'holiday.mkv', file_type: 'VIDEO' }),
      makeFile({ id: 21, name: 'notes.txt', file_type: 'TEXT', size: 512 }),
      makeFile({ id: 30, name: 'film.mp4', parent_id: 10, file_type: 'VIDEO' }),
      makeFile({
        id: 31,
        name: 'Classics',
        parent_id: 10,
        file_type: 'FOLDER',
        size: 0,
      }),
      makeFile({ id: 40, name: 'song.mp3', parent_id: 11, file_type: 'AUDIO' }),
    ],
    transfers: [
      makeTransfer({
        id: 1,
        name: 'ubuntu.iso',
        status: 'DOWNLOADING',
        percent_done: 42,
      }),
      makeTransfer({
        id: 2,
        name: 'debian.iso',
        status: 'COMPLETED',
        percent_done: 100,
        finished_at: '2026-01-02T10:00:00',
      }),
      makeTransfer({
        id: 3,
        name: 'broken.torrent',
        status: 'ERROR',
        error_message: 'Tracker unreachable',
      }),
    ],
  }
}

const FINISHED = new Set(['COMPLETED', 'SEEDING'])

const ids = (value: string | undefined) =>
  (value ?? '').split(',').filter(Boolean).map(Number)

const ok = (json: unknown = { status: 'OK' }): FakeResponse => ({
  status: 200,
  json,
})

const error = (status: number, message: string, type = 'ERROR') => ({
  status,
  json: { status: 'ERROR', error_message: message, error_type: type },
})

/**
 * An in-memory stand-in for the put.io v2 API, covering every endpoint used by
 * `src/lib/putio/client.ts`. State changes (create, move, delete, cancel…) are
 * kept, so the UI sees the effect of its own actions on the next refetch.
 */
export class FakePutio {
  state: FakePutioState
  token = TEST_TOKEN
  readonly calls: RecordedCall[] = []
  /** Requests no handler matched: the fixture fails the test if any remain. */
  readonly unhandled: string[] = []
  /** Polls that answer PROCESSING before DONE, for zips and download links. */
  pendingPolls = 0

  private nextId = 1000
  private failures = new Map<string, Failure[]>()
  private jobs = new Map<number, { polls: number; ids: number[] }>()

  constructor(state: Partial<FakePutioState> = {}) {
    this.state = { ...defaultState(), ...state }
  }

  /** Make the next request to `path` (e.g. "/files/list") fail. */
  failNext(path: string, failure: Failure = { status: 500 }) {
    const queue = this.failures.get(path) ?? []
    queue.push(failure)
    this.failures.set(path, queue)
  }

  /** Recorded requests to one endpoint, e.g. `callsTo('/files/move')`. */
  callsTo(path: string) {
    return this.calls.filter((call) => call.path === path)
  }

  filesIn(parentId: number) {
    return this.state.files.filter((file) => file.parent_id === parentId)
  }

  handle(request: FakeRequest): FakeResponse {
    const url = new URL(request.url)
    const path = url.pathname.replace(/^\/v2/, '')
    const query = Object.fromEntries(url.searchParams)
    const body = Object.fromEntries(new URLSearchParams(request.body ?? ''))
    const authorization = request.headers['authorization']
    this.calls.push({
      method: request.method,
      path,
      url: request.url,
      query,
      body,
      authorization,
    })

    if (authorization !== `token ${this.token}`) {
      return error(401, 'Invalid token', 'invalid_grant')
    }

    const failure = this.failures.get(path)?.shift()
    if (failure) {
      return error(
        failure.status,
        failure.error_message ?? 'Something went wrong',
        failure.error_type
      )
    }

    return this.route(request.method, path, query, body)
  }

  private route(
    method: string,
    path: string,
    query: Record<string, string>,
    body: Record<string, string>
  ): FakeResponse {
    const key = `${method} ${path}`
    const { state } = this
    let match: RegExpMatchArray | null

    switch (key) {
      case 'GET /account/info':
        return ok({ info: state.account })

      case 'GET /files/list': {
        const parentId = Number(query.parent_id ?? 0)
        let files = this.filesIn(parentId)
        if (query.file_type) {
          files = files.filter((f) => f.file_type === query.file_type)
        }
        return ok({ files, parent: { id: parentId } })
      }

      case 'POST /files/create-folder': {
        const file = makeFile({
          id: this.nextId++,
          name: body.name,
          parent_id: Number(body.parent_id ?? 0),
          file_type: 'FOLDER',
          size: 0,
        })
        state.files.push(file)
        return ok({ file })
      }

      case 'POST /files/move': {
        const moving = ids(body.file_ids)
        const parentId = Number(body.parent_id)
        for (const file of state.files) {
          if (moving.includes(file.id)) file.parent_id = parentId
        }
        return ok()
      }

      case 'POST /files/delete': {
        const doomed = new Set(ids(body.file_ids))
        // Remove whole subtrees, like put.io
        let changed = true
        while (changed) {
          changed = false
          for (const file of state.files) {
            if (!doomed.has(file.id) && doomed.has(file.parent_id)) {
              doomed.add(file.id)
              changed = true
            }
          }
        }
        state.files = state.files.filter((file) => !doomed.has(file.id))
        return ok()
      }

      case 'POST /zips/create':
        return ok({ zip_id: this.startJob(ids(body.file_ids)) })

      case 'POST /download_links/create':
        return ok({ id: this.startJob(ids(body.file_ids)) })

      case 'GET /transfers/list':
        return ok({ transfers: state.transfers })

      case 'POST /transfers/add': {
        const transfer = makeTransfer({
          id: this.nextId++,
          name: body.url,
          status: 'IN_QUEUE',
          percent_done: 0,
          save_parent_id: Number(body.save_parent_id ?? 0),
        })
        state.transfers.push(transfer)
        return ok({ transfer })
      }

      case 'POST /transfers/cancel': {
        const cancelled = ids(body.transfer_ids)
        state.transfers = state.transfers.filter(
          (t) => !cancelled.includes(t.id)
        )
        return ok()
      }

      case 'POST /transfers/retry': {
        const transfer = state.transfers.find((t) => t.id === Number(body.id))
        if (!transfer) return error(404, 'Transfer not found')
        Object.assign(transfer, {
          status: 'IN_QUEUE',
          error_message: null,
          percent_done: 0,
        })
        return ok({ transfer })
      }

      case 'POST /transfers/clean':
        state.transfers = state.transfers.filter((t) => !FINISHED.has(t.status))
        return ok()
    }

    if (method === 'GET' && (match = path.match(/^\/files\/(\d+)\/url$/))) {
      return ok({ url: `https://cdn.put.io/download/${match[1]}` })
    }

    if (method === 'GET' && (match = path.match(/^\/zips\/(\d+)$/))) {
      const done = this.pollJob(Number(match[1]))
      if (done === null) return error(404, 'Zip not found')
      return ok(
        done
          ? {
              zip_status: 'DONE',
              url: `https://zips.put.io/${match[1]}.zip`,
              size: 4096,
            }
          : { zip_status: 'PROCESSING' }
      )
    }

    if (method === 'GET' && (match = path.match(/^\/download_links\/(\d+)$/))) {
      const id = Number(match[1])
      const done = this.pollJob(id)
      if (done === null) return error(404, 'Links not found')
      const links = this.jobs
        .get(id)!
        .ids.map((fileId) => `https://cdn.put.io/download/${fileId}`)
      return ok(
        done
          ? {
              links_status: 'DONE',
              links: { download_links: links, mp4_links: [], media_links: [] },
            }
          : { links_status: 'PROCESSING' }
      )
    }

    this.unhandled.push(key)
    return error(404, `FakePutio: no handler for ${key}`, 'NOT_MOCKED')
  }

  private startJob(fileIds: number[]) {
    const id = this.nextId++
    this.jobs.set(id, { polls: 0, ids: fileIds })
    return id
  }

  /** `true` once the job is ready, `null` if it does not exist. */
  private pollJob(id: number) {
    const job = this.jobs.get(id)
    if (!job) return null
    job.polls++
    return job.polls > this.pendingPolls
  }
}

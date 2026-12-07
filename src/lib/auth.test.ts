import { fakeBrowser } from 'wxt/testing/fake-browser'

import {
  AuthError,
  buildAuthUrl,
  createState,
  login,
  logout,
  parseAuthResponse,
} from './auth'
import { accessTokenItem } from './storage'

const REDIRECT = 'https://abc.chromiumapp.org/oauth'

describe('createState', () => {
  it('creates distinct 32-character hex values', () => {
    const a = createState()
    expect(a).toMatch(/^[0-9a-f]{32}$/)
    expect(createState()).not.toBe(a)
  })
})

describe('buildAuthUrl', () => {
  it('requests an implicit grant with state', () => {
    const url = new URL(buildAuthUrl(REDIRECT, 'xyz'))
    expect(url.origin + url.pathname).toBe(
      'https://api.put.io/v2/oauth2/authenticate'
    )
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: '3652',
      response_type: 'token',
      redirect_uri: REDIRECT,
      state: 'xyz',
    })
  })
})

describe('parseAuthResponse', () => {
  it('reads the token from the fragment', () => {
    expect(
      parseAuthResponse(`${REDIRECT}#access_token=tok123&state=s1`, 's1')
    ).toBe('tok123')
  })

  it('accepts a response without state', () => {
    expect(parseAuthResponse(`${REDIRECT}#access_token=tok`, 's1')).toBe('tok')
  })

  it('does not truncate tokens containing "="', () => {
    expect(parseAuthResponse(`${REDIRECT}#access_token=a%3Db`, 's')).toBe('a=b')
  })

  it('rejects a mismatched state', () => {
    expect(() =>
      parseAuthResponse(`${REDIRECT}#access_token=tok&state=evil`, 's1')
    ).toThrow(AuthError)
  })

  it('surfaces provider errors', () => {
    expect(() =>
      parseAuthResponse(
        `${REDIRECT}?error=access_denied&error_description=Denied`,
        's'
      )
    ).toThrow('Denied')
    expect(() =>
      parseAuthResponse(`${REDIRECT}#error=access_denied`, 's')
    ).toThrow('access_denied')
  })

  it('requires a token', () => {
    expect(() => parseAuthResponse(`${REDIRECT}#state=s`, 's')).toThrow(
      'No access token'
    )
  })
})

describe('login / logout', () => {
  beforeEach(() => {
    fakeBrowser.identity.getRedirectURL = vi.fn(() => REDIRECT)
  })

  it('stores the token from the auth flow', async () => {
    fakeBrowser.identity.launchWebAuthFlow = vi.fn(async ({ url }) => {
      const state = new URL(url).searchParams.get('state')
      return `${REDIRECT}#access_token=fresh&state=${state}`
    })
    await expect(login()).resolves.toBe('fresh')
    expect(await accessTokenItem.getValue()).toBe('fresh')
  })

  it('fails when the flow is cancelled', async () => {
    fakeBrowser.identity.launchWebAuthFlow = vi.fn(async () => undefined)
    await expect(login()).rejects.toThrow('Login was cancelled')
    expect(await accessTokenItem.getValue()).toBeNull()
  })

  it('clears the token, legacy token and badge on logout', async () => {
    await accessTokenItem.setValue('tok')
    await fakeBrowser.storage.sync.set({ accessToken: 'v2' })
    await fakeBrowser.action.setBadgeText({ text: '3' })
    await logout()
    expect(await accessTokenItem.getValue()).toBeNull()
    expect(await fakeBrowser.storage.sync.get('accessToken')).toEqual({})
    expect(await fakeBrowser.action.getBadgeText({})).toBe('')
  })
})

import { browser } from 'wxt/browser'

import { API_BASE, CLIENT_ID } from './putio/client'
import { accessTokenItem, removeLegacyToken } from './storage'
import { clearBadge } from './badge'

export class AuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthError'
  }
}

export function createState() {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function buildAuthUrl(redirectUri: string, state: string) {
  const url = new URL(`${API_BASE}/oauth2/authenticate`)
  url.searchParams.set('client_id', CLIENT_ID)
  url.searchParams.set('response_type', 'token')
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('state', state)
  return url.toString()
}

/**
 * Extract the access token from the implicit-grant redirect, e.g.
 * `https://<id>.chromiumapp.org/oauth#access_token=abc&state=xyz`.
 */
export function parseAuthResponse(responseUrl: string, expectedState: string) {
  const url = new URL(responseUrl)
  const params = new URLSearchParams(url.hash.replace(/^#/, ''))
  // Some providers return errors in the query string rather than the fragment
  for (const [key, value] of url.searchParams) {
    if (!params.has(key)) params.set(key, value)
  }

  const error = params.get('error')
  if (error) {
    throw new AuthError(params.get('error_description') || error)
  }

  // put.io does not document whether `state` is echoed back, so a missing
  // value is tolerated. A *different* value means the response was not for
  // this request and must be rejected.
  const state = params.get('state')
  if (state !== null && state !== expectedState) {
    throw new AuthError('Login response did not match the request')
  }

  const token = params.get('access_token')
  if (!token) {
    throw new AuthError('No access token in login response')
  }
  return token
}

export async function login() {
  const state = createState()
  const redirectUri = browser.identity.getRedirectURL('oauth')
  const responseUrl = await browser.identity.launchWebAuthFlow({
    url: buildAuthUrl(redirectUri, state),
    interactive: true,
  })
  if (!responseUrl) {
    throw new AuthError('Login was cancelled')
  }
  const token = parseAuthResponse(responseUrl, state)
  await accessTokenItem.setValue(token)
  return token
}

export async function logout() {
  await accessTokenItem.removeValue()
  await removeLegacyToken()
  await clearBadge()
}

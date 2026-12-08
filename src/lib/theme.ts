export type Theme = 'system' | 'light' | 'dark'

const THEMES: readonly Theme[] = ['system', 'light', 'dark']

/**
 * The last applied theme, cached in localStorage (shared by every page of the
 * extension) so a page can apply it synchronously before settings load from
 * extension storage, avoiding a flash of the wrong theme.
 */
const CACHE_KEY = 'theme'

let current: Theme = 'system'
let listening = false

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

function render() {
  const dark =
    current === 'dark' || (current === 'system' && !!darkQuery()?.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

/**
 * Set `data-theme="light" | "dark"` on <html>, resolving "system" from the OS
 * preference and following it while the page is open.
 */
export function applyTheme(theme: Theme) {
  current = theme
  try {
    localStorage.setItem(CACHE_KEY, theme)
  } catch {
    // Storage may be unavailable; the theme still applies for this page
  }
  render()
  if (!listening) {
    darkQuery()?.addEventListener('change', render)
    listening = true
  }
}

/** Apply the cached theme, if any. Call before the first render. */
export function applyCachedTheme() {
  let cached: string | null = null
  try {
    cached = localStorage.getItem(CACHE_KEY)
  } catch {
    // Fall through to the system theme
  }
  applyTheme(THEMES.includes(cached as Theme) ? (cached as Theme) : 'system')
}

import { applyCachedTheme, applyTheme } from './theme'

const root = document.documentElement

// One shared media query: the module subscribes to it once, like a real page
const listeners = new Set<() => void>()
const systemDark = {
  matches: false,
  addEventListener: (_: string, fn: () => void) => listeners.add(fn),
}
function setSystemDark(value: boolean) {
  systemDark.matches = value
  listeners.forEach((fn) => fn())
}

let store: Map<string, string>

beforeEach(() => {
  store = new Map()
  vi.stubGlobal('matchMedia', () => systemDark)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  })
  systemDark.matches = false
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete root.dataset.theme
})

describe('applyTheme', () => {
  it('applies an explicit theme regardless of the system', () => {
    setSystemDark(true)
    applyTheme('light')
    expect(root.dataset.theme).toBe('light')
    applyTheme('dark')
    expect(root.dataset.theme).toBe('dark')
  })

  it('follows the system preference live for "system"', () => {
    applyTheme('system')
    expect(root.dataset.theme).toBe('light')
    setSystemDark(true)
    expect(root.dataset.theme).toBe('dark')
    setSystemDark(false)
    expect(root.dataset.theme).toBe('light')
  })

  it('ignores system changes while an explicit theme is set', () => {
    applyTheme('dark')
    setSystemDark(false)
    expect(root.dataset.theme).toBe('dark')
  })
})

describe('applyCachedTheme', () => {
  it('applies the last applied theme', () => {
    applyTheme('dark')
    delete root.dataset.theme
    applyCachedTheme()
    expect(root.dataset.theme).toBe('dark')
  })

  it('ignores an invalid cached value', () => {
    store.set('theme', 'purple')
    applyCachedTheme()
    expect(root.dataset.theme).toBe('light')
  })

  it('still applies a theme when storage is unavailable', () => {
    vi.stubGlobal('localStorage', undefined)
    setSystemDark(true)
    applyCachedTheme()
    expect(root.dataset.theme).toBe('dark')
  })
})

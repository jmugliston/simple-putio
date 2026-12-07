import { useRef, useState, type KeyboardEvent } from 'react'
import {
  CodeXml,
  ExternalLink,
  LogOut,
  Settings,
  UserRound,
} from 'lucide-react'
import { browser } from 'wxt/browser'

import { AppShell } from '@/app/AppShell'
import { LoginScreen } from '@/app/LoginScreen'
import { Logo } from '@/app/Logo'
import { DiskUsage } from '@/features/account/DiskUsage'
import { useAccount } from '@/features/account/queries'
import { FilesPage } from '@/features/files/FilesPage'
import { TransfersPage } from '@/features/transfers/TransfersPage'
import { logout } from '@/lib/auth'
import { IconButton } from '@/ui/Button'
import { cx } from '@/ui/cx'

const TABS = [
  { id: 'files', label: 'Files' },
  { id: 'transfers', label: 'Transfers' },
] as const

type TabId = (typeof TABS)[number]['id']

const REPO_URL = 'https://github.com/jmugliston/simple-putio'

function AccountMenu() {
  const { data: account } = useAccount()
  const itemClass =
    'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-surface-hover'
  return (
    <>
      <IconButton
        label="Account"
        icon={UserRound}
        popoverTarget="account-menu"
      />
      <div
        id="account-menu"
        popover="auto"
        role="menu"
        aria-label="Account"
        className="inset-auto top-12 right-2 m-0 w-52 rounded-lg border border-line bg-surface-raised p-1 text-fg shadow-xl"
      >
        {account && (
          <p className="truncate px-2 py-1.5 text-xs text-fg-muted">
            Signed in as{' '}
            <span className="font-medium text-fg">{account.username}</span>
          </p>
        )}
        <a
          role="menuitem"
          href="https://app.put.io/"
          target="_blank"
          rel="noreferrer"
          className={itemClass}
        >
          <ExternalLink aria-hidden className="size-4" /> Open put.io
        </a>
        <hr className="my-1 border-line" />
        <button
          role="menuitem"
          type="button"
          onClick={() => void logout()}
          className={cx(itemClass, 'text-danger')}
        >
          <LogOut aria-hidden className="size-4" /> Log out
        </button>
      </div>
    </>
  )
}

function Tabs({
  active,
  onChange,
}: {
  active: TabId
  onChange: (tab: TabId) => void
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  // Arrow keys move between tabs (WAI-ARIA tabs pattern)
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const index = TABS.findIndex((t) => t.id === active)
    const delta = event.key === 'ArrowRight' ? 1 : -1
    const next = TABS[(index + delta + TABS.length) % TABS.length]!
    onChange(next.id)
    refs.current[next.id]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="Sections"
      className="flex gap-1"
      onKeyDown={onKeyDown}
    >
      {TABS.map((tab) => {
        const selected = tab.id === active
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[tab.id] = el
            }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={cx(
              'h-8 rounded-md px-3 font-semibold transition-colors',
              selected
                ? 'bg-accent text-accent-fg'
                : 'text-fg-muted hover:bg-surface-hover hover:text-fg'
            )}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

function LoggedInPopup() {
  const [tab, setTab] = useState<TabId>('files')

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-3">
        <a
          href="https://app.put.io/"
          target="_blank"
          rel="noreferrer"
          aria-label="Open put.io"
          // Nudged down to leave room for the "simple" label above the logo
          className="flex pt-3"
        >
          <Logo className="h-6" />
        </a>
        <Tabs active={tab} onChange={setTab} />
        <div className="ml-auto flex gap-0.5">
          <AccountMenu />
          <IconButton
            label="Settings"
            icon={Settings}
            onClick={() => void browser.runtime.openOptionsPage()}
          />
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="Source on GitHub"
            title="Source on GitHub"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-fg transition-colors hover:bg-surface-hover"
          >
            <CodeXml aria-hidden className="size-4" />
          </a>
        </div>
      </header>
      <main
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        className="min-h-0 grow"
      >
        {tab === 'files' ? <FilesPage /> : <TransfersPage />}
      </main>
      <footer className="flex h-9 shrink-0 items-center justify-center border-t border-line">
        <DiskUsage />
      </footer>
    </div>
  )
}

export function Popup() {
  return (
    <div className="h-[560px] w-[600px] overflow-hidden">
      <AppShell loggedOut={<LoginScreen />}>
        <LoggedInPopup />
      </AppShell>
    </div>
  )
}

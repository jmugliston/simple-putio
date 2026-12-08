import { useId, useState, type ReactNode } from 'react'
import { Folder, FolderCheck, Monitor, Moon, Sun } from 'lucide-react'

import { AppShell } from '@/app/AppShell'
import { LoginScreen } from '@/app/LoginScreen'
import { Logo } from '@/app/Logo'
import { useSettings } from '@/app/session'
import { ROOT_NAME, currentFolder, type Crumb } from '@/features/files/path'
import { FolderPicker } from '@/features/files/FolderPicker'
import { truncate } from '@/lib/format'
import type { Theme } from '@/lib/theme'
import { updateSettings, type BadgeMode, type Settings } from '@/lib/storage'
import { Button } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { Dialog } from '@/ui/Dialog'

const POLL_OPTIONS = [3, 5, 10, 30]
const BADGE_INTERVAL_OPTIONS = [0.5, 1, 5, 15]
const THEMES = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const satisfies readonly { value: Theme; label: string; icon: unknown }[]

const BADGE_MODES: { value: BadgeMode; label: string; hint: string }[] = [
  { value: 'all', label: 'Active and completed', hint: 'e.g. “2/3”' },
  { value: 'active', label: 'Active only', hint: 'Downloads in progress' },
  { value: 'off', label: 'Off', hint: 'No badge' },
]

function Field({
  label,
  hint,
  children,
}: {
  label: ReactNode
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-6 py-4">
      <div>
        <div className="font-medium">{label}</div>
        {hint && <p className="mt-0.5 text-fg-muted">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

const selectClass =
  'h-8 rounded-md border border-line bg-surface px-2 outline-none focus:border-accent'

function ThemeField({ theme }: { theme: Theme }) {
  const name = useId()
  return (
    <Field label={<span id={`${name}-label`}>Theme</span>}>
      <div
        role="radiogroup"
        aria-labelledby={`${name}-label`}
        className="flex rounded-md border border-line bg-surface-muted p-0.5"
      >
        {THEMES.map(({ value, label, icon: Icon }) => (
          <label
            key={value}
            className={cx(
              'flex h-7 cursor-pointer items-center gap-1.5 rounded px-2.5 has-focus-visible:outline-2 has-focus-visible:outline-focus',
              theme === value
                ? 'bg-surface-raised text-fg shadow-sm'
                : 'text-fg-muted hover:text-fg'
            )}
          >
            <input
              type="radio"
              name={name}
              value={value}
              className="sr-only"
              checked={theme === value}
              onChange={() => void updateSettings({ theme: value })}
            />
            <Icon aria-hidden className="size-4" />
            {label}
          </label>
        ))}
      </div>
    </Field>
  )
}

function SaveFolderField({ settings }: { settings: Settings }) {
  const [open, setOpen] = useState(false)
  const [path, setPath] = useState<Crumb[]>([])
  const destination = currentFolder(path)

  return (
    <Field
      label="Save new transfers to"
      hint="Used for links sent from the right-click menu."
    >
      <div className="flex items-center gap-2">
        <span className="flex max-w-48 items-center gap-1.5 truncate">
          <Folder aria-hidden className="size-4 shrink-0 text-pending" />
          {settings.saveFolderName}
        </span>
        <Button onClick={() => setOpen(true)}>Change…</Button>
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Choose a folder"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              icon={FolderCheck}
              aria-label={`Use ${destination.name}`}
              title={destination.name}
              onClick={async () => {
                await updateSettings({
                  saveFolderId: destination.id,
                  saveFolderName:
                    destination.id === 0 ? ROOT_NAME : destination.name,
                })
                setOpen(false)
              }}
            >
              Use {truncate(destination.name, 24)}
            </Button>
          </>
        }
      >
        <FolderPicker path={path} onPathChange={setPath} />
      </Dialog>
    </Field>
  )
}

function SettingsForm() {
  const settings = useSettings()
  const badgeModeName = useId()
  const save = (patch: Partial<Settings>) => void updateSettings(patch)

  return (
    <div className="divide-y divide-line">
      <ThemeField theme={settings.theme} />

      <SaveFolderField settings={settings} />

      <Field label="Notify when links are sent" hint="Errors are always shown.">
        <input
          type="checkbox"
          aria-label="Notify when links are sent"
          className="size-4"
          checked={settings.notifyOnAdd}
          onChange={(e) => save({ notifyOnAdd: e.target.checked })}
        />
      </Field>

      <Field
        label="Popup refresh"
        hint="How often files and transfers update while the popup is open."
      >
        <select
          aria-label="Popup refresh"
          className={selectClass}
          value={settings.pollIntervalSeconds}
          onChange={(e) =>
            save({ pollIntervalSeconds: Number(e.target.value) })
          }
        >
          {POLL_OPTIONS.map((s) => (
            <option key={s} value={s}>
              Every {s} seconds
            </option>
          ))}
        </select>
      </Field>

      <div
        role="radiogroup"
        aria-labelledby={`${badgeModeName}-label`}
        className="py-4"
      >
        <div id={`${badgeModeName}-label`} className="font-medium">
          Toolbar badge
        </div>
        <p className="mt-0.5 text-fg-muted">
          Transfer counts shown on the extension icon.
        </p>
        <div className="mt-3 space-y-2">
          {BADGE_MODES.map((mode) => (
            <label key={mode.value} className="flex items-center gap-2">
              <input
                type="radio"
                name={badgeModeName}
                value={mode.value}
                checked={settings.badgeMode === mode.value}
                onChange={() => save({ badgeMode: mode.value })}
              />
              {mode.label}
              <span className="text-fg-muted">{mode.hint}</span>
            </label>
          ))}
        </div>
      </div>

      <Field
        label="Badge refresh"
        hint="How often the badge checks put.io in the background."
      >
        <select
          aria-label="Badge refresh"
          className={selectClass}
          disabled={settings.badgeMode === 'off'}
          value={settings.badgeIntervalMinutes}
          onChange={(e) =>
            save({ badgeIntervalMinutes: Number(e.target.value) })
          }
        >
          {BADGE_INTERVAL_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {m < 1
                ? `Every ${m * 60} seconds`
                : `Every ${m} minute${m === 1 ? '' : 's'}`}
            </option>
          ))}
        </select>
      </Field>
    </div>
  )
}

export function Options() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <header className="mb-6 flex items-center gap-3">
        <Logo className="h-7" />
        <h1 className="text-xl font-semibold">Settings</h1>
      </header>
      <div className="rounded-xl border border-line bg-surface-raised px-5">
        <AppShell loggedOut={<LoginScreen />}>
          <SettingsForm />
        </AppShell>
      </div>
      <p className="mt-4 text-xs text-fg-muted">
        Settings sync across your browsers. Changes save automatically.
      </p>
    </div>
  )
}

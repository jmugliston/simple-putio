import { useState } from 'react'
import { FolderInput, FolderPlus, Trash2 } from 'lucide-react'

import { truncate } from '@/lib/format'
import { Button } from '@/ui/Button'
import { CopyButton } from '@/ui/CopyButton'
import { Dialog } from '@/ui/Dialog'
import { currentFolder, type Crumb } from './path'
import { FolderPicker } from './FolderPicker'

const BUTTON_NAME_MAX = 24

export function NewFolderDialog({
  open,
  parentName,
  onClose,
  onCreate,
}: {
  open: boolean
  parentName: string
  onClose: () => void
  onCreate: (name: string) => void
}) {
  const [name, setName] = useState('')
  const trimmed = name.trim()
  const close = () => {
    setName('')
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New folder"
      description={`Create a folder in ${parentName}`}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!trimmed) return
          onCreate(trimmed)
          close()
        }}
      >
        <div className="p-4">
          <label htmlFor="new-folder-name" className="mb-1 block font-medium">
            Folder name
          </label>
          <input
            id="new-folder-name"
            autoFocus
            autoComplete="off"
            value={name}
            maxLength={255}
            onChange={(event) => setName(event.target.value)}
            className="h-9 w-full rounded-md border border-line bg-surface px-2.5 outline-none focus:border-accent focus:ring-2 focus:ring-accent/40"
          />
        </div>
        <footer className="flex justify-end gap-2 border-t border-line px-4 py-3">
          <Button onClick={close}>Cancel</Button>
          <Button
            type="submit"
            variant="primary"
            icon={FolderPlus}
            disabled={!trimmed}
          >
            Create
          </Button>
        </footer>
      </form>
    </Dialog>
  )
}

export function MoveDialog({
  open,
  ids,
  initialPath,
  onClose,
  onMove,
}: {
  open: boolean
  ids: number[]
  initialPath: Crumb[]
  onClose: () => void
  onMove: (destination: Crumb) => void
}) {
  const [path, setPath] = useState<Crumb[] | null>(null)
  const activePath = path ?? initialPath
  const destination = currentFolder(activePath)
  const count = ids.length
  const close = () => {
    setPath(null)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={`Move ${count} item${count === 1 ? '' : 's'}`}
      description="Choose a destination folder"
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="primary"
            icon={FolderInput}
            disabled={ids.includes(destination.id)}
            aria-label={`Move to ${destination.name}`}
            title={destination.name}
            onClick={() => {
              onMove(destination)
              close()
            }}
          >
            Move to {truncate(destination.name, BUTTON_NAME_MAX)}
          </Button>
        </>
      }
    >
      <FolderPicker
        path={activePath}
        onPathChange={setPath}
        disabledIds={ids}
      />
    </Dialog>
  )
}

export function LinksDialog({
  links,
  onClose,
}: {
  links: string[] | null
  onClose: () => void
}) {
  const text = (links ?? []).join('\n')
  return (
    <Dialog
      open={links !== null}
      onClose={onClose}
      title="Download links"
      description={`${links?.length ?? 0} link${links?.length === 1 ? '' : 's'}. Use them in your download manager.`}
      footer={
        <>
          <Button onClick={onClose}>Close</Button>
          <CopyButton text={text} label="Copy all" />
        </>
      }
    >
      <div className="p-4">
        <textarea
          readOnly
          aria-label="Links, one per line"
          rows={8}
          value={text}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full resize-none rounded-md border border-line bg-surface p-2 font-mono text-xs outline-none focus:border-accent"
        />
      </div>
    </Dialog>
  )
}

export function ConfirmDeleteDialog({
  names,
  onClose,
  onConfirm,
}: {
  names: string[] | null
  onClose: () => void
  onConfirm: () => void
}) {
  const count = names?.length ?? 0
  return (
    <Dialog
      open={names !== null}
      onClose={onClose}
      title={`Delete ${count === 1 ? `“${names?.[0]}”` : `${count} items`}?`}
      description="If trash is enabled on your account, you can restore them from put.io."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            icon={Trash2}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            Delete
          </Button>
        </>
      }
    >
      {count > 1 && (
        <ul className="max-h-40 list-disc overflow-auto py-3 pr-4 pl-8 text-fg-muted">
          {names?.map((name) => (
            <li key={name} className="truncate">
              {name}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}

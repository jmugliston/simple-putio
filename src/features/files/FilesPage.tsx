import { useState, type KeyboardEvent } from 'react'
import {
  ArrowUp,
  FileArchive,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Link,
  Trash2,
  X,
} from 'lucide-react'

import { formatBytes } from '@/lib/format'
import { errorMessage } from '@/lib/putio/errors'
import type { PutioFile } from '@/lib/putio/types'
import { IconButton } from '@/ui/Button'
import { CopyButton } from '@/ui/CopyButton'
import { CenteredSpinner, EmptyState, ErrorState, Spinner } from '@/ui/Feedback'
import { useToast } from '@/ui/toast-context'
import { Breadcrumbs } from './Breadcrumbs'
import {
  ConfirmDeleteDialog,
  LinksDialog,
  MoveDialog,
  NewFolderDialog,
} from './dialogs'
import { FileRow } from './FileRow'
import { currentFolder, isFolder, type Crumb } from './path'
import {
  useCreateFolder,
  useCreateZip,
  useDeleteFiles,
  useDownloadFile,
  useDownloadLinks,
  useFiles,
  useMoveFiles,
} from './queries'

type OpenDialog = 'new-folder' | 'move' | null

export function FilesPage() {
  const toast = useToast()
  const [path, setPath] = useState<Crumb[]>([])
  const [selection, setSelection] = useState<Set<number>>(new Set())
  const [dialog, setDialog] = useState<OpenDialog>(null)
  const [pendingDelete, setPendingDelete] = useState<PutioFile[] | null>(null)
  const [links, setLinks] = useState<string[] | null>(null)

  const folder = currentFolder(path)
  const {
    data: files = [],
    error,
    isPending,
    isFetching,
    refetch,
  } = useFiles(folder.id)

  const createFolder = useCreateFolder()
  const moveFiles = useMoveFiles()
  const deleteFiles = useDeleteFiles()
  const createZip = useCreateZip()
  const downloadLinks = useDownloadLinks()
  const downloadFile = useDownloadFile()

  // Selection only ever refers to files that are still listed
  const selected = files.filter((file) => selection.has(file.id))
  const selectedIds = selected.map((file) => file.id)
  const allSelected = files.length > 0 && selected.length === files.length
  const busy =
    createFolder.isPending ||
    moveFiles.isPending ||
    deleteFiles.isPending ||
    createZip.isPending ||
    downloadLinks.isPending

  const navigate = (next: Crumb[]) => {
    setSelection(new Set())
    setPath(next)
  }

  const toggle = (id: number) =>
    setSelection((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const fail = (title: string) => (err: unknown) =>
    toast.show({ title, description: errorMessage(err), tone: 'error' })

  const zip = (ids: number[]) =>
    createZip.mutate(ids, {
      onSuccess: ({ url, size }) =>
        toast.show({
          title: 'Zip ready',
          tone: 'success',
          duration: null,
          description: (
            <div className="space-y-2">
              <p>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-progress underline"
                >
                  Download zip
                </a>{' '}
                ({formatBytes(size)})
              </p>
              <CopyButton text={url} label="Copy link" />
              <p className="text-xs">
                A download manager is recommended for large files: browsers are
                bad at resuming broken downloads.
              </p>
            </div>
          ),
        }),
      onError: fail('Could not create zip'),
    })

  const download = (file: PutioFile) => {
    if (isFolder(file)) zip([file.id])
    else downloadFile.mutate(file.id, { onError: fail('Download failed') })
  }

  const onListKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement
    if (event.key === 'Backspace' && path.length > 0) {
      event.preventDefault()
      navigate(path.slice(0, -1))
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const rows = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[data-row]')
    )
    const index = rows.findIndex((row) => row.contains(target))
    const next =
      event.key === 'ArrowDown'
        ? rows[Math.min(rows.length - 1, index + 1)]
        : rows[Math.max(0, index - 1)]
    if (next) {
      event.preventDefault()
      next.focus()
    }
  }

  let body
  if (isPending) {
    body = <CenteredSpinner label="Loading files" />
  } else if (error && files.length === 0) {
    body = (
      <ErrorState message={errorMessage(error)} onRetry={() => refetch()} />
    )
  } else if (files.length === 0) {
    body = (
      <EmptyState icon={FolderOpen} title="This folder is empty">
        Right-click a link or magnet on any page and choose “Send to put.io”.
      </EmptyState>
    )
  } else {
    body = (
      <ul aria-label={`Contents of ${folder.name}`} onKeyDown={onListKeyDown}>
        {files.map((file) => (
          <FileRow
            key={file.id}
            file={file}
            selected={selection.has(file.id)}
            downloading={
              (downloadFile.isPending && downloadFile.variables === file.id) ||
              (createZip.isPending &&
                createZip.variables?.length === 1 &&
                createZip.variables[0] === file.id)
            }
            onToggle={() => toggle(file.id)}
            onOpen={() => navigate([...path, { id: file.id, name: file.name }])}
            onDownload={() => download(file)}
          />
        ))}
      </ul>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 items-center gap-1 border-b border-line px-2">
        <IconButton
          label="Up one folder"
          icon={ArrowUp}
          disabled={path.length === 0}
          onClick={() => navigate(path.slice(0, -1))}
        />
        <Breadcrumbs path={path} onNavigate={navigate} className="grow" />
        {(busy || (isFetching && !isPending)) && (
          <Spinner
            label={busy ? 'Working' : 'Refreshing'}
            className="mx-1 size-4"
          />
        )}
        <IconButton
          label="New folder"
          icon={FolderPlus}
          onClick={() => setDialog('new-folder')}
        />
      </div>

      <div className="flex h-10 items-center gap-1 border-b border-line bg-surface-muted pr-2 pl-3">
        <input
          type="checkbox"
          aria-label="Select all"
          disabled={files.length === 0}
          checked={allSelected}
          ref={(el) => {
            if (el) el.indeterminate = selected.length > 0 && !allSelected
          }}
          onChange={() =>
            setSelection(new Set(allSelected ? [] : files.map((f) => f.id)))
          }
          className="size-4 cursor-pointer"
        />
        {selected.length === 0 ? (
          <span className="px-2 text-xs font-medium tracking-wide text-fg-muted uppercase">
            Name
          </span>
        ) : (
          <>
            <span className="px-2 font-medium" aria-live="polite">
              {selected.length} selected
            </span>
            <IconButton
              label="Clear selection"
              icon={X}
              className="size-6"
              onClick={() => setSelection(new Set())}
            />
            <div
              role="toolbar"
              aria-label="Selection actions"
              className="ml-auto flex gap-0.5"
            >
              <IconButton
                label="Get download links"
                icon={Link}
                disabled={busy}
                loading={downloadLinks.isPending}
                onClick={() =>
                  downloadLinks.mutate(selectedIds, {
                    onSuccess: setLinks,
                    onError: fail('Could not get download links'),
                  })
                }
              />
              <IconButton
                label="Zip and download"
                icon={FileArchive}
                disabled={busy}
                loading={createZip.isPending && selectedIds.length > 1}
                onClick={() => zip(selectedIds)}
              />
              <IconButton
                label="Move"
                icon={FolderInput}
                disabled={busy}
                onClick={() => setDialog('move')}
              />
              <IconButton
                label="Delete"
                icon={Trash2}
                disabled={busy}
                loading={deleteFiles.isPending}
                className="hover:text-danger"
                onClick={() => setPendingDelete(selected)}
              />
            </div>
          </>
        )}
      </div>

      <div className="min-h-0 grow overflow-auto">{body}</div>

      <NewFolderDialog
        open={dialog === 'new-folder'}
        parentName={folder.name}
        onClose={() => setDialog(null)}
        onCreate={(name) =>
          createFolder.mutate(
            { name, parentId: folder.id },
            {
              onSuccess: () =>
                toast.show({ title: `Created “${name}”`, tone: 'success' }),
              onError: fail('Could not create folder'),
            }
          )
        }
      />
      <MoveDialog
        open={dialog === 'move'}
        ids={selectedIds}
        initialPath={path}
        onClose={() => setDialog(null)}
        onMove={(destination) =>
          moveFiles.mutate(
            { ids: selectedIds, parentId: destination.id },
            {
              onSuccess: () => {
                setSelection(new Set())
                toast.show({
                  title: `Moved to ${destination.name}`,
                  tone: 'success',
                })
              },
              onError: fail('Could not move'),
            }
          )
        }
      />
      <ConfirmDeleteDialog
        names={pendingDelete?.map((file) => file.name) ?? null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          const ids = pendingDelete?.map((file) => file.id) ?? []
          deleteFiles.mutate(ids, {
            onSuccess: () => setSelection(new Set()),
            onError: fail('Could not delete'),
          })
        }}
      />
      <LinksDialog links={links} onClose={() => setLinks(null)} />
    </div>
  )
}

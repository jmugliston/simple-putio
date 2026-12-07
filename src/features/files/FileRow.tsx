import {
  Download,
  File,
  FileArchive,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Folder,
  type LucideIcon,
} from 'lucide-react'

import { formatBytes, formatRelativeTime, parseApiDate } from '@/lib/format'
import type { PutioFile } from '@/lib/putio/types'
import { IconButton } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { isFolder } from './path'

const FILE_ICONS: Record<string, LucideIcon> = {
  FOLDER: Folder,
  VIDEO: FileVideo,
  AUDIO: FileAudio,
  IMAGE: FileImage,
  ARCHIVE: FileArchive,
  PDF: FileText,
  TEXT: FileText,
}

export interface FileRowProps {
  file: PutioFile
  selected: boolean
  downloading: boolean
  onToggle: () => void
  onOpen: () => void
  onDownload: () => void
}

export function FileRow({
  file,
  selected,
  downloading,
  onToggle,
  onOpen,
  onDownload,
}: FileRowProps) {
  const Icon = FILE_ICONS[file.file_type] ?? File
  const folder = isFolder(file)
  const created = parseApiDate(file.created_at)

  return (
    <li
      className={cx(
        'group flex items-center gap-1 border-b border-line pr-2 pl-3',
        selected ? 'bg-accent-soft' : 'hover:bg-surface-muted'
      )}
    >
      <input
        type="checkbox"
        aria-label={`Select ${file.name}`}
        checked={selected}
        onChange={onToggle}
        className="size-4 shrink-0 cursor-pointer"
      />
      <button
        type="button"
        data-row
        onClick={folder ? onOpen : onToggle}
        onKeyDown={(event) => {
          // Space selects, Enter opens (folders) — like a file manager
          if (event.key === ' ') {
            event.preventDefault()
            onToggle()
          }
        }}
        title={folder ? 'Open folder' : 'Select file'}
        className="flex min-w-0 grow items-center gap-3 rounded px-2 py-2 text-left"
      >
        <Icon
          aria-hidden
          className={cx(
            'size-5 shrink-0',
            folder ? 'text-pending' : 'text-fg-muted'
          )}
        />
        <span className="min-w-0">
          <span className="block truncate">{file.name}</span>
          <span className="block text-xs text-fg-muted">
            {formatBytes(file.size)}
            {created && (
              <>
                {' · '}
                <time
                  dateTime={created.toISOString()}
                  title={created.toLocaleString()}
                >
                  {formatRelativeTime(created)}
                </time>
              </>
            )}
          </span>
        </span>
      </button>
      <IconButton
        label={
          folder ? `Download ${file.name} as zip` : `Download ${file.name}`
        }
        icon={Download}
        loading={downloading}
        onClick={onDownload}
        className="opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
      />
    </li>
  )
}

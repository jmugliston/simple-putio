import { Folder, FolderOpen } from 'lucide-react'

import { errorMessage } from '@/lib/putio/errors'
import { CenteredSpinner, EmptyState, ErrorState } from '@/ui/Feedback'
import { Breadcrumbs } from './Breadcrumbs'
import { currentFolder, type Crumb } from './path'
import { useFolders } from './queries'

export interface FolderPickerProps {
  path: Crumb[]
  onPathChange: (path: Crumb[]) => void
  /** Folders that cannot be entered (e.g. the ones being moved). */
  disabledIds?: number[]
}

/** Browse folders to choose a destination. */
export function FolderPicker({
  path,
  onPathChange,
  disabledIds = [],
}: FolderPickerProps) {
  const folder = currentFolder(path)
  const { data: folders, error, isPending, refetch } = useFolders(folder.id)

  return (
    <div className="flex h-64 flex-col">
      <Breadcrumbs
        path={path}
        onNavigate={onPathChange}
        className="border-b border-line px-3 py-2"
      />
      <div className="min-h-0 grow overflow-auto">
        {isPending ? (
          <CenteredSpinner label="Loading folders" />
        ) : error ? (
          <ErrorState message={errorMessage(error)} onRetry={() => refetch()} />
        ) : folders.length === 0 ? (
          <EmptyState icon={FolderOpen} title="No folders here" />
        ) : (
          <ul aria-label="Folders">
            {folders.map((item) => {
              const disabled = disabledIds.includes(item.id)
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onPathChange([...path, { id: item.id, name: item.name }])
                    }
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Folder
                      aria-hidden
                      className="size-4 shrink-0 text-pending"
                    />
                    <span className="truncate">{item.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

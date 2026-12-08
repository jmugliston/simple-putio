import { useState } from 'react'
import { BrushCleaning, CloudDownload } from 'lucide-react'

import { errorMessage } from '@/lib/putio/errors'
import type { Transfer } from '@/lib/putio/types'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { CenteredSpinner, EmptyState, ErrorState } from '@/ui/Feedback'
import { useToast } from '@/ui/toast-context'
import {
  isActive,
  isFinished,
  useCancelTransfer,
  useClearFinished,
  useRetryTransfer,
  useTransfers,
} from './queries'
import { TransferRow } from './TransferRow'

export function TransfersPage() {
  const toast = useToast()
  const { data: transfers = [], error, isPending, refetch } = useTransfers()
  const cancel = useCancelTransfer()
  const retry = useRetryTransfer()
  const clearFinished = useClearFinished()
  const [confirmCancel, setConfirmCancel] = useState<Transfer | null>(null)

  const active = transfers.filter(isActive).length
  const finished = transfers.filter(isFinished).length

  const fail = (title: string) => (err: unknown) =>
    toast.show({ title, description: errorMessage(err), tone: 'error' })

  let body
  if (isPending) {
    body = <CenteredSpinner label="Loading transfers" />
  } else if (error && transfers.length === 0) {
    body = (
      <ErrorState message={errorMessage(error)} onRetry={() => refetch()} />
    )
  } else if (transfers.length === 0) {
    body = (
      <EmptyState icon={CloudDownload} title="No transfers">
        Right-click a link or magnet, or select text containing one, and choose
        “Send to put.io”.
      </EmptyState>
    )
  } else {
    body = (
      <ul aria-label="Transfers">
        {transfers.map((transfer) => (
          <TransferRow
            key={transfer.id}
            transfer={transfer}
            cancelling={cancel.isPending && cancel.variables === transfer.id}
            retrying={retry.isPending && retry.variables === transfer.id}
            onCancel={() =>
              isActive(transfer)
                ? setConfirmCancel(transfer)
                : cancel.mutate(transfer.id, {
                    onError: fail('Could not cancel'),
                  })
            }
            onRetry={() =>
              retry.mutate(transfer.id, { onError: fail('Could not retry') })
            }
          />
        ))}
      </ul>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 items-center gap-2 border-b border-line pr-2 pl-4">
        <p className="grow text-fg-muted" aria-live="polite">
          {transfers.length > 0 && `${active} active · ${finished} finished`}
        </p>
        <Button
          variant="ghost"
          icon={BrushCleaning}
          disabled={finished === 0}
          loading={clearFinished.isPending}
          onClick={() =>
            clearFinished.mutate(undefined, {
              onError: fail('Could not clear transfers'),
            })
          }
        >
          Clear finished
        </Button>
      </div>
      <div className="min-h-0 grow overflow-auto">{body}</div>

      <Dialog
        open={confirmCancel !== null}
        onClose={() => setConfirmCancel(null)}
        title="Cancel transfer?"
        description={confirmCancel?.name}
        footer={
          <>
            <Button onClick={() => setConfirmCancel(null)}>Keep</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (confirmCancel) {
                  cancel.mutate(confirmCancel.id, {
                    onError: fail('Could not cancel'),
                  })
                }
                setConfirmCancel(null)
              }}
            >
              Cancel transfer
            </Button>
          </>
        }
      />
    </div>
  )
}

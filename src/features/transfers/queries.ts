import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useClient, useSettings } from '@/app/session'
import { requestBadgeRefresh } from '@/lib/background'
import { ACTIVE_STATUSES } from '@/lib/badge'
import { parseApiDate } from '@/lib/format'
import type { Transfer } from '@/lib/putio/types'

export const transfersKey = ['transfers'] as const

const FINISHED = new Set(['COMPLETED', 'SEEDING'])

export const isActive = (t: Pick<Transfer, 'status'>) =>
  ACTIVE_STATUSES.includes(t.status)
export const isFinished = (t: Pick<Transfer, 'status'>) =>
  FINISHED.has(t.status)

const time = (value: string | null) => parseApiDate(value)?.getTime() ?? 0

/** Unfinished transfers first, then the most recently finished. */
export function sortTransfers(transfers: Transfer[]) {
  return [...transfers].sort((a, b) => {
    const finishedA = isFinished(a)
    const finishedB = isFinished(b)
    if (finishedA !== finishedB) return finishedA ? 1 : -1
    return (
      time(b.finished_at ?? b.created_at) - time(a.finished_at ?? a.created_at)
    )
  })
}

export function useTransfers() {
  const client = useClient()
  const { pollIntervalSeconds } = useSettings()
  return useQuery({
    queryKey: transfersKey,
    queryFn: ({ signal }) => client.listTransfers(signal),
    select: sortTransfers,
    refetchInterval: pollIntervalSeconds * 1000,
  })
}

function useTransferMutation<T>(mutationFn: (variables: T) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: transfersKey })
      await requestBadgeRefresh()
    },
  })
}

export function useCancelTransfer() {
  const client = useClient()
  return useTransferMutation((id: number) => client.cancelTransfers([id]))
}

export function useRetryTransfer() {
  const client = useClient()
  return useTransferMutation((id: number) => client.retryTransfer(id))
}

export function useClearFinished() {
  const client = useClient()
  return useTransferMutation(() => client.clearFinishedTransfers())
}

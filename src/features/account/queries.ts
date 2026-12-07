import { useQuery } from '@tanstack/react-query'

import { useClient } from '@/app/session'

export const accountKey = ['account'] as const

export function useAccount() {
  const client = useClient()
  return useQuery({
    queryKey: accountKey,
    queryFn: ({ signal }) => client.getAccountInfo(signal),
    staleTime: 60_000,
  })
}

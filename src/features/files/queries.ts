import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { browser } from 'wxt/browser'

import { useClient, useSettings } from '@/app/session'

export const filesKey = (folderId: number) => ['files', folderId] as const
export const foldersKey = (folderId: number) => ['folders', folderId] as const

export function useFiles(folderId: number) {
  const client = useClient()
  const { pollIntervalSeconds } = useSettings()
  return useQuery({
    queryKey: filesKey(folderId),
    queryFn: ({ signal }) => client.listFiles(folderId, signal),
    refetchInterval: pollIntervalSeconds * 1000,
  })
}

export function useFolders(folderId: number) {
  const client = useClient()
  return useQuery({
    queryKey: foldersKey(folderId),
    queryFn: ({ signal }) => client.listFolders(folderId, signal),
  })
}

/** Mutations that change the file tree refresh every cached listing. */
function useInvalidateFiles() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['files'] }),
      queryClient.invalidateQueries({ queryKey: ['folders'] }),
      queryClient.invalidateQueries({ queryKey: ['account'] }),
    ])
}

export function useCreateFolder() {
  const client = useClient()
  const invalidate = useInvalidateFiles()
  return useMutation({
    mutationFn: ({ name, parentId }: { name: string; parentId: number }) =>
      client.createFolder(name, parentId),
    onSettled: invalidate,
  })
}

export function useMoveFiles() {
  const client = useClient()
  const invalidate = useInvalidateFiles()
  return useMutation({
    mutationFn: ({ ids, parentId }: { ids: number[]; parentId: number }) =>
      client.moveFiles(ids, parentId),
    onSettled: invalidate,
  })
}

export function useDeleteFiles() {
  const client = useClient()
  const invalidate = useInvalidateFiles()
  return useMutation({
    mutationFn: (ids: number[]) => client.deleteFiles(ids),
    onSettled: invalidate,
  })
}

export function useCreateZip() {
  const client = useClient()
  return useMutation({
    mutationFn: (ids: number[]) => client.createZip(ids),
  })
}

export function useDownloadLinks() {
  const client = useClient()
  return useMutation({
    mutationFn: (ids: number[]) => client.createDownloadLinks(ids),
  })
}

export function useDownloadFile() {
  const client = useClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const url = await client.getFileUrl(id)
      await browser.downloads.download({ url })
    },
  })
}

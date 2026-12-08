import type { PutioFile } from '@/lib/putio/types'

export interface Crumb {
  id: number
  name: string
}

export const ROOT_NAME = 'Your Files'

export const currentFolder = (path: Crumb[]): Crumb =>
  path[path.length - 1] ?? { id: 0, name: ROOT_NAME }

export const isFolder = (file: Pick<PutioFile, 'file_type'>) =>
  file.file_type === 'FOLDER'

export type FileType =
  | 'FOLDER'
  | 'FILE'
  | 'VIDEO'
  | 'AUDIO'
  | 'IMAGE'
  | 'ARCHIVE'
  | 'PDF'
  | 'TEXT'
  | 'SWF'

export interface PutioFile {
  id: number
  name: string
  parent_id: number
  file_type: FileType | string
  size: number
  created_at: string
  updated_at?: string
  content_type?: string
}

export type TransferStatus =
  | 'IN_QUEUE'
  | 'WAITING'
  | 'PREPARING_DOWNLOAD'
  | 'DOWNLOADING'
  | 'COMPLETING'
  | 'SEEDING'
  | 'COMPLETED'
  | 'STOPPING'
  | 'ERROR'
  | 'WAITING_FOR_COMPLETE_QUEUE'
  | 'WAITING_FOR_DOWNLOAD'

export interface Transfer {
  id: number
  name: string
  status: TransferStatus
  percent_done: number | null
  down_speed: number | null
  estimated_time: number | null
  size: number | null
  downloaded: number | null
  created_at: string
  finished_at: string | null
  error_message: string | null
  file_id: number | null
  save_parent_id: number | null
}

export interface AccountInfo {
  username: string
  disk: { avail: number; used: number; size: number }
}

export interface Zip {
  zip_status: 'NEW' | 'PROCESSING' | 'DONE' | 'ERROR'
  url?: string
  size?: number
  missing_files?: unknown[]
  error_msg?: string
}

export interface DownloadLinksResult {
  links_status: 'NEW' | 'PROCESSING' | 'DONE' | 'ERROR'
  links?: {
    download_links: string[]
    mp4_links: string[]
    media_links: string[]
  }
  error_msg?: string
}

import type { ReactNode } from 'react'

export type NotificationTheme = 'light' | 'dark'

export interface NotificationAction {
  type: string
  params?: Record<string, unknown>
  [key: string]: unknown
}

export interface NotificationPayload {
  title?: unknown
  message?: unknown
  action?: unknown
  [key: string]: unknown
}

export interface NotificationItem {
  id: string
  eventType?: string | null
  isRead: boolean
  payload: NotificationPayload | null
  createdAt?: string | null
  sentAt?: string | null
  readAt?: string | null
}

export interface NotificationPageInfo {
  size: number
  number: number
  totalElements: number
  totalPages: number
}

export interface NotificationPage {
  content: NotificationItem[]
  page: NotificationPageInfo
}

export interface NotificationProviderProps {
  apiBaseUrl: string
  recipientId: string
  theme?: NotificationTheme
  onNavigate?: (action: NotificationAction) => void | Promise<void>
  children: ReactNode
}

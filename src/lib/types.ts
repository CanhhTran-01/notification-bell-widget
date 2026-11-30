import type { ReactNode } from 'react'

export type NotificationTheme = 'light' | 'dark'

export type NotificationEventType =
  | 'GLOBAL'
  | 'WELCOME'
  | 'EMAIL_VERIFICATION'
  | 'PASSWORD_RESET'
  | 'PASSWORD_CHANGED'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_UNLOCKED'
  | 'NEW_DEVICE_LOGIN'
  | 'OTP'
  | 'ACCOUNT_DELETED'
  | 'SYSTEM_ANNOUNCEMENT'
  | 'MAINTENANCE_NOTICE'
  | 'ADMISSION_UPDATE'
  | 'COURSE_REGISTRATION_OPEN'
  | 'EXAM_SCORE_UPDATED'
  | 'ACADEMIC_WARNING'

export interface NotificationError {
  httpStatus: number | null
  code: number | null
  message: string
  operation: string
}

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
  eventType?: NotificationEventType | (string & {}) | null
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
  onError?: (error: NotificationError) => void
  children: ReactNode
}

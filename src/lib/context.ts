import { createContext, useContext } from 'react'
import type { NotificationAction, NotificationTheme } from './types'

export interface NotificationContextValue {
  apiBaseUrl: string
  recipientId: string
  theme: NotificationTheme
  onNavigate?: (action: NotificationAction) => void | Promise<void>
  unreadCount: number | null
  countStatus: 'idle' | 'loading' | 'success' | 'error'
  streamStatus: 'idle' | 'connecting' | 'live' | 'reconnecting' | 'unsupported'
  revision: number
  refresh: () => void
  markRead: (notificationId: string) => Promise<void>
  markAllRead: () => Promise<void>
  reportError: (error: unknown, operation: string, group?: string) => void
}

export const NotificationContext = createContext<NotificationContextValue | null>(null)

export function useNotificationContext(): NotificationContextValue {
  const value = useContext(NotificationContext)
  if (!value) throw new Error('NotificationBell cần được đặt bên trong NotificationProvider.')
  return value
}

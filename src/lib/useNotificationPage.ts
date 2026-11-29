import { useEffect, useState } from 'react'
import { getNotifications } from './api'
import type { NotificationPage } from './types'

interface PageState {
  key: string
  status: 'loading' | 'success' | 'error'
  data: NotificationPage | null
  error: string | null
}

export function useNotificationPage(
  apiBaseUrl: string,
  recipientId: string,
  unreadOnly: boolean,
  pageNumber: number,
  pageSize: number,
  retry: number,
): Omit<PageState, 'key'> {
  const key = JSON.stringify([apiBaseUrl, recipientId, unreadOnly, pageNumber, pageSize, retry])
  const [state, setState] = useState<PageState>({ key: '', status: 'loading', data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    void getNotifications(apiBaseUrl, recipientId, { unreadOnly, pageNumber, pageSize, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, status: 'success', data, error: null })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ key, status: 'error', data: null, error: error instanceof Error ? error.message : 'Không thể tải thông báo.' })
        }
      })
    return () => controller.abort()
  }, [apiBaseUrl, recipientId, unreadOnly, pageNumber, pageSize, retry, key])

  return state.key === key ? state : { status: 'loading', data: null, error: null }
}

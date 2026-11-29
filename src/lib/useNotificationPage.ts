import { useEffect, useState } from 'react'
import { getNotifications } from './api'
import type { NotificationPage } from './types'

interface PageState {
  queryKey: string
  requestKey: string
  status: 'loading' | 'refreshing' | 'success' | 'error'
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
  revision: number,
): Omit<PageState, 'queryKey' | 'requestKey'> {
  const queryKey = JSON.stringify([apiBaseUrl, recipientId, unreadOnly, pageNumber, pageSize])
  const requestKey = JSON.stringify([queryKey, retry, revision])
  const [state, setState] = useState<PageState>({ queryKey: '', requestKey: '', status: 'loading', data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    let settleTimer: ReturnType<typeof setTimeout> | undefined
    const startedAt = performance.now()

    function settle(next: PageState) {
      // Keep each loading transition visible long enough to avoid a flash.
      const delay = Math.max(0, 220 - (performance.now() - startedAt))
      settleTimer = setTimeout(() => {
        if (!controller.signal.aborted) setState(next)
      }, delay)
    }

    void getNotifications(apiBaseUrl, recipientId, { unreadOnly, pageNumber, pageSize, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) settle({ queryKey, requestKey, status: 'success', data, error: null })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          settle({ queryKey, requestKey, status: 'error', data: null, error: error instanceof Error ? error.message : 'Không thể tải thông báo.' })
        }
      })
    return () => { controller.abort(); clearTimeout(settleTimer) }
  }, [apiBaseUrl, recipientId, unreadOnly, pageNumber, pageSize, retry, revision, queryKey, requestKey])

  if (state.requestKey === requestKey) return state
  if (state.queryKey === queryKey && state.data !== null) return { status: 'refreshing', data: state.data, error: null }
  return { status: 'loading', data: state.data, error: null }
}

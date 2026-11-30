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
  reportError: (error: unknown, operation: string, group?: string) => void,
): Omit<PageState, 'queryKey' | 'requestKey'> {
  const queryKey = JSON.stringify([apiBaseUrl, recipientId, unreadOnly, pageNumber, pageSize])
  const requestKey = JSON.stringify([queryKey, retry, revision])
  const [state, setState] = useState<PageState>({ queryKey: '', requestKey: '', status: 'loading', data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    let settleTimer: ReturnType<typeof setTimeout> | undefined
    const startedAt = performance.now()

    function settle(next: (previous: PageState) => PageState) {
      // Keep each loading transition visible long enough to avoid a flash.
      const delay = Math.max(0, 220 - (performance.now() - startedAt))
      settleTimer = setTimeout(() => {
        if (!controller.signal.aborted) setState(next)
      }, delay)
    }

    void getNotifications(apiBaseUrl, recipientId, { unreadOnly, pageNumber, pageSize, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          const seen = new Set<string>()
          const content = data.content.filter((item) => {
            if (seen.has(item.id)) return false
            seen.add(item.id)
            return true
          })
          settle(() => ({ queryKey, requestKey, status: 'success', data: { ...data, content }, error: null }))
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          reportError(error, pageSize === 20 ? 'Tải lịch sử thông báo' : 'Tải thông báo', revision > 0 ? 'refresh' : undefined)
          settle((previous) => ({
            queryKey, requestKey, status: 'error',
            data: previous.queryKey === queryKey ? previous.data : null,
            error: 'Vui lòng thử lại.',
          }))
        }
      })
    return () => { controller.abort(); clearTimeout(settleTimer) }
  }, [apiBaseUrl, recipientId, unreadOnly, pageNumber, pageSize, retry, revision, queryKey, requestKey, reportError])

  if (state.requestKey === requestKey) return state
  if (state.queryKey === queryKey && state.data !== null) return { status: 'refreshing', data: state.data, error: null }
  return { status: 'loading', data: null, error: null }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { getUnreadCount, markAllNotificationsRead, markNotificationRead, streamUrl } from './api'
import { NotificationContext } from './context'
import type { NotificationContextValue } from './context'
import type { NotificationProviderProps } from './types'

interface BadgeState {
  key: string
  count: number
  status: NotificationContextValue['countStatus']
  error: string | null
}

interface StreamState {
  key: string
  status: NotificationContextValue['streamStatus']
}

interface RevisionState {
  key: string
  value: number
}

function initialStreamStatus(recipientId: string): StreamState['status'] {
  return !recipientId ? 'idle' : typeof EventSource === 'undefined' ? 'unsupported' : 'connecting'
}

export function NotificationProvider({ apiBaseUrl: baseUrl, recipientId: userId, theme = 'light', onNavigate, children }: NotificationProviderProps) {
  const apiBaseUrl = baseUrl.trim().replace(/\/+$/, '')
  const recipientId = userId.trim()
  const sessionKey = `${apiBaseUrl}\u0000${recipientId}`
  const [badge, setBadge] = useState<BadgeState>({ key: sessionKey, count: 0, status: recipientId ? 'loading' : 'idle', error: null })
  const [stream, setStream] = useState<StreamState>({ key: sessionKey, status: initialStreamStatus(recipientId) })
  const [revisionState, setRevisionState] = useState<RevisionState>({ key: sessionKey, value: 0 })
  const refreshRef = useRef<() => void>(() => {})

  useEffect(() => {
    if (!recipientId) {
      refreshRef.current = () => {}
      return
    }

    let active = true
    let openedOnce = false
    let countController: AbortController | null = null

    function refreshSession() {
      countController?.abort()
      countController = new AbortController()
      const signal = countController.signal
      setBadge((previous) => ({
        key: sessionKey,
        count: previous.key === sessionKey ? previous.count : 0,
        status: previous.key === sessionKey && previous.status === 'success' ? 'success' : 'loading',
        error: null,
      }))
      setRevisionState((previous) => ({ key: sessionKey, value: previous.key === sessionKey ? previous.value + 1 : 1 }))
      void getUnreadCount(apiBaseUrl, recipientId, signal).then((count) => {
        if (!active || signal.aborted) return
        setBadge({ key: sessionKey, count, status: 'success', error: null })
      }).catch((error: unknown) => {
        if (!active || signal.aborted) return
        setBadge((previous) => ({
          key: sessionKey,
          count: previous.key === sessionKey ? previous.count : 0,
          status: 'error',
          error: error instanceof Error ? error.message : 'Không thể tải số thông báo chưa đọc.',
        }))
      })
    }

    refreshRef.current = refreshSession
    refreshSession()

    if (typeof EventSource === 'undefined') {
      return () => {
        active = false
        countController?.abort()
        refreshRef.current = () => {}
      }
    }

    const stream = new EventSource(streamUrl(apiBaseUrl, recipientId))
    stream.onopen = () => {
      if (!active) return
      setStream({ key: sessionKey, status: 'live' })
      if (openedOnce) refreshSession() // SSE has no replay, so recheck HTTP after reconnect.
      openedOnce = true
    }
    stream.onerror = () => {
      if (active) setStream({ key: sessionKey, status: 'reconnecting' })
    }
    stream.addEventListener('notification', () => {
      if (active) refreshSession()
    })
    // `ping` is deliberately ignored: it is only a heartbeat.

    return () => {
      active = false
      countController?.abort()
      stream.close()
      refreshRef.current = () => {}
    }
  }, [apiBaseUrl, recipientId, sessionKey])

  const refresh = useCallback(() => refreshRef.current(), [])
  const markRead = useCallback(async (notificationId: string) => {
    await markNotificationRead(apiBaseUrl, recipientId, notificationId)
    refresh()
  }, [apiBaseUrl, recipientId, refresh])
  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead(apiBaseUrl, recipientId)
    refresh()
  }, [apiBaseUrl, recipientId, refresh])

  const currentBadge = badge.key === sessionKey ? badge : { count: 0, status: recipientId ? 'loading' as const : 'idle' as const, error: null }
  const currentStream = stream.key === sessionKey ? stream.status : initialStreamStatus(recipientId)
  const revision = revisionState.key === sessionKey ? revisionState.value : 0

  return (
    <NotificationContext.Provider value={{
      apiBaseUrl, recipientId, theme, onNavigate,
      unreadCount: currentBadge.count, countStatus: currentBadge.status, countError: currentBadge.error,
      streamStatus: currentStream, revision, refresh, markRead, markAllRead,
    }}>
      {children}
    </NotificationContext.Provider>
  )
}

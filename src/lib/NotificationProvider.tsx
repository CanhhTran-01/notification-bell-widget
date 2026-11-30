import { useCallback, useEffect, useRef, useState } from 'react'
import { getUnreadCount, markAllNotificationsRead, markNotificationRead, streamUrl } from './api'
import { NotificationContext } from './context'
import type { NotificationContextValue } from './context'
import { formatNotificationError, isAbortError, normalizeError } from './errors'
import { Toaster } from './Toaster'
import type { ToastItem } from './Toaster'
import type { NotificationProviderProps } from './types'

interface BadgeState {
  key: string
  count: number | null
  status: NotificationContextValue['countStatus']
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

export function NotificationProvider(props: NotificationProviderProps) {
  const key = `${props.apiBaseUrl.trim().replace(/\/+$/, '')}\u0000${props.recipientId.trim()}`
  return <NotificationProviderSession key={key} {...props} />
}

function NotificationProviderSession({ apiBaseUrl: baseUrl, recipientId: userId, theme = 'light', onNotificationClick, onError, children }: NotificationProviderProps) {
  const apiBaseUrl = baseUrl.trim().replace(/\/+$/, '')
  const recipientId = userId.trim()
  const sessionKey = `${apiBaseUrl}\u0000${recipientId}`
  const [badge, setBadge] = useState<BadgeState>({ key: sessionKey, count: null, status: recipientId ? 'loading' : 'idle' })
  const [stream, setStream] = useState<StreamState>({ key: sessionKey, status: initialStreamStatus(recipientId) })
  const [revisionState, setRevisionState] = useState<RevisionState>({ key: sessionKey, value: 0 })
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextToastId = useRef(0)
  const recentErrors = useRef(new Map<string, number>())
  const onErrorRef = useRef(onError)
  const sessionRef = useRef(sessionKey)
  const aliveRef = useRef(false)
  const refreshRef = useRef<() => void>(() => {})
  useEffect(() => {
    aliveRef.current = true
    return () => { aliveRef.current = false }
  }, [])
  useEffect(() => { onErrorRef.current = onError }, [onError])
  useEffect(() => { sessionRef.current = sessionKey }, [sessionKey])

  const dismissToast = useCallback((id: number) => setToasts((items) => items.filter((item) => item.id !== id)), [])
  const reportError = useCallback((error: unknown, operation: string, group?: string) => {
    if (!aliveRef.current || isAbortError(error)) return
    const normalized = normalizeError(error, operation)
    const now = Date.now()
    const key = JSON.stringify([group || operation, normalized.httpStatus, normalized.code, normalized.message])
    for (const [previousKey, timestamp] of recentErrors.current) {
      if (now - timestamp >= 5000) recentErrors.current.delete(previousKey)
    }
    if (recentErrors.current.has(key)) return
    recentErrors.current.set(key, now)
    if (onErrorRef.current) { onErrorRef.current(normalized); return }
    const presentation = formatNotificationError(normalized)
    setToasts((items) => [...items, { id: ++nextToastId.current, ...presentation }].slice(-3))
  }, [])

  useEffect(() => {
    if (!recipientId) {
      refreshRef.current = () => {}
      return
    }

    let active = true
    let openedOnce = false
    let hadStreamError = false
    let reportedOutage = false
    let countController: AbortController | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let source: EventSource | null = null

    function refreshSession() {
      countController?.abort()
      countController = new AbortController()
      const signal = countController.signal
      setBadge((previous) => ({
        key: sessionKey,
        count: previous.key === sessionKey ? previous.count : null,
        status: previous.key === sessionKey && previous.count !== null ? 'success' : 'loading',
      }))
      setRevisionState((previous) => ({ key: sessionKey, value: previous.key === sessionKey ? previous.value + 1 : 1 }))
      void getUnreadCount(apiBaseUrl, recipientId, signal).then((count) => {
        if (!active || signal.aborted) return
        setBadge({ key: sessionKey, count, status: 'success' })
      }).catch((error: unknown) => {
        if (!active || signal.aborted) return
        setBadge((previous) => ({
          key: sessionKey,
          count: previous.key === sessionKey ? previous.count : null,
          status: 'error',
        }))
        reportError(error, 'Đồng bộ thông báo', 'refresh')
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

    function connectStream() {
      if (!active) return
      const current = new EventSource(streamUrl(apiBaseUrl, recipientId))
      source = current
      current.onopen = () => {
        if (!active || source !== current) return
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null }
        reportedOutage = false
        setStream({ key: sessionKey, status: 'live' })
        if (openedOnce || hadStreamError) refreshSession() // The server does not replay missed events.
        openedOnce = true
        hadStreamError = false
      }
      current.onerror = () => {
        if (!active || source !== current) return
        hadStreamError = true
        setStream({ key: sessionKey, status: 'reconnecting' })
        if (!reconnectTimer && !reportedOutage) reconnectTimer = setTimeout(() => {
          reconnectTimer = null
          if (active && source?.readyState !== EventSource.OPEN) {
            reportedOutage = true
            reportError(new Error('Kết nối thông báo trực tiếp bị gián đoạn.'), 'Kết nối thông báo trực tiếp', 'stream')
          }
        }, 15_000)
        if (current.readyState === EventSource.CLOSED && !retryTimer) {
          current.close()
          retryTimer = setTimeout(() => { retryTimer = null; connectStream() }, 3000)
        }
      }
      current.addEventListener('notification', () => { if (active && source === current) refreshSession() })
      // The ping heartbeat is deliberately ignored.
    }

    connectStream()

    return () => {
      active = false
      countController?.abort()
      if (reconnectTimer) clearTimeout(reconnectTimer)
      if (retryTimer) clearTimeout(retryTimer)
      source?.close()
      refreshRef.current = () => {}
    }
  }, [apiBaseUrl, recipientId, sessionKey, reportError])

  const refresh = useCallback(() => refreshRef.current(), [])
  const markRead = useCallback(async (notificationId: string) => {
    await markNotificationRead(apiBaseUrl, recipientId, notificationId)
    if (!aliveRef.current) throw new DOMException('Notification session ended', 'AbortError')
    if (sessionRef.current === sessionKey) refresh()
  }, [apiBaseUrl, recipientId, refresh, sessionKey])
  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead(apiBaseUrl, recipientId)
    if (!aliveRef.current) throw new DOMException('Notification session ended', 'AbortError')
    if (sessionRef.current === sessionKey) refresh()
  }, [apiBaseUrl, recipientId, refresh, sessionKey])

  const currentBadge = badge.key === sessionKey ? badge : { count: null, status: recipientId ? 'loading' as const : 'idle' as const }
  const currentStream = stream.key === sessionKey ? stream.status : initialStreamStatus(recipientId)
  const revision = revisionState.key === sessionKey ? revisionState.value : 0

  return <NotificationContext.Provider value={{
    apiBaseUrl, recipientId, theme, onNotificationClick,
    unreadCount: currentBadge.count, countStatus: currentBadge.status,
    streamStatus: currentStream, revision, refresh, markRead, markAllRead, reportError,
  }}>
    {children}
    {!onError && <Toaster toasts={toasts} theme={theme} onClose={dismissToast} />}
  </NotificationContext.Provider>
}

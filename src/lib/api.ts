import type { NotificationAction, NotificationItem, NotificationPage, NotificationPayload } from './types'

type RecordValue = Record<string, unknown>

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function normalizeNotification(value: unknown): NotificationItem | null {
  if (!isRecord(value)) return null
  const id = asString(value.id)
  if (!id) return null

  const payload = isRecord(value.payload) ? value.payload as NotificationPayload : null
  return {
    id,
    eventType: asString(value.eventType),
    isRead: typeof value.isRead === 'boolean' ? value.isRead : value.read === true,
    payload,
    createdAt: asString(value.createdAt),
    sentAt: asString(value.sentAt),
    readAt: asString(value.readAt),
  }
}

export function getAction(payload: NotificationPayload | null): NotificationAction | null {
  const action = payload?.action
  if (!isRecord(action) || !asString(action.type)) return null
  return action as NotificationAction
}

export function notificationBaseUrl(apiBaseUrl: string): string {
  return `${apiBaseUrl.trim().replace(/\/+$/, '')}/users/notifications`
}

function recipientPath(recipientId: string): string {
  return encodeURIComponent(recipientId)
}

async function responseData(response: Response): Promise<unknown> {
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    if (response.ok) throw new Error('Phản hồi từ máy chủ không hợp lệ.')
  }

  if (!response.ok) {
    const message = isRecord(body) ? asString(body.message) : null
    throw new Error(message || `Không thể tải dữ liệu (HTTP ${response.status}).`)
  }
  if (!isRecord(body)) throw new Error('Phản hồi từ máy chủ không hợp lệ.')
  if (body.success === false) throw new Error(asString(body.message) || 'Yêu cầu không thành công.')
  if (!('data' in body)) throw new Error('Phản hồi từ máy chủ thiếu dữ liệu.')
  return body.data
}

async function putNoContent(url: string): Promise<void> {
  const response = await fetch(url, { method: 'PUT' })
  if (response.ok) return // 204 has no JSON body.
  let message: string | null = null
  try {
    const body: unknown = await response.json()
    message = isRecord(body) ? asString(body.message) : null
  } catch {
    // Keep the HTTP status fallback.
  }
  throw new Error(message || `Không thể cập nhật thông báo (HTTP ${response.status}).`)
}

export async function getUnreadCount(apiBaseUrl: string, recipientId: string, signal?: AbortSignal): Promise<number> {
  const response = await fetch(`${notificationBaseUrl(apiBaseUrl)}/${recipientPath(recipientId)}/unread-count`, { signal })
  const data = await responseData(response)
  const count = asNumber(data)
  if (count === null || count < 0) throw new Error('Số thông báo chưa đọc không hợp lệ.')
  return count
}

export async function getNotifications(
  apiBaseUrl: string,
  recipientId: string,
  options: { pageNumber: number; pageSize: number; unreadOnly: boolean; signal?: AbortSignal },
): Promise<NotificationPage> {
  const query = new URLSearchParams({ pageNumber: String(options.pageNumber), pageSize: String(options.pageSize) })
  if (options.unreadOnly) query.set('isRead', 'false')
  const response = await fetch(`${notificationBaseUrl(apiBaseUrl)}/${recipientPath(recipientId)}?${query}`, { signal: options.signal })
  const data = await responseData(response)
  if (!isRecord(data) || !Array.isArray(data.content) || !isRecord(data.page)) {
    throw new Error('Danh sách thông báo không hợp lệ.')
  }
  const page = data.page
  const number = asNumber(page.number)
  const size = asNumber(page.size)
  const totalElements = asNumber(page.totalElements)
  const totalPages = asNumber(page.totalPages)
  if (number === null || size === null || totalElements === null || totalPages === null) {
    throw new Error('Thông tin phân trang không hợp lệ.')
  }
  return {
    content: data.content.map(normalizeNotification).filter((item): item is NotificationItem => item !== null),
    page: { number, size, totalElements, totalPages },
  }
}

export function markNotificationRead(apiBaseUrl: string, recipientId: string, notificationId: string): Promise<void> {
  return putNoContent(`${notificationBaseUrl(apiBaseUrl)}/${encodeURIComponent(notificationId)}/${recipientPath(recipientId)}/read`)
}

export function markAllNotificationsRead(apiBaseUrl: string, recipientId: string): Promise<void> {
  return putNoContent(`${notificationBaseUrl(apiBaseUrl)}/${recipientPath(recipientId)}/read-all`)
}

export function streamUrl(apiBaseUrl: string, recipientId: string): string {
  return `${notificationBaseUrl(apiBaseUrl)}/stream/subscribe/${recipientPath(recipientId)}`
}

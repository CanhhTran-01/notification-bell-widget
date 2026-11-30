import type { NotificationItem, NotificationTarget } from './types'

export function getNotificationTarget(notification: NotificationItem): NotificationTarget | null {
  const action = notification.payload?.action
  if (typeof action !== 'object' || action === null || Array.isArray(action)) return null
  const { type, entityId } = action as Record<string, unknown>
  if (typeof type !== 'string' || !type.trim() || typeof entityId !== 'string' || !entityId.trim()) return null
  return { type: type.trim(), entityId: entityId.trim() }
}

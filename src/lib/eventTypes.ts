import type { NotificationEventType } from './types'

export const NOTIFICATION_EVENT_LABELS: Record<NotificationEventType, string> = {
  GLOBAL: 'Thông báo chung',
  WELCOME: 'Chào mừng',
  EMAIL_VERIFICATION: 'Xác minh email',
  PASSWORD_RESET: 'Đặt lại mật khẩu',
  PASSWORD_CHANGED: 'Mật khẩu đã thay đổi',
  ACCOUNT_LOCKED: 'Tài khoản bị khóa',
  ACCOUNT_UNLOCKED: 'Tài khoản đã mở khóa',
  NEW_DEVICE_LOGIN: 'Đăng nhập từ thiết bị mới',
  OTP: 'Mã xác thực',
  ACCOUNT_DELETED: 'Tài khoản đã xóa',
  SYSTEM_ANNOUNCEMENT: 'Thông báo hệ thống',
  MAINTENANCE_NOTICE: 'Thông báo bảo trì',
  ADMISSION_UPDATE: 'Cập nhật tuyển sinh',
  COURSE_REGISTRATION_OPEN: 'Mở đăng ký khóa học',
  EXAM_SCORE_UPDATED: 'Cập nhật điểm thi',
  ACADEMIC_WARNING: 'Cảnh báo học tập',
}

export function eventLabel(eventType?: string | null): string {
  if (!eventType) return 'Thông báo mới'
  return Object.hasOwn(NOTIFICATION_EVENT_LABELS, eventType)
    ? NOTIFICATION_EVENT_LABELS[eventType as NotificationEventType]
    : eventType.replaceAll('_', ' ')
}

import type { NotificationError } from './types'

export class NotificationRequestError extends Error {
  readonly httpStatus: number | null
  readonly code: number | null

  constructor(
    message: string,
    httpStatus: number | null,
    code: number | null,
  ) {
    super(message)
    this.name = 'NotificationRequestError'
    this.httpStatus = httpStatus
    this.code = code
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

export function normalizeError(error: unknown, operation: string): NotificationError {
  if (error instanceof NotificationRequestError) {
    return { httpStatus: error.httpStatus, code: error.code, message: error.message, operation }
  }
  if (error instanceof Error && error.name === 'TimeoutError') {
    return { httpStatus: null, code: null, message: 'Chưa xác nhận được phản hồi từ Notification Service do hết thời gian chờ.', operation }
  }
  if (error instanceof TypeError) {
    return { httpStatus: null, code: null, message: 'Chưa kết nối được với Notification Service.', operation }
  }
  return {
    httpStatus: null,
    code: null,
    message: error instanceof Error && error.message.trim() ? error.message : 'Chưa xác nhận được kết quả từ Notification Service.',
    operation,
  }
}

function safeMessage(message: string): string | null {
  const clean = message.trim()
  if (!clean || /[<>\r\n]|\b(?:stack\s*trace|exception|select\s+.+\s+from|java\.[\w.]+)\b/i.test(clean)) return null
  return clean
}

export function formatNotificationError(error: NotificationError): { title: string; description: string } {
  if (error.operation === 'Kết nối thông báo trực tiếp') {
    return { title: 'Kết nối thông báo trực tiếp bị gián đoạn', description: 'Đang kết nối lại. Danh sách đã tải vẫn được giữ.' }
  }
  const title = `Không thể ${error.operation.charAt(0).toLowerCase()}${error.operation.slice(1)}`
  if (error.operation === 'Đánh dấu đã đọc' && error.httpStatus === 404 && error.code === 2002) {
    return { title, description: 'Thông báo không còn khả dụng trong hộp thông báo của bạn. Vui lòng tải lại danh sách.' }
  }
  if (error.httpStatus === 500 && error.code === 1000) {
    return { title, description: 'Hệ thống đang gặp lỗi (1000), vui lòng thử lại.' }
  }
  const backendMessage = safeMessage(error.message)
  if (error.httpStatus === 400 && error.code === 1001 && backendMessage) {
    return { title, description: `${backendMessage} (1001). Vui lòng kiểm tra giá trị và thử lại.` }
  }
  if (error.httpStatus === null) {
    const advice = error.operation.startsWith('Đánh dấu')
      ? ' Tải lại dữ liệu để kiểm tra kết quả trước khi gửi lại.'
      : ' Vui lòng kiểm tra kết nối rồi thử lại.'
    return { title, description: `${backendMessage || 'Chưa xác nhận được phản hồi từ Notification Service.'}${advice}` }
  }
  const status = `HTTP ${error.httpStatus}${error.code !== null ? ` / ${error.code}` : ''}`
  const detail = backendMessage || `Máy chủ trả ${status}.`
  const code = error.code !== null && !detail.includes(String(error.code)) ? ` (${error.code})` : ''
  return { title, description: `${detail}${code} ${error.operation.startsWith('Đánh dấu') ? 'Tải lại dữ liệu để kiểm tra kết quả trước khi thử lại.' : 'Vui lòng thử lại.'}` }
}

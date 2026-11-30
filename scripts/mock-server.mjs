import { createServer } from 'node:http'

const port = Number(process.env.MOCK_API_PORT || 8081)
const prefix = '/api/v1/users/notifications/'
const subscribers = new Map()
const localDateTime = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 19)
const eventTypes = [
  'GLOBAL', 'WELCOME', 'EMAIL_VERIFICATION', 'PASSWORD_RESET', 'PASSWORD_CHANGED',
  'ACCOUNT_LOCKED', 'ACCOUNT_UNLOCKED', 'NEW_DEVICE_LOGIN', 'OTP', 'ACCOUNT_DELETED',
  'SYSTEM_ANNOUNCEMENT', 'MAINTENANCE_NOTICE', 'ADMISSION_UPDATE',
  'COURSE_REGISTRATION_OPEN', 'EXAM_SCORE_UPDATED', 'ACADEMIC_WARNING',
]
const notifications = Array.from({ length: 23 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  eventType: index === 0 ? 'COURSE_REGISTRATION_OPEN' : eventTypes[index % eventTypes.length],
  isRead: index >= 3,
  payload: index === 4 ? {} : index === 5 ? null : {
    title: index === 0 ? 'Khóa học của bạn' : index === 1 ? 'Chào mừng bạn!' : `Thông báo số ${index + 1}`,
    message: index === 0 ? 'Bạn đã được ghi danh vào khóa học Java.' : 'Nội dung thông báo dành cho bạn trong ứng dụng.',
    ...(index === 0 ? { action: { type: 'OPEN_COURSE', params: { courseId: 'course-123' } } } : {}),
  },
  createdAt: localDateTime(new Date(Date.now() - index * 3_600_000)),
  sentAt: null,
  readAt: null,
}))

function json(response, data, status = 200, code = status, message = status < 400 ? 'Success' : `HTTP ${status}`) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify({ success: status < 400, code, message, data }))
}

function getBox(recipientId) {
  return recipientId === 'demo-user' ? notifications : []
}

const server = createServer((request, response) => {
  const url = new URL(request.url, `http://localhost:${port}`)
  if (request.method === 'POST' && url.pathname === '/mock/emit') {
    const item = {
      id: crypto.randomUUID(), eventType: 'WELCOME', isRead: false,
      payload: { title: 'Thông báo mới', message: 'Sự kiện mô phỏng vừa được gửi qua SSE.' },
      createdAt: localDateTime(new Date()), sentAt: null, readAt: null,
    }
    notifications.unshift(item)
    for (const stream of subscribers.get('demo-user') || []) stream.write(`event: notification\ndata: ${JSON.stringify(item)}\n\n`)
    json(response, item)
    return
  }

  if (!url.pathname.startsWith(prefix)) { json(response, null, 404); return }
  const path = url.pathname.slice(prefix.length).split('/').map(decodeURIComponent)

  if (request.method === 'GET' && path[0] === 'stream' && path[1] === 'subscribe' && path[2]) {
    const recipientId = path[2]
    response.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    response.write(': connected\n\n')
    const streams = subscribers.get(recipientId) || new Set()
    streams.add(response)
    subscribers.set(recipientId, streams)
    const ping = setInterval(() => response.write('event: ping\ndata: keep-alive\n\n'), 15_000)
    request.on('close', () => { clearInterval(ping); streams.delete(response) })
    return
  }

  if (request.method === 'GET' && path.length === 2 && path[1] === 'unread-count') {
    json(response, getBox(path[0]).filter((item) => !item.isRead).length)
    return
  }

  if (request.method === 'GET' && path.length === 1) {
    const pageNumber = Number(url.searchParams.get('pageNumber') || 0)
    const pageSize = Number(url.searchParams.get('pageSize') || 5)
    if (!Number.isInteger(pageNumber) || pageNumber < 0 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      const message = !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100
        ? 'pageSize: must be greater than or equal to 1 and less than or equal to 100'
        : 'pageNumber: must be greater than or equal to 0'
      json(response, null, 400, 1001, message)
      return
    }
    const box = getBox(path[0])
    const filtered = (url.searchParams.get('isRead') === 'false' ? box.filter((item) => !item.isRead) : box)
      .toSorted((a, b) => Number(a.isRead) - Number(b.isRead) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    json(response, {
      content: filtered.slice(pageNumber * pageSize, (pageNumber + 1) * pageSize),
      page: { number: pageNumber, size: pageSize, totalElements: filtered.length, totalPages: Math.ceil(filtered.length / pageSize) },
    })
    return
  }

  if (request.method === 'PUT' && path.length === 2 && path[1] === 'read-all') {
    for (const item of getBox(path[0])) if (!item.isRead) { item.isRead = true; item.readAt = localDateTime(new Date()) }
    response.writeHead(204).end()
    return
  }

  if (request.method === 'PUT' && path.length === 3 && path[2] === 'read') {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path[0])) {
      json(response, null, 400, 1001, 'notificationId: phải là UUID hợp lệ')
      return
    }
    const item = getBox(path[1]).find((entry) => entry.id === path[0])
    if (!item) { json(response, null, 404, 2002, 'Không tìm thấy notification'); return }
    if (!item.isRead) { item.isRead = true; item.readAt = localDateTime(new Date()) }
    response.writeHead(204).end()
    return
  }

  json(response, null, 404)
})

server.listen(port, '127.0.0.1', () => console.log(`Mock Notification Service: http://127.0.0.1:${port}`))

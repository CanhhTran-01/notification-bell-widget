# Notification Bell Widget

Thư viện React cho chuông thông báo của Notification Service, kèm demo Vite. Widget gọi riêng các API user `/api/v1/users/notifications/**`; trang quản trị và publisher thuộc project khác.

## Chạy demo

Yêu cầu Node.js 20.19+ hoặc 22.12+ và Notification Service chạy tại `http://localhost:8081`.

```bash
npm ci
npm run dev
```

Mở `http://localhost:5173`. Demo là trang thử tối giản với chuông ở góc phải, phần cấu hình kết nối và kết quả `onNavigate`. Demo mặc định dùng `recipientId=demo-user` và `apiBaseUrl=/api/v1`. Vite proxy `/api` sang Notification Service tại cổng 8081, gồm cả kết nối SSE. Có thể đổi ID và API base URL ngay trên trang. Nút Sáng/Tối đổi cả trang demo lẫn widget; mỗi lần mở trang đều bắt đầu ở chế độ Sáng. Nút này không nằm trong package nhúng. Ứng dụng chủ tự truyền `theme` cho widget theo giao diện của mình. Nếu backend chưa chạy, widget hiển thị lỗi và nút thử lại; dữ liệu thông báo phải được tạo từ producer/test backend.

Để thử mọi thao tác khi chưa có backend, mở hai terminal:

```bash
npm run mock:api
npm run dev:mock
```

Mock chạy tại `127.0.0.1:8081` với 23 thông báo mẫu phủ đủ 16 `EventType` cho `demo-user`, còn Vite vẫn phục vụ demo trên cổng 5173 (hoặc cổng kế tiếp nếu bận). Vì mock và Notification Service thật cùng dùng cổng 8081, hãy dừng service thật trước khi chạy mock. Có thể phát thêm một thông báo SSE bằng `curl -X POST http://127.0.0.1:8081/mock/emit`. Mock trả envelope lỗi `400/1001` cho query hoặc UUID sai và `404/2002` cho thao tác read không tìm thấy mục. Mock chỉ phục vụ phát triển demo; widget không gọi endpoint `/mock/emit`.

```bash
npm run build
npm run lint
```

`build:lib` tạo `dist/index.js`, `dist/index.cjs`, `dist/styles.css` và khai báo kiểu trong `dist/types/`. `build:demo` tạo `dist-demo/`. `npm run preview` xem bản demo đã build.

## Cài vào ứng dụng React khác

Package có tên `notification-bell-widget`, version hiện tại `0.1.0`. React/React DOM 18.2+ hoặc 19 là peer dependencies; ứng dụng chủ phải cài chúng. Repo GitHub là `CanhhTran-01/notification-bell-widget`. Sau khi commit bản phát hành và tạo tag `v0.1.0`, cài cố định tag:

```bash
npm install "github:CanhhTran-01/notification-bell-widget#v0.1.0"
```

Có thể thay tag bằng **commit hash đầy đủ của bản phát hành** để ghim chính xác một revision. Tag trên là quy trình phát hành dự kiến; chưa có thao tác tạo tag hoặc push trong lần triển khai này. Khi cài từ Git, script `prepare` build thư viện từ source, vì vậy môi trường cài đặt cần Node.js và quyền truy cập repo; `npm` cài dev dependencies phục vụ build trong bước chuẩn bị này. Không cần copy source/demo sang host.

```tsx
import { NotificationProvider, NotificationBell } from 'notification-bell-widget'
import 'notification-bell-widget/styles.css'

function Header({ currentUser, navigate }: {
  currentUser: { id: string }
  navigate: (path: string) => void
}) {
  function handleNotificationNavigation(action: { type: string; params?: Record<string, unknown> }) {
    if (action.type !== 'OPEN_COURSE') return
    const courseId = action.params?.courseId
    if (typeof courseId !== 'string' || !courseId) return
    navigate(`/courses/${encodeURIComponent(courseId)}`)
  }

  return <NotificationProvider
    apiBaseUrl="/api/v1"
    recipientId={currentUser.id}
    theme="light"
    onNavigate={handleNotificationNavigation}
  >
    <NotificationBell />
  </NotificationProvider>
}
```

`onNavigate(action)` là callback chạy trong FE của host. Widget đánh dấu mục đã đọc rồi chuyển `payload.action` có `type` hợp lệ cho callback. Host quyết định route hoặc modal và kiểm tra `params`; callback không được gửi cho backend. Nếu không có action/callback hoặc host chưa hỗ trợ `type`, thông báo vẫn hiển thị và được đánh dấu đã đọc, không tự điều hướng. `eventType` là loại sự kiện của BE, độc lập với `action.type`. Thư viện xuất `NotificationEventType` và `NOTIFICATION_EVENT_LABELS` cho đủ 16 giá trị hiện hành. `theme` nhận `light` hoặc `dark` (mặc định `light`). CSS dùng prefix `nbw-` và chỉ áp dụng bên trong widget. Trang demo dùng Be Vietnam Pro từ Google Fonts; package widget không tải hoặc ép font này lên ứng dụng chủ. Widget kế thừa font từ nơi nhúng, kể cả popup lịch sử mở qua portal.

### Xử lý lỗi trong ứng dụng chủ

Provider chuẩn hóa lỗi thành `{ httpStatus, code, message, operation }`; hai giá trị đầu là `null` nếu chưa có phản hồi/mã từ BE. `message` giữ thông điệp BE khi có envelope hợp lệ. Thư viện gộp lỗi giống nhau trong 5 giây, kể cả khi badge và lịch sử cùng lỗi trong một lượt đồng bộ. Nếu host đã có toast chung, truyền `onError` và hiển thị lỗi đó **một lần ở góc trên bên phải**; khi có callback này widget không dựng toast nội bộ:

```tsx
import { formatNotificationError } from 'notification-bell-widget'
import type { NotificationError } from 'notification-bell-widget'

function handleWidgetError(error: NotificationError) {
  const { title, description } = formatNotificationError(error)
  hostToast.error({ title, description }) // hostToast thuộc hệ thống toast của ứng dụng chủ
}

<NotificationProvider
  apiBaseUrl="/api/v1"
  recipientId={currentUser.id}
  onError={handleWidgetError}
>
  <NotificationBell />
</NotificationProvider>
```

Host nên dùng `httpStatus/code` để diễn giải lỗi theo [docs/contract.md](docs/contract.md): read `404/2002` có nghĩa mục không còn khả dụng trong hộp hiện tại; `400/1001` giữ chi tiết validation; lỗi mạng khi ghi cần tải lại dữ liệu kiểm tra trước khi thử lại. Nếu không truyền `onError`, provider dùng một Toaster portal ở root, tối đa 3 thẻ, có nút đóng và tạm dừng tự đóng khi hover/focus. Abort chủ động không phát lỗi. Lỗi tải dữ liệu giữ badge/danh sách đã có và cho phép thử lại.

### API và proxy

`apiBaseUrl` là prefix chung, ví dụ `/api/v1`; widget tự nối `/users/notifications`. Host nên proxy `/api` tới Notification Service để REST và SSE cùng origin, vì REST backend hiện chưa bật CORS chung. Ví dụ Vite:

```ts
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:8081',
      changeOrigin: true,
      timeout: 0,
      proxyTimeout: 0,
    },
  },
}
```

Widget lấy badge bằng unread-count; khung chuông lấy trang 0, 8 mục; popup lịch sử lấy 20 mục/trang và dùng số trang bắt đầu từ 0. Hai khung giữ kích thước ổn định, nội dung cuộn bên trong; mở/đóng có chuyển động nhẹ, đổi tab hoặc trang hiển thị skeleton trong cùng khung, còn đồng bộ nền giữ danh sách cũ đến khi có dữ liệu mới. Chuyển động tắt khi hệ thống chọn giảm chuyển động. Bộ lọc Chưa đọc gửi `isRead=false`. Đọc một mục và đọc tất cả đều dùng `PUT` trả `204`, sau đó tải lại badge và danh sách từ đầu. SSE chỉ lắng nghe `notification`, bỏ qua `ping`; khi mất kết nối khoảng 15 giây, provider báo một lần cho đợt gián đoạn và đồng bộ qua HTTP khi reconnect. Đổi `recipientId` hoặc unmount sẽ đóng stream cũ.

Backend hiện không có auth cho các API demo và chỉ giữ **một SSE connection cho mỗi recipient trong một tiến trình**. Nhiều tab/ứng dụng cùng ID có thể thay stream của nhau. Reverse proxy production cần hỗ trợ stream lâu dài và tắt buffering. Dữ liệu thời gian `LocalDateTime` không có timezone; browser hiển thị theo giờ local. Quyền xem nội dung mà action dẫn tới thuộc host.

## Phát hành phiên bản mới

1. Tăng `version` trong `package.json` và cập nhật lockfile; chạy `npm ci`, `npm run build`, `npm run lint` và thử demo với backend.
2. Commit source/lockfile/README, tạo và đẩy tag cùng version, ví dụ `v0.1.0`. Chỉ thực hiện thao tác Git/publish khi đã được yêu cầu.
3. Trong mỗi host, đổi Git ref sang tag/commit mới, chạy `npm install` để cập nhật lockfile, sau đó build và triển khai lại host. Push repo widget không tự cập nhật dependency đã cài.

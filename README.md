# Notification Bell Widget

Thư viện React cho chuông thông báo dùng chung, kết nối tới Notification Service qua REST và SSE. Repo có thêm demo Vite và mock API để thử độc lập. Widget chỉ gọi API dành cho người dùng `/api/v1/users/notifications/**`; hệ thống phát sinh thông báo và phần quản trị nằm ngoài thư viện này.

## Ranh giới trách nhiệm

| Thành phần | Chịu trách nhiệm |
| --- | --- |
| Backend nghiệp vụ | Khi có sự kiện, gửi thông báo cùng thông tin đối tượng đích. |
| Notification Service | Lưu thông báo theo người nhận, trả danh sách/số chưa đọc, đánh dấu đã đọc và phát SSE. Không cần biết route của từng FE. |
| Widget | Hiển thị chuông, lấy dữ liệu, đánh dấu đã đọc rồi gọi callback khi người dùng chọn một mục. Không tự điều hướng. |
| Ứng dụng React nhúng widget (host) | Nhận callback, ánh xạ `type + entityId` thành route và gọi router của chính mình. Trang đích tự tải dữ liệu và kiểm tra quyền. |

Luồng khi chọn một thông báo:

```text
Người dùng chọn mục trong chuông hoặc lịch sử
  → widget gọi PUT đánh dấu đã đọc (bỏ qua PUT nếu mục đã đọc)
  → PUT thành công: widget gọi onNotificationClick(notification)
  → host lấy type + entityId, tra mapping của mình
  → host gọi router → trang đích lấy dữ liệu từ backend nghiệp vụ
```

Callback là hàm FE mà host truyền vào, không phải request gửi tới backend. Nếu PUT thất bại, widget báo lỗi và **không gọi callback**. Nếu mục đã đọc, widget gọi callback ngay. Không truyền callback thì nhấn mục chỉ đánh dấu đã đọc. Widget gọi callback kể cả khi thông báo không có đích; host có thể bỏ qua. Widget không tự suy diễn URL hay mở liên kết từ dữ liệu backend.

### Dữ liệu đích trong thông báo

Producer nên gửi cặp định danh trong `payload.action` của thông báo, bên cạnh nội dung hiển thị:

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "eventType": "COURSE_REGISTRATION_OPEN",
  "isRead": false,
  "payload": {
    "title": "Bạn đã được ghi danh",
    "message": "Mở khóa học để xem chi tiết.",
    "action": { "type": "COURSE", "entityId": "course-123" }
  }
}
```

`action.type` là loại **đối tượng đích** (ví dụ `COURSE`, `ORDER`), không phải URL. `entityId` là ID của đối tượng trong hệ thống nghiệp vụ, không phải ID thông báo. `eventType` mô tả **sự kiện tạo thông báo** và độc lập với `action.type`; nhiều sự kiện có thể dẫn tới cùng một loại đối tượng. Notification Service chỉ cần lưu/trả lại payload này, không phải duy trì bảng route. Nếu backend nghiệp vụ hiện gửi `action: { type, params }`, producer cần đổi sang `action: { type, entityId }` để host dùng mapping mới; thông báo cũ vẫn được hiển thị và đọc nhưng helper bên dưới trả `null` cho đích chưa đúng cấu trúc.

## Nhúng vào ứng dụng React

Package tên `notification-bell-widget`, version hiện tại `0.1.0`. React và React DOM 18.2+ hoặc 19 là peer dependencies. Sau khi có tag phát hành `v0.1.0` trên repo `CanhhTran-01/notification-bell-widget`, host có thể cài cố định tag (hoặc dùng commit hash đầy đủ):

```bash
npm install "github:CanhhTran-01/notification-bell-widget#v0.1.0"
```

Lệnh trên là ví dụ cho **tag sẽ được tạo khi phát hành**, không có nghĩa tag đã tồn tại. Khi cài từ Git, script `prepare` build thư viện từ source; máy cài cần Node.js và quyền truy cập repo. Host chỉ cần import package và stylesheet, không phải copy source/demo. Sau khi host đã cài một tag/commit, thay đổi mới trong repo widget **không tự chảy vào host**; cần cập nhật ref dependency, lockfile và triển khai lại host.

Ví dụ host có hàm `navigate` từ router đang dùng (React Router, Next.js hoặc router khác):

```tsx
import {
  getNotificationTarget,
  NotificationBell,
  NotificationProvider,
} from 'notification-bell-widget'
import type { NotificationItem } from 'notification-bell-widget'
import 'notification-bell-widget/styles.css'

type Props = {
  currentUser: { id: string }
  navigate: (path: string) => void
}

export function Header({ currentUser, navigate }: Props) {
  function handleNotificationClick(notification: NotificationItem) {
    const target = getNotificationTarget(notification)
    if (!target) return // Thông báo không có đích hợp lệ: chỉ đánh dấu đã đọc.

    switch (target.type) {
      case 'COURSE':
        navigate(`/courses/${encodeURIComponent(target.entityId)}`)
        break
      case 'ORDER':
        navigate(`/orders/${encodeURIComponent(target.entityId)}`)
        break
      default:
        // Host chưa hỗ trợ loại này; có thể mở trang lịch sử riêng nếu muốn.
        break
    }
  }

  return (
    <NotificationProvider
      apiBaseUrl="/api/v1"
      recipientId={currentUser.id}
      theme="light"
      onNotificationClick={handleNotificationClick}
    >
      <NotificationBell />
    </NotificationProvider>
  )
}
```

Host A có thể ánh xạ `COURSE` thành `/courses/:id`, host B thành `/learning/:id`; không phải sửa hoặc build lại widget. `getNotificationTarget(notification)` chỉ trả `{ type, entityId }` khi cả hai là chuỗi không rỗng; nếu thiếu hoặc sai định dạng thì trả `null`. Callback nhận **toàn bộ** `NotificationItem` (`id`, `eventType`, `isRead`, `payload`, thời gian) để host còn xử lý các trường hợp khác. Sau PUT thành công, `isRead` trong dữ liệu callback là `true`; thời gian `readAt` chỉ được cập nhật khi danh sách tải lại từ API.

`apiBaseUrl` là prefix API của Notification Service; `recipientId` là ID người đang đăng nhập mà host cung cấp. `theme` nhận `light` hoặc `dark` (mặc định `light`). `NotificationEventType` và `NOTIFICATION_EVENT_LABELS` là các loại sự kiện/nhãn hiện có. CSS dùng prefix `nbw-` và kế thừa font của ứng dụng chủ, kể cả popup lịch sử qua portal; không ép font toàn trang. Host vẫn phải bảo vệ route và backend nghiệp vụ: biết `type + entityId` không đồng nghĩa được phép xem đối tượng.

Nếu host từng dùng `onNavigate(action)` với `action.params`, hãy chuyển sang `onNotificationClick(notification)` và lấy đích bằng `getNotificationTarget(notification)` như ví dụ trên; producer cũng cần chuyển dữ liệu đích sang `action.entityId`. Đây là thay đổi API tích hợp, không có alias tự động cho callback cũ.

## Cấu hình địa chỉ Notification Service

Thư viện **không chứa URL backend cố định**. Host truyền `apiBaseUrl` lúc render; widget nối tiếp `/users/notifications`. Ví dụ `apiBaseUrl="/api/v1"` sẽ gọi `/api/v1/users/notifications/...`. Cấu hình theo môi trường thuộc **host hoặc hạ tầng proxy**, không thuộc bản build của widget.

### Khuyến nghị: URL ổn định qua proxy/API gateway

Giữ cùng một giá trị `apiBaseUrl="/api/v1"` ở mọi môi trường. Proxy của host chuyển các request `/api/v1/users/notifications/**` (REST **và** SSE) tới Notification Service tương ứng:

| Môi trường | Đường dẫn FE gọi | Upstream ví dụ của proxy |
| --- | --- | --- |
| Local | `/api/v1/users/notifications/**` | `http://localhost:8081` |
| Staging | `/api/v1/users/notifications/**` | `https://notification-stg.company.com` |
| Production | `/api/v1/users/notifications/**` | `https://notification.company.com` |

Các địa chỉ trong bảng chỉ là ví dụ; proxy cần giữ đúng phần đường dẫn API mà backend nhận. Nếu host còn dùng `/api/v1` cho các dịch vụ khác, chỉ định tuyến nhánh thông báo tới Notification Service. Khi BE đổi domain/cổng, cập nhật upstream ở proxy/gateway; không sửa widget, không đổi `apiBaseUrl` của FE. Proxy production phải hỗ trợ SSE lâu dài và không buffer luồng sự kiện.

Demo của repo này dùng **Vite dev proxy** cho `/api`. Target mặc định `http://localhost:8081` chỉ để chạy local. Có thể đổi bằng `VITE_API_PROXY_TARGET` trong `.env.local` của demo:

```dotenv
VITE_API_PROXY_TARGET=http://127.0.0.1:9090
```

Khởi động lại Vite sau khi đổi biến. Cấu hình `server.proxy` của Vite **chỉ phục vụ lúc phát triển**, không hoạt động trong bản FE đã build. Host triển khai staging/production phải cấu hình reverse proxy/API gateway riêng; cài package widget không tự mang proxy của demo sang host.

### Phương án khác: host truyền URL backend theo môi trường

Nếu không dùng proxy cùng origin, host có thể đặt `VITE_NOTIFICATION_API_BASE_URL` trong các file môi trường **của host** (ví dụ với Vite):

```dotenv
# .env.development
VITE_NOTIFICATION_API_BASE_URL=http://localhost:8081/api/v1

# .env.staging
VITE_NOTIFICATION_API_BASE_URL=https://notification-stg.company.com/api/v1

# .env.production
VITE_NOTIFICATION_API_BASE_URL=https://notification.company.com/api/v1
```

Mỗi môi trường dùng file của mình, không ghép cả ba đoạn vào một file. Với Vite, build staging cần chọn mode tương ứng (ví dụ `vite build --mode staging`); build mặc định dùng production. Host truyền giá trị đó khi render:

```tsx
<NotificationProvider
  apiBaseUrl={import.meta.env.VITE_NOTIFICATION_API_BASE_URL}
  recipientId={currentUser.id}
>
  <NotificationBell />
</NotificationProvider>
```

Với Vite, `import.meta.env` được thay giá trị **khi build host**; đổi URL theo cách này cần build/deploy lại host, nhưng **không cần build lại widget**. Nếu muốn đổi URL mà không build lại FE, dùng proxy/gateway như trên hoặc cho host nạp cấu hình runtime trước khi render. URL trực tiếp khác origin cần CORS phù hợp cho REST; SSE qua `EventSource` không gắn custom Bearer header theo cách thông thường. Không đặt secret trong biến `VITE_` vì giá trị được đưa vào bundle phía trình duyệt.

## Chạy demo

Yêu cầu Node.js 20.19+ hoặc 22.12+ và Notification Service chạy tại target đã cấu hình. Cài và chạy:

```bash
npm ci
npm run dev
```

Mở `http://localhost:5173` (hoặc cổng Vite thông báo). Demo mặc định dùng `recipientId=demo-user`, `apiBaseUrl=/api/v1`; có thể thay cả hai ngay trên trang. Demo chỉ **hiển thị route dự kiến**, không chuyển tới trang khóa học thật vì repo này không chứa trang đó. Nút Sáng/Tối chỉ là điều khiển của demo, host tự chọn `theme` khi nhúng. Nếu backend chưa chạy, widget hiển thị lỗi và cho phép thử lại.

Để thử khi chưa có Notification Service, mở hai terminal:

```bash
npm run mock:api
npm run dev:mock
```

Mock chạy tại `127.0.0.1:8081`, tạo 23 mục cho `demo-user`, bao phủ 16 loại sự kiện. Mục đầu tiên có `action: { type: "COURSE", entityId: "course-123" }` để thử mapping; các mục khác minh họa thông báo không có đích. Vite chế độ mock proxy tới mock này. Dừng service thật trước khi chạy mock nếu cùng dùng cổng 8081. Có thể phát thêm thông báo SSE bằng `curl -X POST http://127.0.0.1:8081/mock/emit`. Mock chỉ phục vụ phát triển demo; widget không gọi endpoint này.

```bash
npm run build
npm run lint
```

`build:lib` tạo `dist/index.js`, `dist/index.cjs`, `dist/styles.css` và khai báo kiểu trong `dist/types/`; `build:demo` tạo `dist-demo/`. Dùng `npm run preview` để xem demo đã build.

## Xử lý lỗi trong ứng dụng chủ

Provider chuẩn hóa lỗi thành `{ httpStatus, code, message, operation }`; `httpStatus`/`code` là `null` nếu chưa có phản hồi/mã từ backend. `message` giữ thông điệp backend khi có envelope hợp lệ. Thư viện gộp lỗi giống nhau trong 5 giây. Nếu host đã có toast chung, truyền `onError`; khi đó widget không dựng toast nội bộ:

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

Mock trả lỗi `400/1001` cho tham số/UUID sai và `404/2002` khi không tìm thấy mục cần đọc; với backend thật, host nên dựa vào `httpStatus/code` nhận được từ API đang dùng. Khi đánh dấu đã đọc thất bại, callback điều hướng không chạy; người dùng có thể thử lại sau khi kiểm tra trạng thái. Nếu callback của host ném lỗi, widget báo qua `onError`/toast, nhưng thao tác đánh dấu đã đọc trước đó không bị hoàn tác. Nếu không truyền `onError`, provider dùng Toaster portal với tối đa 3 thông báo. Abort chủ động không phát lỗi. Lỗi tải dữ liệu giữ badge/danh sách đã có và cho phép thử lại.

## API và cập nhật thời gian thực

Widget lấy badge bằng `GET .../{recipientId}/unread-count`; khung chuông lấy trang 0, 8 mục; popup lịch sử lấy 20 mục/trang, số trang bắt đầu từ 0. Bộ lọc Chưa đọc gửi `isRead=false`. Đọc một mục dùng `PUT .../{notificationId}/{recipientId}/read`, đọc tất cả dùng `PUT .../{recipientId}/read-all`; API cần trả `204`. Sau thao tác đọc, widget đồng bộ lại badge và danh sách. SSE nghe sự kiện `notification`, bỏ qua `ping`; khi reconnect, widget đồng bộ qua HTTP vì không giả định server sẽ phát lại sự kiện đã lỡ. Đổi `recipientId`, đổi `apiBaseUrl` hoặc unmount sẽ đóng stream cũ.

Widget hiện dùng `recipientId` do host truyền và không tự gắn access token; việc xác thực/phân quyền endpoint Notification Service phải được thiết kế riêng khi tích hợp production (chẳng hạn session cùng origin qua gateway). `EventSource` mặc định không hỗ trợ custom header Bearer. Backend demo hiện không có auth và chỉ giữ một SSE connection cho mỗi recipient trong một tiến trình; nhiều tab/ứng dụng cùng ID có thể thay stream của nhau. Proxy production cần hỗ trợ stream lâu dài và tắt buffering. Dữ liệu thời gian không có timezone được browser hiển thị theo giờ local.

## Phát hành phiên bản mới

1. Tăng `version` trong `package.json` và cập nhật lockfile; chạy `npm ci`, `npm run build`, `npm run lint` và thử demo với backend.
2. Commit source/lockfile/README, tạo và đẩy tag cùng version, ví dụ `v0.1.0`. Chỉ thực hiện thao tác Git/publish khi đã được yêu cầu.
3. Trong mỗi host, đổi Git ref sang tag/commit mới, chạy `npm install` để cập nhật lockfile, sau đó build và triển khai lại host. Push repo widget không tự cập nhật dependency đã cài.

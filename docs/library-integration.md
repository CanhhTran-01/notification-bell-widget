# Đóng gói widget dùng chung và điều hướng từ ứng dụng chủ

Project FE widget cần tạo một thư viện React có thể cài vào nhiều ứng dụng, cùng một ứng dụng demo để phát triển giao diện. Thư viện được lưu trong repo Git riêng; project FE admin vẫn là ứng dụng độc lập. Notification Service là BE chạy riêng mà các bản nhúng cùng gọi đến theo cấu hình.

Tài liệu này mô tả mục tiêu triển khai cho agent FE. Tên package, component và props trong ví dụ là hợp đồng FE đề xuất, chưa phải thư viện đã được phát hành. Hợp đồng HTTP hiện có nằm trong [README.md](README.md) và [contract.md](contract.md).

## Sản phẩm của repo widget

| Thành phần | Mục đích |
| --- | --- |
| Package React | Xuất `NotificationProvider`, `NotificationBell` hoặc API tương đương để project khác import |
| Bản build thư viện | JavaScript, CSS và khai báo kiểu nếu dùng TypeScript; entry/exports trong package trỏ tới các file này |
| Ứng dụng demo | Chạy riêng để phát triển khung chuông, popup và thử tích hợp với BE; không phải trang quản trị |
| Hướng dẫn tích hợp | Cách cài package, import CSS, truyền cấu hình và kết nối điều hướng của ứng dụng chủ |

Agent FE cần cấu hình React và React DOM nếu sử dụng là `peerDependencies`, khai báo dải phiên bản thực sự hỗ trợ và external chúng khỏi bundle thư viện. Style nên có phạm vi riêng, ví dụ CSS Modules hoặc prefix riêng, để không làm thay đổi giao diện của project nhúng. Thư viện nhận callback điều hướng để ứng dụng chủ sử dụng router của mình.

## Phân phối qua Git

Repo widget cần có `package.json`, khai báo entry/exports và bản build dùng được trước khi các project khác cài đặt. Một phương án đơn giản cho giai đoạn dùng Git là build thư viện rồi đưa các file build được export vào repo trước khi tạo tag phát hành. Nếu chọn build khi cài từ Git, agent phải cấu hình script/dependency phù hợp và ghi rõ điều kiện cài đặt; các ví dụ import bên dưới giả định bản build đã sẵn sàng.

Ví dụ repo GitHub là `your-account/notification-widget`, tên trong `package.json` là `@your-account/notification-widget`, đã có tag `v0.1.0`:

```bash
npm install "github:your-account/notification-widget#v0.1.0"
```

Tên import lấy từ `name` trong `package.json`, có thể khác tên repo. Repo private yêu cầu môi trường cài đặt, bao gồm CI, có quyền truy cập repo. Dùng tag hoặc commit cụ thể để mỗi project kiểm soát phiên bản đang nhúng. Khi cần nâng cấp, project cài phiên bản mới, cập nhật lockfile rồi build/triển khai lại; việc đẩy code vào Git không tự thay phiên bản đã cài trong các project.

Sau này có thể phát hành lên npm hoặc registry riêng và cài bằng tên package:

```bash
npm install @your-account/notification-widget@0.1.0
```

Hai lệnh trên minh họa hai cách phân phối cùng một thư viện. Tên repo, package và version cần thay bằng giá trị thực tế khi project widget được tạo.

## Cấu hình do project nhúng cung cấp

| Prop đề xuất | Trách nhiệm |
| --- | --- |
| `apiBaseUrl` | Prefix API chung, ví dụ `/api/v1`; widget nối `/users/notifications/...` theo hợp đồng BE |
| `recipientId` | ID người dùng hiện tại do ứng dụng chủ cung cấp trong phạm vi demo |
| `onNavigate` | Hàm JavaScript của ứng dụng chủ nhận action khi người dùng chọn thông báo |
| `onError` | Hàm tùy chọn nhận lỗi API đã chuẩn hóa `{httpStatus, code, message, operation}` để chuyển vào toast tập trung của host |
| `theme` | Cấu hình giao diện của widget, ví dụ light/dark hoặc CSS variables theo thiết kế FE |

Widget quản lý badge, lịch sử, tab chưa đọc, popup, thao tác đọc và SSE. Mỗi project nhúng cấu hình URL API/proxy theo [contract.md](contract.md); thư viện không cố định địa chỉ BE hoặc user ID. Cơ chế auth của BE hiện vẫn theo phạm vi demo mô tả trong hợp đồng.

`onError` là API thư viện FE đề xuất cần triển khai, không phải endpoint BE. Nếu host đã có handler toast chung, provider gọi `onError(error)` và host hiển thị đúng một toast ở góc trên bên phải; widget không đồng thời phát toast nội bộ. Khi không truyền callback, provider dùng một Toaster chung cho demo/ứng dụng nhúng, đặt portal ở root thay vì bên trong chuông/popup. Các lỗi được gộp trước khi chuyển cho host; callback không làm mất chi tiết `code/message`. Quy tắc nội dung, chống trùng, khả năng truy cập và SSE trong `contract.md` vẫn áp dụng cho cả hai cách tích hợp.

## onNavigate là gì

Ứng dụng chủ là project React đang nhúng chuông. `onNavigate` là một hàm mà project đó truyền vào widget, giống cách truyền `onClick` cho một component React. Widget gọi hàm này khi cần mở nội dung liên quan đến thông báo. Hàm chạy trong trình duyệt, không phải endpoint BE và không được gửi trong JSON.

Ví dụ service phát một thông báo có payload:

```json
{
  "title": "Khóa học của bạn",
  "message": "Bạn đã được ghi danh vào khóa học Java",
  "action": {
    "type": "OPEN_COURSE",
    "params": { "courseId": "course-123" }
  }
}
```

Luồng xử lý:

1. Producer hoặc admin tạo dữ liệu action gồm loại hành động và ID liên quan.
2. BE lưu payload và trả cùng dữ liệu qua lịch sử/SSE.
3. Người dùng bấm thông báo trong widget; widget gọi API đánh dấu đọc theo luồng đã thống nhất.
4. Widget lấy `notification.payload.action` và gọi `onNavigate(action)` nếu có callback cùng action hợp lệ để chuyển tiếp.
5. Hàm của ứng dụng chủ kiểm tra loại hành động, tham số và quyết định route, modal hoặc màn hình cần mở.

Cùng một action có thể được hai ứng dụng chủ xử lý khác nhau:

| Ứng dụng chủ | Cách mở `OPEN_COURSE` với `courseId=course-123` |
| --- | --- |
| Project EduHub | `/courses/course-123` |
| Project học tập khác | `/learning/course-123/overview` |

Thư viện giữ nguyên; mỗi project chỉ viết phần ánh xạ action sang cách mở nội dung của mình. `action.type` là hành động giao diện do producer và host thống nhất, độc lập với `eventType` của BE.

## Ví dụ nhúng và callback

Ví dụ JSX dưới đây minh họa API thư viện cần xây. `currentUser` và `navigate` là dữ liệu/hàm điều hướng đã có trong ứng dụng chủ; `navigate` có thể được lấy từ router mà project đang dùng.

```jsx
import { NotificationProvider, NotificationBell } from '@your-account/notification-widget';
import '@your-account/notification-widget/styles.css';

function handleNotificationNavigation(action) {
  if (action?.type !== 'OPEN_COURSE') return;

  const courseId = action.params?.courseId;
  if (typeof courseId !== 'string' || !courseId) return;

  navigate(`/courses/${encodeURIComponent(courseId)}`);
}

// Trong cây component của ứng dụng chủ:
<NotificationProvider
  apiBaseUrl="/api/v1"
  recipientId={currentUser.id}
  onNavigate={handleNotificationNavigation}
>
  <NotificationBell />
</NotificationProvider>
```

Khi widget nhận action ở ví dụ trên, lời gọi có ý nghĩa như sau:

```js
onNavigate({
  type: 'OPEN_COURSE',
  params: { courseId: 'course-123' }
});
```

Notification Service chỉ lưu `action` dưới dạng JSON. Callback, đối tượng router và mã JavaScript thuộc về project FE nhúng. Không có action, không có callback hoặc loại action chưa được host hỗ trợ thì widget vẫn có thể hiển thị/đánh dấu đọc thông báo; host quyết định hành vi bổ sung và không tạo route với tham số thiếu.

Trong giai đoạn demo, producer và từng host cần thống nhất các action được hỗ trợ. API BE hiện lưu payload linh hoạt, chưa kiểm tra schema riêng của action. Quyền xem tài nguyên đích vẫn thuộc ứng dụng cung cấp tài nguyên đó.

## Khả năng realtime hiện tại

Việc đóng gói thư viện cho phép tái sử dụng mã FE. BE hiện chỉ giữ một kết nối SSE cho mỗi recipient trong một tiến trình; mở cùng recipient ở nhiều project/tab có thể thay kết nối trước. Khi cần nhiều phiên hoạt động đồng thời hoặc nhiều instance BE, cần mở rộng luồng realtime. Chi tiết SSE và cách đồng bộ lại nằm trong [README.md](README.md).

## Tài liệu tham khảo

- [npm package spec và Git ref](https://docs.npmjs.com/cli/v11/using-npm/package-spec/#git-urls)
- [npm peerDependencies](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#peerdependencies)

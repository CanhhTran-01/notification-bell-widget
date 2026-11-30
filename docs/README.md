# Project FE widget chuông thông báo

Project này xây widget React tái sử dụng, nhúng vào nhiều ứng dụng chủ. Phạm vi gồm badge, khung xổ xuống từ chuông, popup lịch sử và thao tác đọc. Trang quản trị là một project FE riêng, không nằm trong phạm vi widget.

Có thể copy riêng toàn bộ thư mục này sang project FE widget và giao [nhiệm vụ cho agent](AGENT-PROMPT.md). Mọi tài liệu cần thiết đều nằm trong thư mục. Đọc [hợp đồng tích hợp](contract.md) để biết response, phân trang, enum và cách kết nối BE. Prefix API của widget là `/api/v1/users`.

Bản bàn giao này dùng bộ `EventType` mới gồm các event Identity/EduHub trong `contract.md`; BE mặc định ở cổng `8081`. Mọi lỗi API phải qua handler chung và hiển thị toast tập trung **góc trên bên phải**, kiểu Claude trước đây, với tên thao tác + thông điệp cụ thể từ BE + hướng xử lý. Không gom mọi lỗi thành “Có lỗi xảy ra”. Quy tắc mã lỗi, mạng và SSE nằm đầy đủ trong `contract.md`.

## Thư viện dùng chung

Project widget cần tạo package React có repo Git riêng, xuất component/provider để các project khác cài làm dependency và nhúng vào giao diện. Repo có thêm ứng dụng demo phục vụ phát triển. Project admin vẫn là ứng dụng FE độc lập; Notification Service chạy riêng và được widget gọi theo cấu hình.

Đọc [đóng gói thư viện, cài qua Git và ví dụ onNavigate](library-integration.md) để biết cách phân phối, props do ứng dụng chủ cung cấp và cách ánh xạ action sang route của từng project. Các ví dụ package/component trong tài liệu là mục tiêu triển khai cho FE, chưa phải package đã phát hành.

## Luồng giao diện đã thống nhất

1. Ứng dụng chủ cung cấp `recipientId` và URL API cho widget.
2. Lấy unread count để hiển thị badge; đăng ký SSE cho người dùng hiện tại.
3. Bấm chuông mở khung nhỏ khoảng 7–8 thông báo: gọi lịch sử với `pageNumber=0&pageSize=8`.
4. Khung nhỏ có tab **Tất cả** và **Chưa đọc**. Đổi tab thì tải lại trang đầu; tab Chưa đọc gửi `isRead=false`.
5. Bấm **Xem thông báo trước đó** ở cuối khung mới mở popup lịch sử mở rộng. Popup bắt đầu từ trang `0`, ví dụ `pageSize=20`. Scroll/hiệu ứng chuyển trang do FE thực hiện, mỗi lượt gọi `pageNumber` kế tiếp. Popup là lịch sử đầy đủ, có thể bao gồm các mục đã thấy trong khung nhỏ.
6. Bấm một thông báo: đánh dấu đọc, rồi xử lý `payload.action` nếu có. Read-all và cập nhật badge dùng các API riêng dưới đây.

Các API user cùng sử dụng phạm vi: **đúng `recipientId`, kênh `IN_APP`, trạng thái `SENT`**. Draft, thông báo chờ gửi, thất bại, EMAIL và PUSH không xuất hiện trên chuông. Người dùng offline vẫn đọc được lịch sử sau khi IN_APP được xử lý thành công.

## GET lịch sử

**API làm gì:** lấy dữ liệu cho cả khung chuông và popup, phân trang và ưu tiên thông báo chưa đọc.

```http
GET /api/v1/users/notifications/demo-user?pageNumber=0&pageSize=8
GET /api/v1/users/notifications/demo-user?isRead=false&pageNumber=0&pageSize=20
```

| Tham số | Quy tắc |
| --- | --- |
| `recipientId` | ID người dùng do ứng dụng chủ cung cấp |
| `isRead` | Tùy chọn: bỏ qua = tất cả; `false` = chưa đọc; `true` = đã đọc |
| `pageNumber` | Mặc định `0` |
| `pageSize` | Mặc định `5`; khung chuông chủ động truyền `8`, popup có thể truyền `20` |

Thứ tự BE cố định: `isRead ASC, createdAt DESC, id DESC`. Mới/cũ tính trong từng nhóm; thông báo chưa đọc cũ vẫn đứng trước thông báo đã đọc mới hơn. Trang rỗng trả `200` với `content: []`.

HTTP `200`, ví dụ `data`:

```json
{
  "content": [
    {
      "id": "9ae98908-edf1-40d4-b41d-0ebcb237f160",
      "eventType": "COURSE_REGISTRATION_OPEN",
      "isRead": false,
      "payload": {
        "title": "Khóa học của bạn",
        "message": "Bạn đã được ghi danh vào khóa học Java",
        "action": {
          "type": "OPEN_COURSE",
          "params": { "courseId": "course-123" }
        }
      },
      "createdAt": "2026-11-29T09:00:00",
      "sentAt": "2026-11-29T09:00:01",
      "readAt": null
    }
  ],
  "page": { "size": 8, "number": 0, "totalElements": 1, "totalPages": 1 }
}
```

Ví dụ lược bỏ các trường admin có giá trị null. `payload` được BE lưu và trả nguyên cấu trúc; không phải mọi event đều có `title`, `message` hoặc `action`. Project nhúng cần thống nhất nội dung hiển thị với service phát thông báo.

## GET số chưa đọc

**API làm gì:** cung cấp số trên badge của icon chuông.

```http
GET /api/v1/users/notifications/demo-user/unread-count
```

HTTP `200`, ví dụ `{ "success": true, "code": 200, "message": "Success", "data": 3 }`. Dùng số BE trả về làm nguồn đồng bộ sau reconnect, đọc hoặc read-all.

## PUT đánh dấu một thông báo đã đọc

**API làm gì:** đánh dấu một IN_APP/SENT trong hộp thông báo của người dùng.

```http
PUT /api/v1/users/notifications/9ae98908-edf1-40d4-b41d-0ebcb237f160/demo-user/read
```

Không có body. HTTP `204`, body rỗng. Gọi lại vẫn thành công và giữ `readAt` đầu tiên. HTTP `404` nếu sai người nhận, sai kênh, chưa SENT hoặc không tồn tại; UUID sai định dạng trả `400`.

## PUT đánh dấu tất cả đã đọc

**API làm gì:** đánh dấu tất cả IN_APP/SENT chưa đọc của người dùng, kể cả thông báo chưa tải lên giao diện.

```http
PUT /api/v1/users/notifications/demo-user/read-all
```

Không có body. HTTP `204`, kể cả khi hộp thông báo rỗng hoặc đã đọc hết. Giữ thời điểm đọc cũ của thông báo đã đọc trước đó. Sau thành công, đồng bộ lại badge và lịch sử từ trang đầu.

## GET SSE realtime

**API làm gì:** báo cho widget khi có IN_APP mới sau khi trạng thái SENT đã commit trong MySQL.

```http
GET /api/v1/users/notifications/stream/subscribe/demo-user
Accept: text/event-stream
```

Event `notification` có dạng:

```text
event: notification
data: {"id":"9ae98908-edf1-40d4-b41d-0ebcb237f160","eventType":"COURSE_REGISTRATION_OPEN","payload":{"message":"Có thông báo mới","action":{"type":"OPEN_COURSE","params":{"courseId":"course-123"}}},"createdAt":"2026-11-29T09:00:00","sentAt":"2026-11-29T09:00:01","isRead":false,"readAt":null}
```

Event `ping` mang chuỗi `keep-alive`, mặc định mỗi 15 giây. FE lắng nghe riêng `notification` và `ping`, bỏ qua heartbeat khi dựng danh sách. Khi reconnect, gọi lại lịch sử và badge; stream hiện không replay các event đã bỏ lỡ. Lỗi realtime không xóa thông báo đã lưu.

BE hiện chỉ giữ **một kết nối SSE cho mỗi recipient trong một tiến trình**. Subscribe mới thay kết nối cũ; thử đồng thời nhiều project/tab cùng một recipient sẽ chịu giới hạn này. Chạy nhiều instance BE cũng cần thiết kế phân phối realtime bổ sung. Đóng kết nối khi logout hoặc đổi người dùng.

## Action và ứng dụng chủ

`payload.action` là quy ước tùy chọn giữa producer và ứng dụng chủ; BE lưu JSON, không thực thi action và chưa áp dụng schema validation riêng cho trường này. `action.type` độc lập với enum `eventType`.

Widget chuyển action cho callback của ứng dụng chủ, ví dụ `onNavigate(action)`. Ứng dụng chủ biết `courseId` tương ứng route nào. Widget không hard-code route của từng project và xử lý được thông báo không có action.

`onNavigate` là hàm JavaScript do project nhúng truyền vào component, tương tự `onClick`. Khi bấm thông báo có `OPEN_COURSE`, widget chuyển `courseId` cho hàm này; ứng dụng chủ có thể mở `/courses/{courseId}`, còn ứng dụng khác mở `/learning/{courseId}/overview`. Callback không phải API BE và không được lưu trong payload. Xem [ví dụ đầy đủ](library-integration.md).

## Kiểm tra tích hợp

- Khung chuông lấy 8 mục, popup dùng lượt phân trang riêng; đổi tab thì về trang đầu.
- Không có thông báo, đã đọc hết và read-all lặp lại đều hiển thị bình thường.
- Nhận SSE, reconnect, đọc một mục và read-all đều đồng bộ được badge với BE.
- Khi dữ liệu đổi trong lúc đang phân trang, refresh từ trang đầu; nếu nối các trang thì khử trùng theo `id`.
- Request sai UUID/pageSize hiện đúng chi tiết `1001`; read `404/2002` giải thích thông báo không khả dụng trong hộp hiện tại. Một lỗi chỉ tạo một toast, kể cả khi badge và lịch sử cùng refresh lỗi; không đổi badge thành 0 khi request lỗi.
- Mất kết nối SSE kéo dài chỉ báo một toast đang reconnect; `EventSource.onerror` không được giả làm response lỗi JSON từ BE. Sau reconnect phải tải lại lịch sử/badge.
- Request mẫu nằm trong [requests.http](requests.http). Tạo dữ liệu bằng producer/test BE; widget không gọi API publisher hoặc API admin.

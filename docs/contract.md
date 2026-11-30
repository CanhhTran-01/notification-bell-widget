# Hợp đồng tích hợp cho project widget

## Kết nối

BE mặc định tại `http://localhost:8081`. Các ví dụ HTTP dùng địa chỉ này; thay bằng URL của môi trường tích hợp nếu profile/env ghi đè cổng. Project widget có thể chạy cổng `5173`. Đây là bộ tài liệu độc lập để copy sang project widget.

REST hiện chưa có cấu hình CORS chung. Cách chạy dev đơn giản là cấu hình proxy `/api` về BE trong **từng project FE**, rồi gọi URL tương đối, kể cả SSE. Với Vite, ví dụ cấu hình `server.proxy`:

```js
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:8081',
      changeOrigin: true,
      timeout: 0,
      proxyTimeout: 0
    }
  }
}
```

Reverse proxy khi triển khai cần hỗ trợ kết nối SSE lâu dài và tắt buffering cho đường stream. Cấu hình CORS rộng của riêng SSE trong BE hiện phục vụ dev.

## JSON và HTTP status

API thành công có dữ liệu trả:

```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {}
}
```

`data` có thể là object, array hoặc số. API trả `204 No Content` có body rỗng: FE không gọi `response.json()` cho response này. Ưu tiên HTTP status khi xử lý kết quả. Một số API cũ có `code` trong body khác HTTP status.

Lỗi ví dụ:

```json
{
  "success": false,
  "code": 2002,
  "message": "Không tìm thấy notification",
  "data": null
}
```

| HTTP / code BE | Ý nghĩa và cách hiển thị |
| --- | --- |
| `400 / 1001` | Query, UUID, kiểu dữ liệu hoặc validation không hợp lệ. Hiện đúng trường/quy tắc trong `message`, ví dụ `pageSize: must be greater than or equal to 1` hoặc `notificationId: phải là UUID hợp lệ`; giữ lựa chọn hiện tại để sửa/thử lại. |
| `404 / 2002` | Với thao tác read: thông báo không tồn tại, sai người nhận, khác IN_APP hoặc chưa SENT. Toast “Không thể đánh dấu đã đọc: Thông báo không còn khả dụng trong hộp thông báo của bạn. Vui lòng tải lại danh sách.” Không khẳng định notification chắc chắn đã bị xóa. |
| `500 / 1000` | BE gặp lỗi nội bộ; chi tiết kỹ thuật chỉ có trong log BE. Toast có ngữ cảnh như “Không thể tải lịch sử thông báo. Hệ thống đang gặp lỗi (1000), vui lòng thử lại.” Không báo rằng dữ liệu người dùng sai hoặc tự đoán lỗi SQL. |
| HTTP lỗi khác | Dùng `message/code` nếu BE trả envelope hợp lệ; nếu không có, ghi rõ thao tác và HTTP status, kèm cách thử lại. Không giả định có mã nghiệp vụ khi response đến từ proxy. |

Trang lịch sử rỗng `200` và read-all `204` với hộp rỗng là kết quả thành công. Nếu tải badge thất bại, giữ số gần nhất hoặc trạng thái chưa xác định; không tự đổi thành `0`.

## Lỗi API và toast tập trung

Mỗi project dùng một bộ chuẩn hóa lỗi và một nơi hiển thị toast ở cấp ứng dụng. Toast nằm **góc trên bên phải màn hình**, kiểu Claude trước đây: thẻ gọn có icon, tiêu đề thao tác, nội dung dễ hiểu và nút đóng. Đây là yêu cầu cho FE cần triển khai.

- Chỉ đặt một `Toaster/ToastProvider` ở root; dùng portal để toast không bị cắt bởi popup, drawer hoặc vùng scroll. Vị trí fixed, cách mép trên/phải khoảng 16px và nằm trên modal; màn nhỏ giữ lề, không tràn chiều ngang.
- API client chuẩn hóa lỗi thành `{httpStatus, code, message, operation}`, rồi chuyển lên một handler chung. `operation` là ngữ cảnh FE; `httpStatus/code` để null khi không có response/mã BE tương ứng. Chọn một nơi phát toast; không cùng phát từ interceptor, hook và component cho cùng một lỗi.
- Nội dung có ngữ cảnh, ví dụ **Không thể đánh dấu đã đọc** + **Thông báo không còn khả dụng trong hộp thông báo của bạn. Vui lòng tải lại danh sách.** Không thay mọi lỗi bằng “Có lỗi xảy ra”, “Something went wrong” hay “Request failed”.
- Đọc `message` và `code` trong JSON BE. Giữ chi tiết validation như tên trường và danh sách enum được chấp nhận; mã nghiệp vụ giúp chọn lời giải thích/hành động phù hợp. Với lỗi chưa có ánh xạ, dùng message BE có nội dung và thêm thao tác đang thực hiện; lỗi không có JSON dùng fallback riêng theo HTTP hoặc tình trạng mạng.
- Render nội dung lỗi dưới dạng text, không chèn HTML. Không đưa stack trace, câu SQL hoặc HTML của proxy vào toast. Có thể kèm mã lỗi để đối chiếu, ví dụ `1001`.
- Lỗi API được thông báo qua toast chung; form có thể tô trường sai nhưng không tạo thêm banner/modal báo cùng lỗi. Các trạng thái loading/empty và nút thử lại vẫn nằm tại màn tương ứng. Lỗi tải dữ liệu không được biến thành “chưa có dữ liệu”.
- Hiển thị tối đa khoảng 3 toast; gộp lỗi trùng theo thao tác + HTTP + code + message trong khoảng 5 giây. Badge/lịch sử tải cùng một lần refresh dùng chung nhóm thao tác để một lỗi kết nối BE chỉ tạo một toast đại diện; refresh/poll đồng thời không được tạo một loạt toast giống nhau.
- Lỗi ngắn có thể tự đóng sau khoảng 7–10 giây; chi tiết dài cần cho người dùng đọc đủ hoặc chủ động đóng. Có nút đóng bằng bàn phím, hỗ trợ `role="alert"`/`aria-live`, và tạm dừng tự đóng khi hover/focus.
- Khi request thất bại, giữ dữ liệu đã tải và nội dung form, hoàn tác optimistic update nếu có. Không báo thành công trước response. `AbortError` do unmount/đổi bộ lọc không tạo toast.
- Nếu không nhận được response do mất mạng, timeout, CORS hoặc proxy: nói rõ chưa kết nối/xác nhận được BE, cho phép thử lại; không tự gán mã nghiệp vụ. Với thao tác ghi bị timeout, hướng dẫn tải lại dữ liệu kiểm tra trước khi gửi lại vì BE có thể đã xử lý.
- HTTP `502/503/504` trả HTML hoặc body rỗng phải tạo lỗi theo status và thao tác. Khi có envelope BE hợp lệ, vẫn ưu tiên diễn giải `code/message` của BE.

Luồng nhận response: kiểm tra HTTP; `204` thành công thì không parse JSON; các response khác đọc body phù hợp content type. HTTP lỗi **hoặc** envelope `success: false` phải đi qua handler lỗi chung; không so sánh `body.code === 200` để suy ra HTTP thành công. Toast xác nhận thao tác chỉ xuất hiện một lần sau response thành công.

SSE dùng `EventSource`: sự kiện `onerror` không cung cấp đáng tin cậy HTTP status, JSON hay mã lỗi BE. Không tự tạo `1000`/`2002` từ đó. Khi mất kết nối kéo dài khoảng 15 giây, báo một toast “Kết nối thông báo trực tiếp bị gián đoạn, đang kết nối lại”; gộp các lần reconnect, giữ lịch sử đã tải. Khi kết nối lại, đồng bộ lịch sử/badge qua HTTP và dùng handler chung nếu các request đó lỗi. Không phát toast lỗi cho mỗi heartbeat/reconnect.

## Phân trang

Các API danh sách notification và DLQ trả `data` theo cấu trúc Spring PageModel:

```json
{
  "content": [],
  "page": {
    "size": 8,
    "number": 0,
    "totalElements": 0,
    "totalPages": 0
  }
}
```

- `pageNumber` bắt đầu từ `0`, phải lớn hơn hoặc bằng `0`.
- `pageSize` từ `1` đến `100`; mặc định user là `5`, admin là `10`.
- Còn trang tiếp theo khi `page.number + 1 < page.totalPages`.
- Khi đổi bộ lọc hoặc kích thước trang, bắt đầu lại `pageNumber=0`.
- Phân trang phản ánh dữ liệu hiện tại, không tạo snapshot. Thông báo mới và thay đổi trạng thái đọc có thể làm dịch chuyển vị trí. Sau thao tác đọc/read-all hoặc refresh, tải lại từ trang đầu; nếu FE nối nhiều trang, khử trùng theo `id`.

## Kiểu dữ liệu

- ID notification, ID log và ID dead-letter là chuỗi UUID. `eventId` là mã sự kiện do producer cung cấp, khác ID notification.
- Thời gian là ISO `LocalDateTime`, ví dụ `2026-11-29T09:30:00`, không có `Z` hoặc offset. FE và môi trường BE cần thống nhất timezone; không mặc định coi giá trị này là UTC.
- `channel`: `EMAIL`, `IN_APP`, `PUSH`.
- `source`: `IDENTITY_SERVICE`, `EDUHUB_SERVICE`, `GLOBAL`.
- `eventType` dùng đúng các giá trị dưới đây; FE cập nhật type, dropdown, nhãn và dữ liệu mẫu cùng nhau:

| Nhóm | Giá trị |
| --- | --- |
| Chung/Identity | `GLOBAL`, `WELCOME`, `EMAIL_VERIFICATION`, `PASSWORD_RESET`, `PASSWORD_CHANGED`, `ACCOUNT_LOCKED`, `ACCOUNT_UNLOCKED`, `NEW_DEVICE_LOGIN`, `OTP`, `ACCOUNT_DELETED`, `SYSTEM_ANNOUNCEMENT`, `MAINTENANCE_NOTICE` |
| EduHub | `ADMISSION_UPDATE`, `COURSE_REGISTRATION_OPEN`, `EXAM_SCORE_UPDATED`, `ACADEMIC_WARNING` |

Không gửi `OTP_LOGIN`, `ACCOUNT_VERIFIED`, `ORDER_CONFIRMED` hoặc source `ECOMMERCE_SERVICE`, `CHAT_SERVICE`, `SOCIAL_MEDIA_SERVICE`, `NOTIFICATION_SERVICE`. API không nhận các tên cũ làm alias. Sau migration V5, lịch sử notification trả `OTP`, `EMAIL_VERIFICATION`, `GLOBAL` tương ứng và source đã bỏ trả `GLOBAL`; `eventId`, payload và audit vẫn được giữ. Payload thô của DLQ có thể vẫn chứa tên cũ.

- `status`: `UNKNOWN`, `DRAFT`, `CANCELLED`, `PENDING`, `PROCESSING`, `RETRYING`, `SENT`, `FAILED`.
- Enum phân biệt hoa thường. Truyền đúng tên nêu trên.

`SENT` là trạng thái xử lý của BE. EMAIL gửi qua SMTP, IN_APP lưu hộp thông báo và phát SSE, PUSH hiện chỉ ghi log mô phỏng. `SENT` không xác nhận email đã vào inbox, người dùng đang online, push đã tới thiết bị hoặc người dùng đã đọc.

DTO notification hiện dùng chung cho user/admin. Response user có thể chứa các trường admin với giá trị `null`; widget chỉ dùng các trường được mô tả trong tài liệu widget. Đây không phải thông tin quản trị được cấp cho widget.

REST trả `isRead` cho FE mới, đồng thời giữ field `read` với cùng giá trị để tương thích response cũ. SSE dùng `isRead`. Widget sử dụng `isRead` nhất quán.

BE hiện nhận `recipientId` từ client và chưa có xác thực/phân quyền. Ứng dụng chủ cung cấp danh tính cho widget trong phạm vi demo. Java contract được tổ chức bằng class trong `event`, `request`, `response`; JSON vẫn giữ khóa `recipient` dù class Java đổi tên thành `RecipientEvent`.

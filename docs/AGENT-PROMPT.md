# Nhiệm vụ cho agent của project widget

Xây thư viện React widget chuông thông báo có thể cài làm dependency và nhúng vào nhiều ứng dụng chủ, kèm ứng dụng demo để phát triển. Đây là project riêng với FE trang quản trị. Đọc `README.md`, `contract.md`, `library-integration.md` và `requests.http` trong thư mục này trước khi triển khai. `README.md` và `contract.md` mô tả BE hiện có; `library-integration.md` mô tả hợp đồng thư viện FE cần xây.

## Sản phẩm cần làm

- Cung cấp component/provider hoặc cách đóng gói tương đương để ứng dụng chủ truyền API base URL, `recipientId`, theme và callback điều hướng. Tôn trọng cấu trúc/tooling hiện có của project FE.
- Chuẩn bị package có `name`, version, entry/exports, JS/CSS build và khai báo kiểu nếu dùng TypeScript; hướng dẫn cài từ Git bằng tag/commit cụ thể. Cấu hình React/React DOM nếu sử dụng là peer dependencies và external khỏi bundle; giới hạn phạm vi style của widget.
- Tách entry thư viện khỏi ứng dụng demo. Các project khác import package và CSS theo hướng dẫn, không cần sao chép ứng dụng demo.
- Icon chuông có badge. Bấm chuông mở khung nhỏ 7–8 thông báo, có tab Tất cả/Chưa đọc.
- Nút **Xem thông báo trước đó** ở cuối khung mới mở popup lịch sử mở rộng. Popup dùng phân trang số trang; hiệu ứng scroll/tải thêm thuộc FE.
- Đánh dấu một mục và đánh dấu tất cả đã đọc, đồng bộ badge/lịch sử sau thao tác. Hiển thị loading, empty và lỗi cho từng luồng.
- Kết nối SSE, xử lý event notification, bỏ qua heartbeat, đồng bộ qua HTTP khi reconnect và đóng stream khi đổi người dùng/unmount.
- Chuyển `payload.action` cho callback của ứng dụng chủ, để host quyết định route. Hỗ trợ payload không có action hoặc không có đủ trường hiển thị.
- Triển khai `onNavigate(action)` theo `library-integration.md`: widget chuyển loại hành động và tham số; host dùng router/modal của mình để mở nội dung. Callback là hàm FE, không gửi tới BE. Hướng dẫn rõ hành vi khi thiếu callback/action hoặc host chưa hỗ trợ loại action đó.

## Hợp đồng cần tuân thủ

- Gọi các API `/api/v1/users/**` trong `README.md`. Publisher là giao tiếp giữa các service; trang admin là project khác.
- Phân trang giữ `pageNumber/pageSize`, bắt đầu từ 0; dùng `data.page` để quyết định còn trang. Dữ liệu ưu tiên chưa đọc đã được BE sắp xếp.
- Dùng `isRead`; response cũ còn alias `read`. `204` không có JSON body.
- Đồng bộ type/nhãn hiển thị với đủ 16 `EventType` trong `contract.md`, gồm `OTP`, `EMAIL_VERIFICATION` và nhóm EduHub; bỏ tên enum cũ khỏi mock/type. Không coi `eventType` là `payload.action.type`.
- Dùng một handler lỗi và một hệ thống toast tập trung ở root, **góc trên bên phải màn hình**, kiểu Claude trước đây. Giữ `code/message` BE, thêm ngữ cảnh thao tác và hướng khắc phục; không hiển thị chung “Có lỗi xảy ra”. Tuân thủ bảng lỗi và toàn bộ quy tắc toast trong `contract.md`.
- Chỉ một nơi phát toast cho mỗi lỗi: không trùng giữa interceptor/hook/component; gộp lỗi refresh liên tiếp. Giữ dữ liệu đã tải, rollback optimistic read nếu lỗi, không biến lỗi badge thành số 0. Abort chủ động không báo lỗi; SSE onerror không có JSON lỗi BE.
- Widget nhận `onError` của host theo `library-integration.md` khi ứng dụng chủ đã có toast; khi đó không phát thêm toast nội bộ. Demo/host chưa có handler dùng một Toaster của provider, không đặt Toaster trong từng chuông/popup.
- Mở popup bắt đầu lượt phân trang mới. Sau thay đổi trạng thái đọc hoặc refresh, tải lại từ đầu; nếu nối nhiều trang thì khử trùng theo `id`.
- Cấu hình proxy `/api` theo `contract.md` khi chạy dev. Backend hiện phục vụ demo, chưa có auth và chỉ một kết nối SSE cho mỗi recipient trong một tiến trình; giao diện tích hợp theo đúng khả năng này.
- Bảo toàn URL và cấu trúc response hiện có. Không tự giả định đã có API cursor, broadcast, preferences, tra cứu eventId hoặc quản trị trong widget.

Hoàn thiện package widget, ứng dụng demo và hướng dẫn ứng dụng chủ cách cài qua Git, import component/CSS, truyền props, xử lý action và nâng phiên bản. Chỉ chuẩn bị tài liệu/quy trình phát hành; thao tác publish hoặc đẩy repo thực hiện khi người dùng yêu cầu. Thư mục bàn giao này đủ dùng độc lập; không cần tài liệu từ project FE admin.

Khi bàn giao, kiểm tra thủ công các tình huống `400/1001`, read `404/2002`, lỗi mạng, refresh trùng và SSE reconnect theo `requests.http`/`contract.md`; mỗi lỗi có thông điệp cụ thể và đúng một toast ở góc trên bên phải. Không tạo endpoint hoặc giả mã lỗi BE mới để hoàn thành giao diện.

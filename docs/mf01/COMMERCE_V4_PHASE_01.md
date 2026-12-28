# Commerce V4 · Phase 01

Phase 00 được duyệt. Phase 01 triển khai nền dữ liệu My Designs trên `dev`, bắt đầu từ `beccc86`. Xem [bản đồ nguồn và authority Phase 00](COMMERCE_V4_PHASE_00.md).

## Dữ liệu đang dùng

| Khái niệm | Nguồn và hành vi |
| --- | --- |
| Danh tính | Giữ namespace theo chủ tài khoản và ID thiết kế đang có. Original dùng UUID thiết kế. Preset dùng template và scope `default`, handoff hoặc UUID của thiết kế độc lập. Khi lưu hoặc mở lại, đường dẫn vẫn trỏ tới bản đó. Hai thiết kế trùng tên vẫn độc lập. |
| Nguồn và loại thiết kế | Original là `From idea / Custom`. Preset giữ nguồn `From preset`. Chỉ request hợp lệ được người dùng áp dụng trên ring có thể chỉnh sửa mới chuyển sang `Custom`, bằng cùng quy tắc mà Studio dùng. Các lựa chọn catalog, ghi chú giữ lại, giá hoặc tuỳ chọn chờ xác minh không quyết định loại thiết kế. |
| Lưu và phục hồi | Dùng schema và kho localStorage hiện có. Bản recovery chưa lưu chủ động có hạn 7 ngày. Bản đã Save draft hoặc Save brief giữ nguyên danh tính và được đọc sau ngưỡng recovery. My Designs hiển thị `Recovered draft` / `Resume design`, `Draft` / `Continue designing`, hoặc `Review options` cho bản đã lưu có cờ size, stone hoặc certificate cần xác minh. |
| Phiên bản | `updatedAt` xác định phiên bản lưu trên thiết bị. ID shape đang chọn là tham chiếu hình học. Revision giao dịch cần dữ liệu riêng được xác thực ở phía server. |
| Giao dịch | Dữ liệu đọc từ thiết bị không phát sinh Cart, request, quote, order hay payment evidence. Workspace chỉ chứa Cart pointer có thể xem trong All designs, nhưng pointer không chứng minh món hàng còn trong Bag. Requests và Quoted giữ trạng thái chưa khả dụng. |

`All` gồm bản đang lưu hành. `In progress` gồm bản có công việc đang làm hoặc luồng mua, yêu cầu, báo giá đang mở có bằng chứng. `Ordered` dựa vào liên kết order item đã xác thực, kể cả khi order đang chờ DP1, đã hủy hoặc đã hoàn tất. `Archive` phụ thuộc dữ liệu archive. Chỉ hai filter local hiện có trong My Designs dùng các predicate ở phase này. Một thiết kế có thể xuất hiện ở nhiều scope, nên tổng scope không đại diện số thiết kế duy nhất.

## Ranh giới cập nhật dữ liệu

- Giữ entry và guard lưu của cả hai Studio. Original chỉ tạo autosave sau khi có nội dung có ý nghĩa. Preset chỉ autosave khi có thay đổi hoặc có draft cần tiếp tục, với cấu hình khởi tạo được so với baseline hiện có. Nút lưu draft dùng riêng kho trên thiết bị.
- My Designs gắn vòng đời preview, frames, menu và dialog xóa với chủ tài khoản đã xác minh. Khi session đổi, workspace cũ được tháo cùng với các tải preview riêng tư và yêu cầu xóa đang chờ. Xóa xác minh lại đúng tài khoản, kiểm tra phiên bản local đã chọn và đọc lại kho thiết bị trước khi xác nhận.
- Kiểu kết quả cập nhật phân biệt `pending`, `confirmed`, `error`, `unknown` và giữ nguyên binding của yêu cầu. Xác nhận thương mại tương lai cần receipt của đúng owner, design, revision và mutation; kết quả chưa rõ cần đọc lại theo đúng binding.
- Kiểm thử đơn vị của V1/V2 cho thấy thiết kế D vẫn là một mục sau khi đổi head từ V1 sang V2, V2 vẫn mang trạng thái `Draft`, còn liên kết đến order item của V1 không đổi. D có thể đồng thời thuộc `In progress` và `Ordered`. Bản sao D có khóa riêng và không nhận liên kết đó. Dữ liệu thứ tự V1/V2 trong kịch bản này chỉ nằm trong test.

## Phụ thuộc backend

- Thư viện đồng bộ qua tài khoản, archive/restore và liên kết bất biến từ owner + design revision tới Cart item và Order item.
- Nguồn xác thực trạng thái còn trong Bag theo đúng revision, pre-order Custom request và quotation, quyền checkout, Order placement và DP1 theo từng ring. Giá, stock và production validation tiếp tục thuộc các luồng hiện tại.
- `Ordered` và trạng thái thanh toán là hai thông tin riêng. Cần authority từ gateway trước khi đưa chúng lên My Designs.

## Kiểm chứng

- Các file chính là [projection](../../lib/catalog/design-library.ts), [My Designs](../../components/account/my-designs.tsx) và [kiểm thử dữ liệu](../../lib/design-library.test.mjs).
- 28/28 kiểm tra tập trung đạt. Bộ toàn repo đạt 736/739, với ba lỗi baseline ở Memory của Order item, danh sách route Account Profile và phản hồi Guest Session. TypeScript, ESLint trong phạm vi file sửa và `git diff --check` đạt.
- Edge local đã chạy ở 1440, 390 và 320 px với session đăng xuất từ endpoint thật của ứng dụng. Draft cô lập được ghi vào localStorage để kiểm tra không xuất hiện khi đăng xuất. Đã kiểm tra focus, đường dẫn nút Sign in và chiều rộng trang. Không có API giả hoặc request ghi vào backend trong lần kiểm tra này.
- Kiểm tra đổi chủ tài khoản và V1/V2 đã chạy ở mức dữ liệu. Open/Save và đổi tài khoản qua UI đăng nhập thật còn chờ tài khoản QA có quyền. Build production và giao dịch live chưa chạy.
- Studio Review, Orders và giao diện Shopping Bag không có thay đổi trong phase này.

# Commerce V4 · Phase 04

Phase 04 cập nhật giao diện Shopping Bag trên `dev` theo brief Commerce V4, dùng nền [Phase 00](COMMERCE_V4_PHASE_00.md) và tiếp nối [Phase 03](COMMERCE_V4_PHASE_03.md).

- Header giữ breadcrumb, lối quay lại Studio và Continue shopping. Số nhẫn đọc từ snapshot giỏ đang hiển thị. Empty Bag đưa tới Collection hoặc My Designs và giữ đường nhập Design Code. Trạng thái tải và lỗi không hiện số tiền mẫu.
- Hàng nhẫn dùng thumbnail cấu hình hiện có với biểu tượng trung tính khi thiếu preview. Tên, vật liệu, thông số, giá ước tính và trạng thái có thứ tự rõ ràng. Vùng bấm checkbox 44 px, hình checkbox 19 px. Edit, Remove và các thao tác chia sẻ đủ điều kiện giữ đường dẫn và guard gốc.
- Folio dùng giấy `#FDFAF2`, viền vàng, mép giấy răng cưa và PriceAmount. Bản tóm tắt gộp hai dòng cùng giá trị. View full bill giữ thông tin theo từng nhẫn. Bag chỉ hiển thị ước tính hàng hóa lấy từ luồng Cart hiện có, kể cả khi chế độ preview của Checkout được bật trong môi trường dev.
- Desktop giữ bố cục hai cột và chỉ ghim Folio khi vừa chiều cao khả dụng. Màn hẹp chỉ có một CTA Checkout tại dock burgundy. Dock chừa khoảng ở cuối trang và ẩn khi dialog chặn tương tác hoặc khi đang nhập liệu.
- Phase này dùng cùng Cart và Checkout route, cùng điều kiện chọn nhẫn và hoạt động kiểm tra giá hiện tại. Save for later và View saved design trên hàng nhẫn cần liên kết hoặc quyền chưa được cung cấp. Design Code và My Designs có hai lối vào riêng.

Các thay đổi nằm ở [route Bag](<../../app/(marketing)/cart/page.tsx>), [Cart page](../../components/cart/cart-page.tsx), [layout và dock](../../components/cart/cart-layout.tsx), [hàng nhẫn](../../components/cart/cart-item-card.tsx), [điều khiển chọn](../../components/cart/cart-controls.tsx), [CSS Cart](../../components/cart/cart.module.css), [Design Code](../../components/cart/design-code-ticket.tsx) và nhánh Cart của [Folio](../../components/ui/folio.tsx).

## Kiểm chứng

- 62/62 kiểm tra tập trung về lựa chọn Cart, guest/account, checkout quote, Design Code và pricing preview hiện có. TypeScript, ESLint phạm vi sửa và `git diff --check` đạt.
- Đã kiểm tra màn lỗi và giỏ khách trống tại 1440, 1920, 390 và 320 px. Giỏ trống nhận HTTP 200 từ Gateway cấu hình hiện tại. Đã mở và đóng Design Code bằng bàn phím, kiểm tra focus quay về nút mở và xác nhận không có tràn ngang hoặc tổng giả.
- Đã thêm một cấu hình Signet Yellow Gold 18K, size 12, không khắc từ catalog vào phiên khách cô lập qua luồng thật. Tại cả bốn kích thước, đã chọn nhẫn, kiểm tra đúng một nút Checkout và đúng một nhẫn trong full bill. Mobile ẩn dock khi mở dialog, đóng bằng Escape trả focus về nút mở. Đã xóa nhẫn qua giao diện và xác nhận giỏ khách trở về rỗng.
- Ảnh trước/sau tại 1440, 1920, 390 và 320 px đều dùng cùng một nhẫn và cùng lựa chọn trong phiên khách thật. Bản trước chạy từ `beccc86`. Bản sau chạy từ worktree Phase 04. Các bộ ảnh `before-selected-*`, `after-selected-*` và `after-folio-*` nằm trong thư mục bằng chứng `commerce-v4-phase-04`.
- Kiểm thử trình duyệt dùng luồng khách. Kiểm tra render giỏ đăng nhập với tài khoản QA và giao dịch Checkout hoàn chỉnh chưa chạy. Không tạo đơn hoặc thanh toán.

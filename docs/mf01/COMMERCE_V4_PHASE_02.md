# Commerce V4 · Phase 02

Phase 02 chỉnh My Designs trên nền dữ liệu của [Phase 01](COMMERCE_V4_PHASE_01.md). Dùng brief Commerce V4 và giao diện đã kiểm kê ở [Phase 00](COMMERCE_V4_PHASE_00.md) làm tham chiếu.

- Giữ AccountPageShell, AccountLineTabs, đường dẫn Studio, menu điều hướng có trạng thái active và các thao tác bản nháp hiện có.
- Ba tab dùng predicate có sẵn. All designs mở toàn chiều rộng. In progress lấy công việc đang làm. Ordered designs giải thích giới hạn dữ liệu khi thiếu liên kết từ backend. Mỗi mục giữ CTA tương ứng với trạng thái bản trên thiết bị.
- Preview desktop mở hai cột với khoảng cách 32 px. Rail chỉ sticky khi panel thực tế nằm vừa trong viewport, kể cả sau khi mở phần chi tiết. Màn hẹp hiển thị một panel, dùng Back to My Designs. Nút đóng hoặc Escape phục hồi vị trí danh sách và focus.
- Danh sách tăng kích thước ảnh và metadata, giữ overflow menu. Preview dùng thumbnail hiện có, nền ivory cho ảnh và navy cho chi tiết, với fallback khi không có artwork. Chuyển động dùng token 270 ms cho cột và motion nhanh sẵn có cho nội dung.

## Phạm vi và phụ thuộc

Account library vẫn đọc dữ liệu đã xác thực ở Phase 01. Archive/Restore, price/quote trên card và liên kết giao dịch cần nguồn xác thực. Search, sort và pagination thuộc Phase 03. Không thêm API giả.

Các file giao diện là [My Designs](../../components/account/my-designs.tsx), [CSS module](../../components/account/my-designs.module.css) và [loading shell](../../components/account/my-designs-loading.tsx).

## Kiểm chứng

- Bốn kiểm tra của lớp dữ liệu Phase 01 đạt. TypeScript, ESLint phạm vi sửa và `git diff --check` đạt.
- Edge local xác minh trang đăng xuất ở 1440, 1920, 390 và 320 px bằng session endpoint thật. Đã kiểm tra focus nút Sign in, chiều rộng tài liệu và draft riêng tư không hiển thị khi đăng xuất.
- So sánh ảnh trước/sau của danh sách có dữ liệu, preview hai cột và phục hồi focus sau khi đóng còn chờ tài khoản QA có quyền. Ảnh của màn đăng xuất chỉ ghi nhận lớp bảo vệ session và không được dùng làm bằng chứng về preview.

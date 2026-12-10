# Memora · Handoff thumbnail thiết kế

Đã đối chiếu Cart Controller, DTO, mapper, Commerce update repository, Design Draft và Catalog tại `f1fe1ea47079dd319ee830a5bf85cf2cef32f62c` trên `main`. Cart có variant, slot và option đá, package, giá và `updatedAt`. Contract đã đọc chưa có thumbnail gắn với phiên bản thiết kế hoặc style khắc preview đã lưu. Catalog xác nhận GLB và mapping, còn gallery dùng cho browse template.

## FE hiện có

- Tạo preview từ variant và các option đá đã xác nhận. Cart, Checkout, guest claim, Studio picker và Design Code có thể dùng cùng bộ dựng ảnh khi đủ dữ liệu.
- Cache ảnh trong bộ nhớ tab, dùng dữ liệu đồ họa công khai. Ảnh có thể dựng lại từ cấu hình đã lưu khi mở tab hoặc thiết bị khác. URL ảnh bền vững và đồng bộ ảnh giữa thiết bị cần contract BE.
- Cấu hình Cart chỉ ghi package `SOUNDWAVE` hoặc `FINGERPRINT`. Ảnh dựng dùng kim loại và đá. Preview mẫu trong Studio vẫn theo lựa chọn cục bộ.

## Contract đề xuất

- Gắn asset revision hoặc digest của cấu hình hình ảnh với `draftId` và `updatedAt` lúc tạo ảnh. Trả một tham chiếu ảnh có quyền phù hợp trên response của Cart và Design Draft. Mỗi response cần đủ dữ liệu để bỏ ảnh của revision cũ.
- Nếu bổ sung upload hoặc render bất đồng bộ, xác minh owner và revision tại thời điểm commit. Dùng quy tắc retention của draft khi xóa, hết hạn, chuyển đổi thành order hoặc claim từ guest sang account. Ảnh dẫn xuất nên có giới hạn dung lượng và dạng raster cố định.
- Giới hạn nguồn ảnh trước checkout ở dữ liệu thiết kế Catalog được phép. Giữ biometric source, ảnh Memory và token ngoài contract này. Nếu cần lưu illustrative style code, định nghĩa riêng tính chất mẫu trong schema.
- Thêm điều kiện `expectedUpdatedAt` cho Cart update và so sánh nguyên tử trong transaction. Trả conflict cùng cách truy vấn bản mới nhất qua Cart hiện hành. BFF đang đọc lại trước và sau PATCH. Khoảng giữa preflight và ghi vẫn có thể gặp một phiên chỉnh sửa khác.

Đây là đề xuất contract. Phase 03.4 dùng Gateway Cart và Catalog hiện hành. [Báo cáo FE](STUDIO_SAVE_THUMBNAIL_AND_UX_REPORT.md)

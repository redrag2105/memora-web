# Chính sách MF01 phiên bản v1

Chủ dự án chốt dùng nội dung `v1` ngày 08/12/2026. Bản hiển thị chính thức nằm trong [bảng nội dung theo phiên bản](../lib/personalization-policy-content.ts) và được dùng chung cho Checkout, trang chính sách và bước đồng ý sau cọc.

- Trước khi đặt cọc, khách xác nhận đã đọc thông báo và điều khoản cọc. `POST /orders` gửi mã phiên bản và hai xác nhận. BE lưu thời điểm xác nhận.
- Sau khi BE xác nhận P1 thành công, khách đồng ý riêng cho Fingerprint hoặc SoundWave theo đúng nhẫn hoặc nhóm nhẫn dùng chung nguồn. `POST /orders/{orderId}/consents` gửi loại đồng ý, phiên bản chính sách và danh sách nhẫn.
- Web lấy hai mã hiện hành từ `GET /personalization/policies/current`. Khi thay đổi chính sách, thống nhất mã mới với BE và thêm văn bản tương ứng. Khách có thể gửi yêu cầu về dữ liệu ở `/privacy/requests`.

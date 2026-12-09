# Memora Orders · Atelier Order Journal

Triển khai trên `HungND` từ working tree ở `f003534`, tiếp sau commit tham chiếu `948597d`. Luồng khách hàng tiếp tục mở tại `/order-status`. Các redirect cũ và trang cá nhân hóa theo nhẫn tiếp tục dùng route hiện có.

## Giao diện và kiến trúc

| Khu vực | Trước | Sau |
| --- | --- | --- |
| Orders list | Gallery nhiều cột, artwork lớn, mỗi thẻ có nhiều mũi tên | Một danh sách đơn có divider. Trạng thái, mã đơn, ngày, số nhẫn và giá nằm cạnh link theo ngữ cảnh. Artwork mang tính minh họa và phản ánh số nhẫn. |
| Order Detail | Heading danh sách lặp lại, một chuỗi panel đặt theo thứ tự cũ | Heading là trạng thái đơn. Tác vụ hiện tại và Your rings nằm ở cột chính. Summary và liên kết tới từng nhóm nằm cạnh trên desktop, xuống sau phần nhẫn trên màn hình hẹp. |
| Account và Guest | Controller kết hợp xác thực, request và nhiều màn hình trình bày | Controller tiếp tục quản lý scope, request và phiên. Hai luồng dùng chung Journal, Detail Layout, Ring Row và Handover, với overview và subview đọc dữ liệu riêng của mỗi scope. |
| Loading | Gallery skeleton và panel chung | Skeleton danh sách theo hàng. Skeleton chi tiết giữ header, khu vực hành động, dòng nhẫn và rail tóm tắt. |

## Điều kiện hiển thị tác vụ

- **Báo giá và thanh toán.** Đưa báo giá FINAL có trạng thái ISSUED lên đầu khi đơn đang chờ xác nhận và chỉ có một báo giá đáp ứng. Nếu dữ liệu có nhiều báo giá phù hợp, phần lịch sử vẫn cho khách xem các bản đã công bố. Route báo giá tiếp tục xác minh bản hiện hành, version, snapshot và acknowledgement trước khi khách có thể xác nhận hoặc từ chối. Account lấy số tiền đến hạn, deadline và quyền trả từ `nextPayment`. Guest xem số tiền qua PayOS review của chính đơn. Không suy ra khoản phải trả từ giá trên danh sách.
- **Chứng từ.** Lịch sử payment và báo giá tách khỏi khoản cần xử lý. View payment, resume, refresh, receipt, invoice và tải PDF dùng đúng quyền hiện có. Activity tiếp tục tải theo yêu cầu. Trạng thái chế tác đến từ order status. Không dựng tiến độ phần trăm hoặc mốc hoàn thành.
- **Cá nhân hóa.** Consent và tác vụ SoundWave nằm cùng một nhóm. Shared recording ghi rõ hai nhẫn. Artwork, placement, review, recovery và gemstone certificates tiếp tục theo đúng ring/version. Mỗi nhẫn có lối vào Version history hoặc Claim khi payload và điều kiện hiện hành cho phép.
- **Nhận hàng và hủy đơn.** Dùng fulfillment thực tế để đưa appointment, QR, recipient, address và redelivery vào nhóm phù hợp. Trạng thái yêu cầu hủy đang xử lý và refund pending xuất hiện trên đầu. Yêu cầu hủy mới về Order support. Quyền tạo, xác thực nhận hàng và gửi tiền vẫn qua các guard đã có.
- **Guest access.** Màn Track your orders dùng email rồi OTP như trước. Link guest order và End guest access tiếp tục theo kết quả từ API, còn danh sách sau xác thực dùng cùng Journal với Account.

## Điều hướng và chuyển động

Giữ URL state, debounce 300 ms, trang 12 đơn, kiểm soát request cũ và giới hạn đọc lịch sử 120 đơn cùng thời hạn cache hai phút. Mở đơn vẫn đổi URL ngay và hiển thị skeleton trong lúc tải. Quay lại dùng lịch sử để phục hồi filter, trang, scroll và focus. Giữ GSAP underline và transition chi tiết 220 ms. Result reveal 200 ms chạy theo query, không chạy lại khi làm mới dữ liệu cùng query hoặc phục hồi từ detail. Hover chỉ đổi tint và di chuyển mũi tên nhẹ. Disclosure dùng chuyển động CSS; các chuyển động tôn trọng reduced motion.

## File

- Cập nhật route loading, `orders-workspace.tsx`, `order-gallery.tsx`, `order-gallery-controls.tsx`, `account-orders.tsx`, `guest-orders.tsx`, `order-customer-status.ts` và `order-gallery.test.mjs`.
- Thay `order-gallery-card.tsx` bằng `order-journal-row.tsx`. Thêm `order-detail-layout.tsx` và `order-handover.tsx`.
- Tách `account-order-overview.tsx`, `account-order-records.tsx`, `account-order-subview.tsx`, `guest-order-overview.tsx`, `guest-order-subviews.tsx` và `guest-order-view.ts` trong `components/account/orders/`. Các file sửa và viết mới dưới 400 dòng.

## Bằng chứng và giới hạn

- [Gallery cũ desktop](../coverage/orders-gallery/orders-1440.png) · [Gallery cũ mobile](../coverage/orders-gallery/orders-390.png)
- [Journal desktop](../coverage/orders-gallery/journal-1440.png) · [Journal mobile](../coverage/orders-gallery/journal-390.png)
- [Chi tiết desktop](../coverage/orders-gallery/detail-1440.png) · [Chi tiết mobile](../coverage/orders-gallery/detail-390.png)
- ESLint theo file thay đổi, TypeScript, toàn bộ 470 test tự động, build production Webpack và `git diff --check` đã qua. Chromium kiểm tra Journal từ 320 px đến 1920 px, gồm mã đơn dài, search, filter, sort, tab đổi nhanh, phân trang, lịch sử không đầy đủ, retry, browser Back/Forward, reload và khôi phục vị trí cuộn. Chi tiết kiểm tra các kích thước trong yêu cầu và viewport tương đương zoom 125%.
- Chromium với fixture xác nhận khoản đến hạn và deadline, PayOS unavailable rồi resume, biên nhận, Version history có hai đá, lỗi Activity độc lập, ưu tiên báo giá mới, refund pending, Store pickup và Home delivery với QR chưa khả dụng. Guest xác nhận luồng email/OTP, hết phiên và End guest access. Regression của xác nhận hoặc từ chối báo giá, quyền upload và ghi thay đổi nhận hàng dựa trên test hiện có; nghiệm thu trên staging cần đơn thử thật có đúng trạng thái.
- Responses của Orders list hiện có mã đơn, số nhẫn và giá nhưng chưa có ảnh cấu hình theo từng ring/version. Journal và ring overview dùng artwork trang trí. Material, size và gemstone theo dữ liệu được cung cấp ở Version history và Quote Review.
- Các kiểm tra thanh toán, nhận hàng và guest access trên trình duyệt dùng API responses kiểm soát. Staging cần test account, guest OTP và đơn có đúng điều kiện để nghiệm thu thao tác có ghi dữ liệu. Chưa đo FPS hoặc so sánh latency trên Gateway.

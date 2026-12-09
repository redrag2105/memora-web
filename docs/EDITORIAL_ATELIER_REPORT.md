# Memora Editorial Atelier

Ngày 09/12/2026. Triển khai trên nhánh `HungND`, từ `cfce753` (`Refactor order management components and introduce Order Journal`). Baseline nghiệp vụ lấy từ `docs/DECISIONS.md`, các tài liệu luồng hiện hành trong `../bioring-web-portal/docs/new-flow/` và contract đang được BFF sử dụng.

## Ổn định Orders

| Trước | Sau |
| --- | --- |
| Focus lại có thể thay form đang nhập bằng trạng thái tải | Account và Guest dùng tải nền khi còn ở cùng đơn hoặc tài liệu. Điều hướng đến tài nguyên khác hiện skeleton và hủy request cũ. |
| Refresh lỗi có thể làm mất nội dung hoặc để thao tác trên dữ liệu cũ | Lỗi tạm thời giữ nội dung và khóa tương tác cho đến khi tải lại thành công. Hết session, hết quyền hoặc tài nguyên không còn hợp lệ gỡ phần bảo vệ khỏi giao diện. Session thay đổi giữa các tab và khôi phục từ bộ nhớ trình duyệt có đường kiểm tra riêng. |
| Form cũ có thể tiếp tục sau khi phát hành snapshot/revision mới | Báo giá reset xác nhận khi snapshot thay đổi. Account đóng hộp thoại phản hồi khi dữ liệu dùng để từ chối đã đổi. Bản nháp cùng version giữ giá trị đang nhập và khóa Save nếu revision đổi. |
| Báo giá được đưa lên đầu vẫn làm xuất hiện lịch sử trống | History được quyết định sau khi bỏ báo giá đã được đưa lên đầu. Guest chỉ có tổng báo giá khi xác định được bản hiện tại hoặc một bản FINAL đã chấp nhận duy nhất. |
| QR giao tận nơi khi hết quyền Guest chưa trả khách về xác minh | QR chuyển quyền kiểm soát lại cho cùng controller xác minh Guest. |

Order Detail ưu tiên thông tin hủy/hoàn tiền đang xử lý, báo giá cần xem, khoản thanh toán hiện hành và nhận hàng theo trạng thái có dữ liệu. Báo giá có quyền ưu tiên nút chính khi khoản thanh toán cũng đủ điều kiện. Khoản có quyền thanh toán vẫn xuất hiện và được xác minh tiếp ở Payment Review. Rail giữ thông tin tổng, số nhẫn và phương thức nhận. Các bản ghi tài chính, liên kết hóa đơn, hỗ trợ và lịch sử dùng nội dung hiện có.

## Your Design và Personalization

- `RingFolio` thay trang Version History làm điểm vào chính. Current Design hiển thị đúng version hiện hành, vật liệu, size, vị trí đá và chứng thư được phát hành. Personalization điều hướng theo gói. History dùng disclosure chỉ đọc cho từng version với mốc thời gian được cung cấp.
- BFF gửi danh tính hai nhẫn từ dữ liệu đã kiểm tra quyền trong đơn. UI chỉ mở bộ chọn khi hai ID và số thứ tự hợp lệ. Account dùng URL chi tiết để chuyển nhẫn, thanh toán và biên nhận. Nút Back của folio và nút đổi nhẫn hỏi khi có thay đổi chưa lưu.
- Consent giữ luồng xét chính sách, proof, version và phạm vi nhẫn hiện có. Scope upload chính thức quyết định khi nào hai nhẫn dùng chung một bản thu. Mỗi nhẫn chọn đoạn và kiểu khắc theo version và revision riêng.
- SoundWave hiển thị timeline từ thời lượng API, đoạn ba giây và kiểu khắc hỗ trợ. Thay đoạn hoặc kiểu sẽ làm mất kết quả Check. Save cần đúng cấu hình đã vượt qua Check, đúng revision và quyền ghi. API vẫn kiểm tra lại khi lưu.
- Fingerprint có bố cục hình khắc và thông số tách cột ở màn hình lớn, kiểm tra/lưu theo surface đã xác minh. Nút quay lại có xác nhận khi thông số đã thay đổi.
- Engraving Review hiển thị SVG riêng tư từ API, hết hạn và có đường lấy lại hình. Submit và Confirm cần ảnh tải xong, placement hash đúng và quyền trên version. Quota, yêu cầu chỉnh sửa, khóa và bỏ draft tiếp tục dùng hợp đồng hiện có. Confirm và Discard có hộp thoại riêng.

## Báo giá và thanh toán

- Quote Review có URL phục hồi được theo đơn, quote ID và version. Hai phạm vi dùng chung cách trình bày cấu hình và bảng giá, gồm từng vị trí đá khi có, phí giao hàng, điều chỉnh, điều khoản chăm sóc và tổng. Phản hồi từ chối của Account dùng đúng quote/version và proof, chỉ gửi khi có lý do. Guest dùng các quyền hiện được cấp.
- Khi nhận được receipt từ xác nhận, UI hiển thị trạng thái thực tế của đơn. AWAITING_P1/P2 mở Payment Review. Khi đang chờ cấp quyền sản xuất, UI dùng đường khôi phục đã có. Trường hợp kết quả ghi chưa rõ yêu cầu đọc lại trạng thái trước khi tiếp tục.
- Payment Review tải số tiền cần trả từ endpoint đúng Account hoặc Guest. Continue hoặc Resume là hành động chính, Refresh là phụ. POST dùng snapshot của lần review hợp lệ, chống gửi đồng thời và chỉ mở URL PayOS qua schema cùng hạn hiệu lực. Deadline của nghĩa vụ và hạn của checkout link được xử lý riêng. Redirect quay về vẫn cần kiểm tra giao dịch.
- Payment Details và Receipt làm rõ số tiền giao dịch đã xác minh, trạng thái, ngày và file xuất. Các cờ hiện hành quyết định quyền xem hóa đơn, quyền mở biên nhận và trạng thái theo dõi giao dịch.

## Cấu trúc source

Controllers Account và Guest vẫn sở hữu fetch và lifecycle. Các màn tài liệu và The Ring Folio nhận dữ liệu phạm vi đúng. `OrderDocumentFrame` dùng chung phần đầu tài liệu và focus bàn phím. `quote-document` dùng chung cấu hình và bảng giá. Chuyển cảnh giữ cơ chế `useGSAP` có scope, tự dọn khi đổi nội dung và tôn trọng reduced motion.

| Nhóm | Tệp |
| --- | --- |
| Controller | Sửa `components/account/account-orders.tsx`, `guest-orders.tsx` |
| Orders | Sửa `components/account/orders/account-order-overview.tsx`, `account-order-records.tsx`, `account-order-subview.tsx`, `guest-order-overview.tsx`, `guest-order-subviews.tsx`, `order-gallery-navigation.ts`, `order-handover.tsx`. Thêm `guest-order-verification.tsx`, `order-actions.ts`, `order-document-frame.tsx`, `order-task.tsx`, `quote-document.tsx`, `ring-folio.tsx` trong cùng thư mục. |
| Personalization | Sửa `components/account/account-design-review.tsx`, `account-ring-draft.tsx`, `account-soundwave-check.tsx` và `components/orders/fingerprint-placement-check.tsx`. |
| Review và PayOS | Sửa `components/account/account-order-quote.tsx` và `order-pay-os-payment.tsx`. |
| BFF và domain | Sửa `app/api/account/orders/route.ts`, `lib/account-orders.ts`, `lib/order-gallery.test.mjs`. Thêm `lib/orders/order-action-presentation.ts`. |

## Phạm vi xác minh

Gateway với tài khoản có đơn kiểm thử, audio/hình khắc riêng tư và PayOS sandbox cần được xác minh riêng. Không thực hiện giao dịch hoặc gửi mutation production để thử giao diện. API hiện cấp thời lượng và đoạn SoundWave để kiểm tra, cùng hình khắc khi có quyền. Giao diện timeline sử dụng dữ liệu đó. Chưa có dữ liệu mẫu sóng hoặc playback được công bố trong contract placement. Ảnh chụp phục vụ QA dùng dữ liệu kiểm thử và nằm trong `coverage/orders-gallery/`.

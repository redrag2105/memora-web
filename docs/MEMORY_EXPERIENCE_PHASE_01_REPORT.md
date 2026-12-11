# Memory Experience · Phase 01

## Source

Đối chiếu `HungND` ở `4cb329cf96bf5154c6f9b8efbf5db3806efffb5b` và BE `main` ở `faa1cc5b2943161c3109ac4c525e107bf38e2773`. Thay đổi nằm trong Shared Memory, Memory Poster và scanner.

## Scanner

- Trên mobile dọc, camera ngang và 4:3 dùng khung gọn, giữ đúng aspect ratio. Camera dọc vẫn có bố cục toàn màn hình. Polygon lấy cùng bounds với video. Sweep di chuyển theo chiều cao guide.
- Phần hướng dẫn chỉ có một dòng trong lúc quét. Footer không tạo thêm hàng cho thao tác khi không có nút.
- Timeout chuẩn bị ảnh và worker là 25 giây. Timer dừng khi trình duyệt bắt đầu chờ quyền camera. Sau khi cấp quyền, camera có giới hạn riêng để bắt đầu phát. Các mốc nhận diện và ngưỡng OpenCV giữ theo baseline.
- Khi scanner mở, BFF kiểm tra quyền mỗi 30 giây bằng lượt đọc Memory được cấp quyền và khóa target từ proof. Mỗi check hoàn tất trước khi đặt lượt kế tiếp. Lỗi tạm thời được thử lại một lần sau 10 giây. BFF không đọc lại manifest hay ảnh target cho heartbeat. Khi không xác minh được, scanner dừng và dùng lượt đọc Memory thông thường để xác định trạng thái tiếp theo.

## Signature và Shared Memory

- BE cung cấp `signatureArtwork` cho single-card reads từ bản khắc đã khóa sản xuất. BFF Owner và Recipient resolve signature theo card đã xác minh, giới hạn origin và path của storage, kiểm URL ký, MIME, dung lượng, SVG và deadline. Sau khi tải asset, BFF đối chiếu quyền và asset lần nữa. Client nhận asset riêng qua BFF và chỉ render bằng ảnh blob. URL ký ở phía server.
- Cả hai dùng chung renderer. Kit fallback áp dụng khi setting tắt, thiếu asset, ảnh không hợp lệ hoặc hết hạn. Owner dùng lựa chọn signature riêng của BE. Lượt ghi giữ nguyên version template và bản nháp text/photo.
- WebAR xuất hiện trước poster. Phần bổ sung được lọc theo đúng ID của note/photo đã vào poster. Text và nhãn ảnh trong poster vẫn có bản tương đương cho screen reader. Nội dung âm thanh, video và dữ liệu đã lưu ở BE giữ nguyên.

## Kiểm tra

- Scoped ESLint, TypeScript, 564 test domain và `git diff --check`. Test BFF bao phủ signature Owner/Recipient, không lộ URL, PIN/proof, grant thu hồi, SVG có event handler, content identity và heartbeat tránh đọc storage.
- Edge với dữ liệu điều khiển kiểm camera portrait/landscape trên 320, 375, 390, 430, 768, 1280, 1440 px và mobile landscape. Kiểm mở/đóng, permission chờ hơn 25 giây, denied, retry, complete, proof hết hạn, heartbeat bất thường và che nội dung trong khi đọc lại. Owner toggle giữ version và bản nháp. Recipient kiểm default/fallback khi tắt, thiếu, hết hạn hoặc asset lỗi.
- Authenticated Gateway với card đã khóa sản xuất và camera trên nhẫn vật lý còn cần nghiệm thu. Ảnh dưới đây dùng camera canvas và nội dung thử trong trình duyệt thật.

| Màn hình | Ảnh |
| --- | --- |
| Scanner mobile 390 px | [Camera dọc](../coverage/memory-phase01/scanner-390.png) · [Camera ngang](../coverage/memory-phase01/scanner-390-wide.png) |
| Scanner lớn | [Desktop](../coverage/memory-phase01/scanner-1440.png) · [Mobile landscape](../coverage/memory-phase01/scanner-844-wide.png) |
| Signature | [Owner desktop](../coverage/memory-phase01/owner-signature-1440.png) · [Recipient mobile](../coverage/memory-phase01/mobile-memory-reveal.png) |

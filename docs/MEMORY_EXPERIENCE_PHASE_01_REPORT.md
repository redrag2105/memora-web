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
- WebAR xuất hiện trước poster. Khi mở Memory, giao diện dùng một thông báo `Opening your memory…` trong lúc đọc lại quyền. Phần bổ sung được lọc theo đúng ID của note/photo đã vào poster. Text và nhãn ảnh trong poster vẫn có bản tương đương cho screen reader. Nội dung âm thanh, video và dữ liệu đã lưu ở BE giữ nguyên.

## Kiểm tra

- ESLint phạm vi thay đổi, TypeScript, 564 test domain, `git diff --check` và `npm run build -- --webpack` đều đạt. Test BFF bao phủ signature Owner/Recipient, không lộ URL, PIN/proof, grant thu hồi, SVG có event handler, content identity và heartbeat tránh đọc storage.
- Edge với dữ liệu điều khiển kiểm camera dọc và camera ngang 4:3 trên 320, 375, 390, 430, 768, 1280, 1440 px và mobile landscape. Kiểm mở/đóng, permission chờ hơn 25 giây, denied, retry, complete, proof hết hạn, heartbeat bất thường và che nội dung trong khi đọc lại. Owner toggle phản hồi ngay khi lưu chậm, giữ version và bản nháp. Recipient kiểm fallback khi tắt, thiếu, hết hạn hoặc asset lỗi.
- Worker OpenCV thực tế đã nhận diện được target tổng hợp qua camera mô phỏng. Gateway đã xác thực với card khóa sản xuất và kiểm tra trên nhẫn vật lý còn chờ nghiệm thu.

## Ảnh chụp màn hình

[Tải ZIP gồm 24 ảnh PNG](../coverage/memory-phase01/MEMORA-Phase-01-AR-Digital-Memory-PNG.zip). Ảnh chụp từ giao diện Memora đang chạy trên Edge với API fixture và camera mô phỏng. Toàn bộ PNG đã được xem, giải mã và đối chiếu SHA-256 sau khi đóng gói. [Danh sách ảnh và kích thước](../coverage/memory-phase01/capture-manifest.json)

- `AR/` gồm 16 ảnh từ nút mở WebAR, chuẩn bị, quyền camera, quét các tỷ lệ camera, nhận diện, hoàn tất, thử lại, hết hạn và mở Memory. [Camera dọc](../coverage/memory-phase01/png/AR/04-scanner-portrait-feed-mobile.png) · [Camera ngang 4:3](../coverage/memory-phase01/png/AR/05-scanner-landscape-feed-mobile.png)
- `Digital-Memory/` gồm 8 ảnh gallery template, mẫu, editor chữ ký, poster Owner và Recipient, fallback và PIN. [Editor Owner](../coverage/memory-phase01/png/Digital-Memory/03-owner-editor-signature-desktop.png) · [Poster Recipient](../coverage/memory-phase01/png/Digital-Memory/05-recipient-revealed-mobile.png)

# Memory Lens · WebAR

## Source và phạm vi

Đối chiếu GitHub và đồng bộ checkout `HungND` bằng fast-forward tới `f4e46b590a8d7174f2af06ee54da7090698f3210` trước khi sửa. Bản này có Memory Poster dùng chung từ Digital Memory Kit. Thay đổi nằm trong Memory Recipient, scanner và luồng đọc đã cấp quyền của BFF.

## Giao diện và thao tác

| Trước | Memory Lens |
| --- | --- |
| Nút Open WebAR bên trong Shared Memory | Card màu midnight với asset nhẫn sẵn có. Nút chỉ mở được sau khi BFF xác nhận readiness. Trạng thái không sẵn sàng dùng một dòng ngắn. |
| Dialog nhỏ, nền sáng, camera và hướng dẫn xen kẽ | Scanner toàn màn hình trên điện thoại, có safe-area và hộp thoại giới hạn kích thước trên desktop. Header giữ nút đóng, footer dành chỗ cố định cho phản hồi và thao tác. |
| Khung polygon phụ thuộc khung video bao ngoài | Video và polygon dùng chung hộp theo tỉ lệ ảnh thật. Guide và sweep nằm trong vùng hiển thị và phục vụ căn chỉnh. |
| Sau match chỉ có đường quay lại | View memory dừng camera và worker, ẩn nội dung cũ, đọc lại quyền, sau đó reveal và focus vào Memory Poster hoặc nội dung đã xác minh. |

## File thay đổi

| File | Mục đích |
| --- | --- |
| [Memory scanner](../components/account/memory-ar-scanner.tsx) | Điều phối readiness, quyền camera, deadline, retry, trạng thái match và cleanup khi đóng. |
| [Lens view](../components/account/memory-lens-view.tsx), [CSS](../components/account/memory-lens.module.css) | Entry card, camera bounds, bốn góc guide, sweep, trạng thái, bố cục và reduced motion. |
| [OpenCV worker](../components/account/memory-ar.worker.ts) | Nạp runtime trực tiếp để tránh lỗi Promise module namespace của dynamic import trong trình duyệt. ORB/BFMatcher, protocol frame và ngưỡng ổn định giữ nguyên. |
| [Recipient view](../components/account/memory-recipient.tsx), [Invitation page](../app/memory/invitation/page.tsx) | Trạng thái mở Memory, poster hiện có, focus và safe-area cho scanner. |
| [Recipient BFF](../server/guest/memory-recipient.ts), [Recipient tests](../lib/memory-recipient.test.mjs) | Dùng lại view proof hợp lệ để đọc fresh Memory và kiểm tra PIN, proof sai/hết hạn, grant bị thu hồi. |

## Contract và quyền

Entry vẫn dùng `GET /api/memory/invitation?view=ar-status`. Camera chỉ bắt đầu sau khi người dùng mở scanner, BFF xác minh `GET …?view=ar-target`, ảnh giải mã được và worker báo ready. BFF dùng cookie phiên cùng `X-Memory-AR-View`, kiểm card, order, ring, key, manifest, expiry và SHA-256 trước khi trả ảnh riêng tư. Camera frames chỉ đi từ canvas sang worker trong trình duyệt.

View memory gọi `GET …?view=notes` và chuyển cùng proof trong header. BFF kiểm proof theo access session và card trước khi dùng unlock hiện tại để gọi MEMOR-014. Gateway vẫn quyết định trạng thái ACTIVE, Access Grant và PIN tại lần đọc. Proof thiếu hoặc hết hạn dùng quy trình đọc thường, có thể yêu cầu lại PIN. Kết quả nhận diện chỉ điều khiển giao diện. Ready Memory vẫn xem được qua flow chia sẻ khi scanner không khả dụng.

## Kiểm tra

- Scoped ESLint, TypeScript, `git diff --check`, suite domain 563 test và production Webpack build kèm postbuild đều qua. Build dùng trực tiếp Next CLI vì shim trên Windows gặp lỗi khi khởi động. Recipient test xác minh Memory mới qua proof hiện tại, proof sai/hết hạn, không có cookie, PIN sai và revoked grant. Matcher tests giữ ca SoundWave và bốn frame Fingerprint với dữ liệu tổng hợp.
- Chromium trên Edge kiểm các viewport 320, 375, 390, 430, 768, 1280, 1440 và mobile landscape 844×390. Kịch bản dùng camera canvas và worker điều khiển trong test để xác minh readiness, hình học, Escape và focus, denied permission, complete, expiry, timeout và retry, dừng track qua sự kiện cross-tab, delayed reveal, che dữ liệu cũ và revoked fallback.
- Worker OpenCV thật được chạy riêng trong Edge. Target tổng hợp giàu đặc trưng đi từ chuẩn bị sang camera, có corners ổn định và mở Memory qua lượt đọc mới. Mẫu vạch lặp đơn giản gửi frame được nhưng không nhận diện trong thời gian quan sát. Hai kịch bản dùng camera mô phỏng và BFF fixtures.
- Camera thật, nhẫn FP/SW thật, ánh phản chiếu kim loại và Gateway có recipient grant chưa được nghiệm thu trong phiên này. Kiểm tra trình duyệt trên ứng dụng dev cục bộ. Production build đã đóng gói. Production server yêu cầu HTTPS origin và môi trường chặn lệnh gán thử origin cho phiên smoke.

## Ảnh từ Chromium

Những ảnh dùng camera mô phỏng và dữ liệu tổng hợp. Các file nằm trong thư mục `coverage/memory-lens` cục bộ.

| Trạng thái | Ảnh |
| --- | --- |
| Open WebAR | [Mobile](../coverage/memory-lens/mobile-entry.png) |
| Scanning | [Mobile 390](../coverage/memory-lens/scanner-390.png) · [Desktop 1440](../coverage/memory-lens/scanner-1440.png) · [Landscape](../coverage/memory-lens/scanner-844.png) |
| Recognized | [Mobile](../coverage/memory-lens/mobile-recognized.png) · [Desktop](../coverage/memory-lens/desktop-recognized.png) |
| Complete | [Desktop](../coverage/memory-lens/desktop-complete.png) |
| Camera unavailable | [Mobile](../coverage/memory-lens/mobile-camera-unavailable.png) |
| Memory reveal | [Mobile](../coverage/memory-lens/mobile-memory-reveal.png) |

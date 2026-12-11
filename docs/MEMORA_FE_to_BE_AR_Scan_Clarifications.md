# MEMORA — FE → BE: Xác nhận contract Public AR Scan

- Ngày: 11/12/2026
- Phạm vi: Customer Web (desktop/laptop và mobile browser).
- Tài liệu đối chiếu: `2026-12-11_BE-to-FE_ar-scan.md`, mục 1, 2 và 4.
- Source đối chiếu: BE `dev` tại `43bc7f2`, Customer Web `HungND` tại `76eff29`.
- Mục đích: thống nhất nghiệp vụ và contract trước khi hoàn thiện FE; không yêu cầu thay đổi API nếu contract hiện tại đã đáp ứng.

## 1. Nghiệp vụ cần xác nhận

### P0 — Public Scan và Recipient Invitation

Theo handoff, public scan không yêu cầu đăng nhập. Khi `matched: true`, FE dừng vòng lặp, yêu cầu Memory PIN, sau đó gọi API lấy nội dung. Chỉ card `ACTIVE` có PIN và AR target mới được nhận diện.

FE hiện có luồng Recipient Invitation riêng: mở invitation link → OTP email → PIN nếu có → xem Memory; trong trang Memory hiện có scanner cục bộ dùng OpenCV.

**Nhờ BE/BA xác nhận:**

- Public Ring Scan là một phương thức truy cập Memory độc lập, tồn tại song song với invitation flow, hay thay thế phần AR của invitation flow hiện tại?
- Người giữ nhẫn và biết PIN có thể xem Memory mà không có Access Grant đúng không? Nếu owner thu hồi invitation của một recipient nhưng người đó vẫn có nhẫn và biết PIN, public scan có tiếp tục được phép mở Memory không?
- Card không có PIN sẽ không thể truy cập bằng public scan; luồng chia sẻ qua invitation vẫn giữ quy tắc riêng đúng không?
- Sau PIN hợp lệ, public scan được xem toàn bộ nội dung `ACTIVE` của card, theo đúng phạm vi như `GET /memory/access/{accessSessionId}`, hay có giới hạn nội dung nào khác?
- Nếu người quét không biết PIN, họ phải liên hệ owner; public scanner không có chức năng reset PIN/OTP cho người quét, đúng không?

Không đề nghị thay đổi OTP hoặc Access Grant của invitation flow trước khi thống nhất các điểm trên.

### P0 — Trải nghiệm AR sau khi nhận diện

Cập nhật sau khi BE merge `4870a98f`: response match đã có `ring` với phiên bản sản xuất, thông tin đá và placement kèm SVG đã ký khi có. Customer Web dùng contract này cho phần dựng 3D sau nhận diện. Tọa độ UV cho bề mặt trụ và số vị trí đá trong receipt vẫn quyết định mức chi tiết có thể hiển thị chính xác.

Theo [video WebAR](../public/video/webar-demo.mp4) và xác nhận của đội FE, khi nhận diện thành công, scanner chuyển cảnh và tự hiện model 3D của nhẫn, có thể xoay để xem. Digital Memory là phần riêng. Người xem nhập PIN để mở poster và nội dung riêng. Video không yêu cầu gọi API nhận diện liên tục để bám theo nhẫn sau khi đã hiện model.

Đối chiếu BE `main` tại `420789ce`: response match hiện có `scanToken`, thời hạn, `quad` và kích thước frame. API đọc sau PIN trả nội dung Memory và `arTarget` nếu có. `arTarget` gồm ảnh tham chiếu PNG và manifest nhận diện, chưa có dữ liệu để xác định model 3D của đúng nhẫn.

**Nhờ BE/BA xác nhận** nguồn dữ liệu 3D được phép trả trước PIN. Nếu FE dựng từ asset catalog, cần thông tin liên kết phiên quét với đúng phiên bản model, cấu hình nhẫn và artwork/placement được phép hiển thị. Nếu dùng model đã dựng, cần URL hoặc asset key gắn đúng phiên quét. Thông tin 3D được cấp trước PIN cần tách khỏi poster, nội dung và thông tin định danh của chủ thẻ.

## 2. Contract API cần thống nhất

### P0 — Tần suất quét và rate limit

BE commit `11f736a3` và Swagger đang deploy quy định `POST /api/v1/memory/ar-scan` có giới hạn **90 request/phút/IP**, nhịp khuyến nghị khoảng một frame/giây, tối đa một request đang xử lý. Swagger ghi `429` kèm `Retry-After` tính bằng giây. Source dùng guard chung đọc IP đã ký từ BFF và đặt timeout gọi worker 12 giây. Gateway giữ mã `503 AR_SCAN_UNAVAILABLE` khi worker không trả lời.

Khi nghiệm thu, kiểm tra ingress chuyển đúng IP, đo thời gian thực tế của một frame và xác nhận header `Retry-After` tới được Customer Web. Preview camera chạy độc lập với nhịp gửi request.

### P0 — PIN, lockout và lỗi có cấu trúc

MD ghi sai PIN trả 403. Tuy nhiên, tại BE `dev` đối chiếu, `pin-policy.ts` ném `BadRequestException` cho kết quả `invalid`; trường hợp đã khóa dùng `ForbiddenException`. DTO nhận PIN **4–6 chữ số**, không cố định 4 chữ số.

**Nhờ BE xác nhận hoặc chuẩn hóa:**

- Status và machine-readable code thực tế cho PIN sai, PIN bị khóa, PIN thay đổi/mất PIN, scan session hết hạn và unlock token không còn hợp lệ.
- Có thể trả `remainingAttempts` khi nhập sai và `lockedUntil` hoặc `retryAfterSeconds` khi khóa không? Đây là đề xuất bổ sung để UI hiển thị chính xác; không yêu cầu FE tự đếm lần nhập sai hoặc parse chuỗi tiếng Việt.
- Bộ đếm dùng chung giữa owner, invitation và public scan; quét lại không reset số lần sai đúng không?
- Khi bị khóa 15 phút, có cần quét lại sau khi hết khóa hay vẫn dùng session cũ nếu còn hiệu lực?
- Xác nhận định dạng lỗi khi unlock bị giới hạn 10 request/phút. Nếu API đã có trường `Retry-After`, gửi response mẫu.

### P0 — Thời hạn và phạm vi phiên

- `scanToken` có TTL 15 phút tính từ lúc match; `unlockToken` có TTL 900 giây tính từ lúc unlock. Nếu người dùng unlock ở phút thứ 14, quyền đọc Memory kết thúc ở phút thứ 15 kể từ match hay được thêm 15 phút kể từ unlock? Source hiện tại kiểm tra scan session trước khi kiểm tra unlock token, FE dự kiến dùng mốc hết hạn sớm hơn.
- Nếu owner đổi/xóa PIN, card chuyển trạng thái không ACTIVE hoặc bị xóa trong khi đang xem, API đọc nội dung cần trả status/code nào? Có yêu cầu kiểm tra lại quyền xem theo chu kỳ không?
- Public scan có endpoint kết thúc/revoke session hay chỉ hết hạn tự nhiên? Nếu không có, FE sẽ xóa phiên cục bộ và ẩn nội dung khi đóng trang/quét nhẫn khác; không tuyên bố đã revoke token trên BE.

### P1 — Response mẫu và hình học quad

Nhờ gửi OpenAPI hoặc response JSON thực tế (đã loại bỏ token thật) của 3 endpoint:

1. `POST /api/v1/memory/ar-scan` — match, no match, 429, 503 và frame lỗi.
2. `POST /api/v1/memory/ar-scan/{scanToken}/unlock` — đúng/sai PIN, khóa PIN, hết hạn.
3. `GET /api/v1/memory/ar-scan/{scanToken}` — nội dung thành công, thiếu/sai unlock token, card không còn ACTIVE.

Cần xác nhận envelope thực tế (`{statusCode, data, ...}` hay body trực tiếp), tên trường code/message, trường optional/null và các điểm sau:

- `quad` là 4 điểm theo thứ tự nào? Có thể có tọa độ âm/ngoài frame khi chỉ thấy một phần họa tiết không?
- `frameWidth`, `frameHeight` là kích thước JPEG FE gửi trước khi worker resize, đúng không? Khi không có target, source hiện trả `0, 0`; FE sẽ không vẽ quad ở trạng thái này.
- `confidence` có ngưỡng nghiệp vụ cho UI không? FE dự kiến tin `matched` của BE, không tự đặt threshold, không yêu cầu hai lần match hoặc hiển thị số kỹ thuật cho customer.
- Kích thước file vượt 3 MB trả 400 như MD hay có thể là 413 từ lớp upload/ingress? Xác nhận cả trường hợp ảnh không đọc được.

### P1 — Nội dung Memory và quyền truy cập asset

MD nói response sau unlock tương đương `GET /memory/access/{accessSessionId}`. Nhờ xác nhận public scan có cùng shape và quyền xem đối với:

- `items`: TEXT, IMAGE, AUDIO, VIDEO; chỉ hiển thị nội dung ACTIVE, giữ `sortOrder` và `layoutJson`.
- `template`: `kitTemplateId`, `templateVersion`, theme, `signatureVisible` và `signatureArtwork` nếu có.
- Signed URL của ảnh, audio/video, signature SVG và `arTarget`: thời hạn, origin/bucket, hỗ trợ Range cho media và cách lấy URL mới khi hết hạn.

FE sẽ tái sử dụng Memory Poster và các proxy asset riêng tư hiện có, nhưng scope xác thực public scan phải tách khỏi invitation. Không cần tạo thêm API tải asset nếu API đọc Memory hiện tại đã trả đủ dữ liệu.

## 3. Dữ liệu và môi trường nghiệm thu

### P0 — Release và fixture test end-to-end

Tại thời điểm file handoff được gửi, release ghi `PENDING` và production có **0 Memory Card chứa AR target**. Source BE `dev` đã có 3 endpoint; chưa xác nhận bản đang chạy live. Staff scan test không thay thế được public scan vì dùng permission và đối tượng khác.

**Nhờ BE cung cấp:**

- Xác nhận worker và BE đã deploy thành công; URL gateway HTTPS của môi trường QA/staging và phiên bản Swagger tương ứng.
- Ít nhất một FP và một SW test card `ACTIVE`, có PIN, có AR target, có Memory Poster/nội dung mẫu. Cung cấp ảnh target hoặc artwork dùng để quét trên laptop/điện thoại và PIN test qua kênh nội bộ an toàn.
- Nếu chưa có đơn nhẫn sản xuất, đề nghị seed fixture QA bằng đúng cấu trúc target production. Không dùng dữ liệu khách thật, không bypass PIN, không làm production nhận diện giả.
- Fixture hoặc cách tạo các trạng thái: no match; card chưa ACTIVE/không PIN/không target; PIN sai và bị khóa; hết hạn session; đổi PIN hoặc vô hiệu hóa card; có/không có template và media.
- Kịch bản kiểm tra ít nhất một nhẫn khắc thật sau khi có dữ liệu sản xuất. Quét ảnh in/ảnh màn hình chỉ xác nhận tích hợp cơ bản, không thay cho nghiệm thu nhẫn vật lý.

### P1 — Phạm vi tìm kiếm target và chất lượng

Plan BE và source `dev` đang lấy tối đa 200 target gần đây từ các card đủ điều kiện. Nhờ xác nhận đây là giới hạn tạm thời cho demo hay contract production. Nếu có hơn 200 card, một card hợp lệ nhưng ngoài tập tìm kiếm sẽ được nhận diện bằng cách nào? FE không thể tự phân biệt không match do ánh sáng, họa tiết, thiếu target hay target nằm ngoài tập tìm kiếm.

Nếu có hướng dẫn chính thức về góc quét, khoảng cách, độ rõ và chất lượng target FP/SW, nhờ gửi để FE dùng đúng hướng dẫn ngắn trên camera UI. Không tự đặt thông số nếu chưa được kiểm chứng.

## 4. Privacy và triển khai Web

### P0 — Xử lý camera frame và log

Handoff xác nhận frame gửi server và không lưu. Nhờ BE/infra xác nhận phạm vi cam kết này bao gồm gateway, service, worker, queue/cache, APM/request-body logging và error tracing; không ghi raw frame, PIN, `scanToken`, `unlockToken` hoặc signed asset URL vào log.

Các endpoint BE dùng `scanToken` trong path; kiểm tra redaction ở access log và tracing. FE dự kiến giữ token trong BFF/phiên ngắn hạn, không đặt raw token vào URL browser, analytics hay localStorage.

Nhờ xác nhận privacy notice/consent hiện hành có bao gồm việc gửi khung hình camera lên server để nhận diện họa tiết FP/SW không. FE sẽ hiển thị thông báo ngắn trước khi xin camera permission, không tiếp tục dùng nội dung cũ kiểu “chỉ xử lý trên thiết bị”.

## 5. Phần FE tự thực hiện, không yêu cầu BE sửa

- UI responsive cho laptop/web mobile, reuse Memory Lens design system, hỗ trợ camera trước/sau hoặc chọn webcam khi có nhiều thiết bị.
- Camera chỉ mở theo thao tác người dùng; giữ đúng tỷ lệ video và quad khi resize/xoay màn hình, kể cả camera mirror/letterbox.
- Hủy vòng lặp và giải phóng camera khi match, đóng trang, đổi camera hoặc rời tab; không gửi frame chồng request; hiển thị lỗi và retry đúng trạng thái.
- PIN form 4–6 chữ số, dùng trạng thái khóa/thời hạn do BE xác nhận; không tự suy ra số lần còn lại.
- Memory Poster và nội dung chỉ render sau unlock + GET thành công; xử lý session hết hạn và asset access an toàn; giữ nguyên style Customer Web.
- Route public dự kiến `/memory/scan` là đề xuất FE, không phải requirement BE. Vị trí navigation và bố cục cuối cùng sẽ thống nhất ở FE/BA sau khi chốt nghiệp vụ ở mục 1.
- Giữ `/demo/webar` là QA fixture tách biệt, không thay thế public scanner dùng API thật. Không tích hợp staff scan vào Customer Web.

## 6. Các điểm cần BE phản hồi trước khi nghiệm thu

- [ ] Chốt public scan/recipient invitation và phạm vi quyền xem sau PIN.
- [ ] Chốt contract model 3D cho đúng nhẫn sau khi match và trước PIN. Memory Poster mở sau khi unlock.
- [ ] Kiểm thử `Retry-After` và IP forwarding qua BFF trên môi trường QA.
- [ ] Xác nhận PIN/error contract, session TTL và quyền truy cập asset.
- [ ] Xác nhận privacy/log redaction.
- [ ] Cung cấp gateway QA, fixture FP/SW và PIN test; xác nhận release.

Không phải tất cả đề xuất trên đều cần thêm API. FE có thể bắt đầu phần camera, UI và client adapter theo contract hiện có; các điểm P0 cần được chốt trước khi tích hợp hoàn chỉnh và nghiệm thu production.

## Nguồn đối chiếu

- Handoff: `2026-12-11_BE-to-FE_ar-scan.md`, §§1–2, 4.
- [BE controller public scan](https://github.com/MaiNhanKiet/memora-backend/blob/43bc7f2db486bf3efa89b2ba10188ad95e89974f/apps/api-gateway/src/modules/memory/ar-scan/controllers/memory-ar-scan.controller.ts)
- [BE AR scan use cases](https://github.com/MaiNhanKiet/memora-backend/blob/43bc7f2db486bf3efa89b2ba10188ad95e89974f/apps/experience-service/src/modules/memory/ar-scan/application/ar-scan.use-cases.ts)
- [BE PIN policy](https://github.com/MaiNhanKiet/memora-backend/blob/43bc7f2db486bf3efa89b2ba10188ad95e89974f/apps/experience-service/src/modules/memory/cards/application/pin-policy.ts)
- [BE session/unlock scope](https://github.com/MaiNhanKiet/memora-backend/blob/43bc7f2db486bf3efa89b2ba10188ad95e89974f/apps/experience-service/src/modules/memory/shared/pin-unlock/application/memory-pin-unlock.service.ts)
- [BE AR scan plan](https://github.com/MaiNhanKiet/memora-backend/blob/43bc7f2db486bf3efa89b2ba10188ad95e89974f/docs/plans/active/ar-scan-test.md)
- [FE recipient flow](https://github.com/redrag2105/memora-web/blob/76eff29ae9894ce1ed1119dd8bce7f27d3dbebdc/components/account/memory-recipient.tsx)
- [FE trusted client IP](https://github.com/redrag2105/memora-web/blob/76eff29ae9894ce1ed1119dd8bce7f27d3dbebdc/server/trusted-client-ip.ts)

Ghi chú: Các phát hiện dựa trên handoff và snapshot source nêu trên; chưa kiểm thử live public API hoặc nhẫn vật lý. Những điểm được đánh dấu đề xuất là phương án FE, không phải quy định BE đã duyệt.

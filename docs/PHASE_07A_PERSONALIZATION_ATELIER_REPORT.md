# Phase 07A · Personalization Atelier

## 1. Source đối chiếu

- FE baseline được review `787dbc4`. Checkout lúc bắt đầu `c46fc4f`. HEAD khi kiểm tra `fbc0934854492e61fc913461fc02ba3caebd383f` trên `HungND`. Thay đổi Phase 07A nằm trong working tree.
- BE review baseline `f1fe1ea47079dd319ee830a5bf85cf2cef32f62c`. Kiểm lại `main` tại `7bf4c9a329a961f92cdffbc9a79ea85a310be47a`. `git ls-remote` xác nhận cả hai nhánh GitHub trùng checkout. Commit BE mới cập nhật Catalog engraving anchor. Triển khai trong Memora Web và BFF.

## 2. Màn hình trước và sau

| Màn hình | Trước | Hiện tại |
| --- | --- | --- |
| Order Overview | Upload bên trong chi tiết đơn | CTA mở Audio Studio theo từng scope. Fingerprint hướng dẫn đến cửa hàng khi đơn đủ điều kiện và chưa có nguồn. |
| Audio Studio | Chọn file và tham số trong đơn | Workspace riêng với chọn file, drag and drop, thu âm, waveform, nghe ba giây, upload và processing. |
| SoundWave engraving | Disclosure kiểm tra và lưu tham số | Điểm vào theo Ring Item Version. Waveform từ audio được cấp quyền, lựa chọn style và một hành động lưu. |
| SoundWave recovery | Trường nhập đoạn mới | Timeline dùng chung, có nghe thử khi BE cấp audio và theo dõi trạng thái xử lý. |
| Fingerprint Atelier | Kiểm tra vị trí và chọn bản artwork | Crop và frame tại chỗ, tải bản crop thật, xác nhận artwork rồi mới chỉnh placement. |
| Ring Folio | Các panel theo version và trạng thái | Review riêng cho bản đã lưu, artwork đúng version/hash, playback theo yêu cầu và các action review hiện có. |

## 3–5. API integration matrix

Các đường dẫn Gateway dưới đây nằm dưới `/api/v1`. Các đường dẫn BFF phục vụ cùng origin với Memora Web.

| Khả năng | Gateway | BFF và thay đổi |
| --- | --- | --- |
| Upload eligibility | `GET /orders/:orderId`, `/items/:ringId`, `/consents`, `/payments`, `/personalization-sources`, `GET /me` | Thêm GET vào `/api/account/orders/soundwave` để lấy scope và current version được phép. |
| Upload recording | `POST /orders/:orderId/soundwave/uploads/initiate`, `POST .../complete`, signed storage PUT | Tái sử dụng POST SoundWave. Gửi `UPLOAD` hoặc `IN_APP_RECORDING`, giữ checksum, ticket, expiry và xác nhận source. |
| Theo dõi processing | `GET /personalization-sources/:sourceId/processing` | Tái sử dụng `/api/account/orders?order=…&processing=…&processingVersion=…`. |
| SoundWave recording và style | `GET /personalization-sources/:sourceId/wavecode`, `GET /personalization/soundwave/styles` | BFF placement/recovery trả raw audio có chữ ký cho scope hợp lệ. Design Review lấy audio theo yêu cầu. Catalog style đi qua `/api/engraving-examples/soundwave?view=styles`. |
| SoundWave recovery | `POST /personalization-sources/:sourceId/segment` | Tái sử dụng GET/POST `/api/account/orders/soundwave-recovery` và đọc lại source sau mutation. |
| Fingerprint artwork | `GET /personalization-sources/:sourceId/artwork`, `POST .../crops`, `POST .../accept`, `GET /personalization/fingerprint/frames` | Tái sử dụng `/api/account/orders/fingerprint-artwork`. Thêm base preview có chữ ký cho crop được phép. Confirm giữ version và timestamp. |
| Ring placement | `GET` và `PUT /orders/:orderId/items/:ringId/placement`, `POST .../placement/validate` | Tái sử dụng GET/POST/PUT `/api/account/orders/placement-check`. Bổ sung bản xem trước sau khi read-back khớp. |
| Review và revision | `POST .../customer-approvals`, `POST .../submit-review`, `POST .../design-confirmation`, POST/DELETE `.../versions/draft`, `POST /personalization-sources/:sourceId/wavecode/accept` | Tái sử dụng `/api/account/orders/design-review`. Bổ sung settings từ placement và playback khi có bằng chứng scope hợp lệ. |
| Try on ring | `POST .../placement/preview` được đề xuất | Controller tại HEAD chưa có route này. FE giữ flow save đã validate và preview 2D của bản đã lưu. |

### DTO, quyền và hiệu ứng ghi

| Nhóm | Request → Response | Phạm vi và hiệu ứng | Kiểm tra |
| --- | --- | --- | --- |
| SW workspace | Order/ring → scope ring ID, item number và current version | Owner, P1 và active consent đúng source plan. Chỉ đọc. | Domain và browser fixture. |
| SW upload | MIME, duration, size, SHA-256, origin → signed PUT và expiry. Upload ID và segment start → source status. | BFF dùng ticket theo owner, order, consent và ring versions. Complete có thể gắn source vào eligible rings. | Domain và browser fixture. |
| Processing | Source ID do BFF resolve → trạng thái và timestamps | Owner và đúng ring/source/version. Chỉ đọc. | Browser fixture với PROCESSING → READY. |
| Wavecode | Source được ủy quyền → duration, style, segment và optional signed media | BFF kiểm package, owner, consent, source, version. Playback chỉ đọc. | Domain cho signed audio, browser fixture cho GET, decode và playback. |
| Recovery | Segment start và BFF revision → source status | Chỉ scope riêng đang lỗi và còn quyền resegment. Ghi cấp source. | Domain fixture. |
| FP artwork | Authorized source → versions và signed previews. Shape/offset/zoom → crop version. Version ID và timestamp → accepted artwork. | Crop sinh version mới khi bấm Preview crop. Accept khóa artwork theo quyền của source. | Domain và browser fixture. |
| Placement | GET trả constraints, selected settings và signed stored SVG. Validate dùng ring context và coordinates hoặc segment/style. PUT thêm expected version. | Validate chỉ đọc. PUT ghi placement của version hiện tại, BFF xác minh qua read-back. | Domain và browser fixture. |
| Review | Version và placement hash → authoritative transition. Draft dùng expected version. | Approve/submit, draft/discard và confirm thực hiện theo từng quyền và stage của BE. | Domain fixture. |

Gateway thật trả HTTP 200 cho catalog styles và frames. Các route protected cần test account được cấp quyền. Fixture Chromium là dữ liệu QA tổng hợp.

## 6. API gap và giới hạn

- [RingItemVersionSummary](../../memora-backend/proto/commerce/v1/ordering.proto#L656) có snapshot cấu hình thương mại. Contract đã đối chiếu chưa có định danh GLB bất biến gắn với Ring Item Version, hash của model và mapping hình học tương ứng để dựng bản sản xuất 3D. Placement GET có SVG đã lưu và placement hash. Atelier hiển thị SVG do BE tạo khi khớp order, ring, version và hash. Preview 3D cần BE công bố bộ asset/version/mapping chính thức trước khi tích hợp.
- Controller hiện cung cấp validate và save, còn GET cung cấp PV-01 cho placement đã lưu. API Try on ring được đề xuất chưa có ở HEAD. State editable và saved đã tách. Khi có contract candidate, thêm snapshot previewed được ràng buộc với config/version/source và chỉ cập nhật sau khi renderer áp asset thành công. Crop FP trong trình duyệt là bản xem bố cục cục bộ. Bản xác nhận đến từ kết quả render crop của BE.
- Cần kiểm tra trên storage thật rằng signed GET cho phép CORS từ storefront và trả `Cache-Control: private, no-store` cho media. Khi audio hoặc artwork hết hạn, UI báo trạng thái và cho đọc lại thông qua BFF. Audio vắng mặt vẫn cho dùng đoạn đã lưu nếu quyền và metadata còn hợp lệ.
- BE không công bố pending upload chưa bind trong source list. Nếu mất phản hồi initiate trước khi nhận ticket, bước khôi phục khả dụng là kiểm tra lại đơn. Muốn phục hồi chính xác cần endpoint tra cứu pending ticket theo idempotency key. Recovery đổi segment ở cấp source với liên kết SHARED tiếp tục bị chặn bởi BFF.
- BE mô tả cùng DRAFT có thể last-write-wins. BFF revision phát hiện snapshot cũ trước gửi và đối chiếu lại sau write. Atomic compare-and-set cần ở BE nếu muốn ngăn toàn bộ race cùng version. [BE handoff](BE_PERSONALIZATION_ATELIER_HANDOFF.md)

## 7. Business rules đã đối chiếu

- Intake SoundWave yêu cầu customer đã đăng nhập, đơn thuộc customer, `DESIGN_IN_PROGRESS`, P1 đã thanh toán, consent còn hiệu lực và đúng toàn bộ scope. Mỗi ring/version được đối chiếu lại trước initiate và complete.
- WAV/MP3/M4A/AAC phải khớp container và MIME. Giới hạn 10 MiB, 3–30 giây. `segmentStartMs` là số nguyên trong khoảng từ 0 đến `durationMs - 3000`. Thu âm qua MediaRecorder được mã hóa PCM WAV trước khi tính checksum.
- Fingerprint capture thuộc quy trình tại cửa hàng. Crop yêu cầu artwork sẵn sàng và quyền chỉnh sửa. Confirm khớp artwork version và thời điểm tạo. Save placement yêu cầu artwork đã xác nhận.
- BFF kiểm package, order/ring/version, consent, source, constraints và revision trước khi ghi. Lưu chỉ xác nhận khi receipt khớp dữ liệu đã chọn. Customer Review và Confirm dùng các guard version, Manager approval và quota đã có.
- Audio tải trực tiếp bằng link có chữ ký trong bộ nhớ. BFF kiểm origin, prefix theo order/source, chữ ký và TTL. Response BFF và audio fetch dùng no-store. Artwork signed đi trực tiếp đến storage qua ảnh có `no-referrer`, ngoài cache ảnh dùng chung của ứng dụng.

## 8. Navigation

Orders → Order Overview → Audio Studio → Processing → SoundWave engraving → Ring Folio / Review saved engraving. Fingerprint đi từ Order Overview hoặc Ring Folio, qua capture tại cửa hàng, artwork, placement và Review. Các workspace dùng `/orders/:orderId/personalize` với query được kiểm tra. Link Review trả đúng Ring Folio và mở phần review. Return query chỉ chấp nhận đường dẫn cùng ứng dụng với order/ring khớp.

## 9. Save, dirty và recovery

File, capture hoặc chỉnh sửa chưa xác nhận kích hoạt bảo vệ khi rời workspace. Placement có Stay, Discard và Save and leave khi quyền ghi còn hiệu lực. Save chạy validate rồi ghi và đọc receipt. Conflict giữ dữ liệu đang nhập, ẩn preview cũ và yêu cầu kiểm tra bản mới trước khi sửa tiếp. Upload giữ file và ticket trong tab để retry khi hợp lệ. BFF kiểm source đã bind khi replay complete và khi quay lại Audio Studio. Processing tiếp tục theo trạng thái BE thay vì mở file picker lần nữa. Poll theo backoff, dừng ở trạng thái cuối và khi workspace unmount.

## 10. Shared và Separate

BE xác định source plan, scope consent và một hay hai ring. SHARED upload một lần. Sau khi source READY, mỗi ring có riêng segment, style, placement, version và review. Confirm artwork FP dùng chung hiển thị cảnh báo hai ring. SEPARATE cấp scope và ticket riêng. Các editor gắn với order, ring và version cụ thể.

## 11–12. Component, motion và hiệu năng

Audio Studio, SW edit và FP placement dùng `PersonalizationWorkspace`, shared Button, Skeleton, StorefrontLink và AlertDialog. Upload, recording, edit, review và recovery tái sử dụng `SoundwaveTimeline`. `SavedEngravingPreview` dùng lại stage 2D và quản lý asset hết hạn. GSAP scope theo workspace, reveal 250 ms, tôn trọng reduced motion. Audio decode theo asset, peaks được memo hóa, playhead cập nhật DOM theo frame. MediaRecorder, track, AudioContext, timer và request có cleanup.

Ba file hiện hữu vượt 400 dòng là `app/api/account/orders/route.ts`, `lib/account-orders.ts` và `lib/account-placement-check.test.mjs`. Chúng giữ cấu trúc sẵn có và chỉ thay đổi projection/schema hoặc test của contract liên quan. Tách các module này sẽ mở rộng phạm vi Phase 07A.

## 13–14. Kiểm tra tự động và runtime

- Scoped ESLint, `npx tsc --noEmit`, `npm test` với `NODE_OPTIONS=--experimental-strip-types` trên Node 22.17, và `git diff --check` đều qua. Suite domain có 535 test. Các checks mới bao gồm origin, shared/separate scope và signed audio theo order/source/TTL.
- Chromium với controlled BFF và storage chạy bốn kịch bản. SW upload chọn cuối waveform bằng phím End, nghe/tạm dừng, gửi `UPLOAD` và thấy processing chuyển READY. Đã mở Atelier từ processing, dùng Back/Forward và mở lại Audio Studio để xác minh một lần initiate. SW record thử permission denied, ghi quá ngắn, pause/resume và một bản đủ dài, kiểm track đã đóng và WAV gửi `IN_APP_RECORDING`.
- SW edit xác minh đổi đoạn và style không gửi write, lỗi validate chặn PUT, Stay giữ lựa chọn, save thành công ở lại Atelier, SVG đã lưu tải được và reload lấy lại settings.
- FP xác minh chọn frame cục bộ không gọi crop, bấm Preview crop sinh đúng một version, confirm đúng bản, chỉnh size trên CYLINDER, save, ảnh signed và reload. Cả hai editor kiểm link Review trỏ đúng ring và hash của phần review.
- Đã xem ảnh trực tiếp và kiểm tra overflow ngang tại 1920, 1440, 1366, 1280, 768, 430, 390, 360 và 320 px với reduced motion. Bản mobile đặt stage trước controls. Waveform giữ được mốc đoạn chọn và thao tác phím. Fingerprint đã xác nhận hiển thị artwork gọn để placement dễ tiếp cận.
- Studio renderer không thay đổi trong Phase 07A. Bộ strict asset audit trước đó nằm trong báo cáo Phase 03.4.

## 15. Acceptance còn mở

- Thiếu tài khoản và test order được cấp quyền để xác minh upload, processing, recovery, storage CORS, signed asset thật, nộp Manager review và customer confirmation trên Gateway triển khai.
- Cần nghiệm thu thiết bị thật cho microphone, iOS/Safari, capture fingerprint tại cửa hàng và tác động của mất quyền giữa phiên. Bộ test domain và Chromium kiểm tra các nhánh có fixture.
- Cần thêm E2E dùng order hai nhẫn trên BE thật cho SHARED và SEPARATE, shared-ring đã submit một bên, revision đồng thời, và vòng quote/production lock. 3D production cần contract asset ở mục 6.

## 16. Ảnh giao diện

Ảnh và fixture cục bộ được giữ trong `coverage/phase07a`, dùng tone thử và hình tổng hợp cho QA.

| Màn hình | Desktop | Mobile |
| --- | --- | --- |
| Audio Studio · upload | [1440 px](../coverage/phase07a/upload-1440.png) | [390 px](../coverage/phase07a/upload-390.png) |
| Audio Studio · ghi âm | [1440 px](../coverage/phase07a/record-1440.png) | [390 px](../coverage/phase07a/record-390.png) |
| SoundWave Atelier | [1440 px](../coverage/phase07a/soundwave-1440.png) | [390 px](../coverage/phase07a/soundwave-390.png) |
| Fingerprint Atelier | [1440 px](../coverage/phase07a/fingerprint-1440.png) | [390 px](../coverage/phase07a/fingerprint-390.png), [placement](../coverage/phase07a/fingerprint-placement-390.png) |

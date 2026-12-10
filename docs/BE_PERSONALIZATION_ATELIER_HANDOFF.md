# Personalization Atelier · BE handoff

## Contract đã kiểm tra

BE `main` tại `7bf4c9a329a961f92cdffbc9a79ea85a310be47a`. Commit mới sau bản review `f1fe1ea` bổ sung cách Catalog đọc engraving anchor từ GLB spec của template hiện hành. Placement controller vẫn có GET, validate POST và save PUT. GET trả signed SVG của **placement đã lưu** với `ringItemVersionId` và `placementHash`. Khi consent bị thu hồi hoặc file thiếu, BE vẫn có thể trả placement cùng lý do preview chưa khả dụng. [Placement controller](../../memora-backend/apps/api-gateway/src/modules/personalization/placement/controllers/placement.controller.ts) · [Placement contract](../../memora-backend/apps/api-gateway/src/modules/personalization/placement/docs/placement.swagger.ts)

## 1. Try on ring

**Thiếu API tạo artwork tạm theo Ring Item Version.** Route được đề xuất trong brief là `POST /api/v1/orders/:orderId/items/:ringItemId/placement/preview`. FE giữ flow validate và save hiện hành cho đến khi có contract thực tế.

| Cần chốt | Contract đề xuất để review |
| --- | --- |
| Request | `expectedVersionId`, `segmentStartMs` và `waveStyle` cho SoundWave. BE resolve source từ phiên và Ring Item. |
| Response | Định danh preview, order/ring/version, binding với source và cấu hình đã render, mapping version và signed SVG/PNG kèm expiry. BFF có thể xác minh internal bindings trước khi trả payload rút gọn. |
| Authorization | Owner hiện tại, consent đúng scope, đúng package và source READY. Kiểm version/ring cùng quyền tạo candidate. |
| Semantics | Tạo file tạm qua renderer BE. Không ghi placement, version, source settings, approval, trạng thái đơn hay revision quota. Công bố rate limit, TTL và cách phân biệt expired, version changed, invalid input, not allowed và render failure. |
| Save | Giữ scope validation và authoritative read-back. Nếu BE cho reuse candidate thì công bố trường request và cơ chế xác minh binding. |

FE sẽ chỉ gửi request khi khách bấm Try on ring. Kết quả phải khớp lựa chọn hiện tại, version, source và mapping. Preview chỉ sẵn sàng sau khi asset được xác minh và áp dụng thành công lên đúng surface. Bước Review tiếp tục lấy nội dung đã lưu từ GET placement.

## 2. Snapshot model và mapping

Ring Item Version hiện cho FE thông tin variant/material/gemstone/size đã lưu. Để tái sử dụng Studio PBR với artwork thật, cần BE công bố tham chiếu immutable theo đúng version, gồm GLB ID hoặc URL và content hash, asset/mapping revision, surface ID và phép chiếu artwork sang UV. Với FP cần thông tin hệ tọa độ, units, hướng và origin cho PLANE/CYLINDER, đồng thời chỉ rõ asset trả về là mask nguyên bản hay đã áp placement transform. Điều này tránh áp lệch hoặc áp placement hai lần. Catalog anchor mới vẫn là dữ liệu của template hiện hành. [Ring Item Version contract](../../memora-backend/proto/commerce/v1/ordering.proto#L656)

## 3. Reconciliation và concurrency

- `expectedVersionId` bảo vệ khi current version đổi. Tài liệu BE mô tả hai tab cùng lưu một DRAFT là last-write-wins. HMAC revision của BFF phát hiện snapshot đã đổi trước write nhưng cần atomic compare-and-set tại BE để chặn hai write cùng vượt qua precheck. Đề xuất expected placement revision/hash với conflict có thể đọc lại.
- Unbound PENDING upload không hiện trong source list. Cần cách tra cứu hoặc cấp lại ticket theo khóa idempotency khi mất response của initiate. Khi complete timeout và ticket còn trong tab, BFF kiểm source đã gắn đúng scope trước khi complete lại.
- Recovery source đang giới hạn ở recording riêng bị lỗi. Cần contract rõ phạm vi và trạng thái được phép nếu muốn hỗ trợ resegment cùng nguồn SHARED mà vẫn bảo toàn từng ring version.

## 4. Môi trường nghiệm thu

Cần test order đã xác nhận P1 và consent cho SW/FP, SHARED/SEPARATE và current revision để kiểm CORS, TTL và header `Cache-Control: private, no-store` của signed media. Cùng đợt nghiệm thu kiểm Preview khi API sẵn sàng, placement read-back, Manager review, Customer Confirm, revoked consent và hai tab đồng thời. Chạy bằng dữ liệu QA, không tạo đơn hay thanh toán thật.

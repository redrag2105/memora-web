# Memora · Gemstone 3D Refinement

Ngày 10/12/2026. Thực hiện Phase 01.1 và Phase 02 trên nhánh `HungND`, từ `cb77cab49d522ea7838113286eee703150726c6e`.

## Tái hiện và nguyên nhân

Mẫu Memora Bypass Ring – Soundwave Edition (`BYPASS_001_SW`, ID `41274f34-cbce-4ae4-8adc-c1ea0b67bf48`), Yellow Gold 18K, variant `52ada25b-7ffc-4656-827a-8f14452783c6`, size 12, NONE. Chọn Blue Sapphire Oval 0.70ct (Standard, option `55eeda3d-9690-45ab-a2d6-465264868210`) tại Position 1. Gateway trả HTTP 200 với giá nhẫn 7.200.000 VND, đá 6.800.000 VND và tổng 14.000.000 VND. Studio giữ lựa chọn nhưng bản gốc báo preview unavailable. So sánh trên WebGL với cùng GLB và camera mặc định cho thấy vùng Canvas có 0 pixel xanh theo ngưỡng kiểm thử ở bản gốc và 284 pixel sau khi sửa.

Raw Gateway và kết quả parse đều có `shape=OVAL`, `color=ROYAL_BLUE`, `dimensionLengthMm=6`, `dimensionWidthMm=4`. Hai tùy chọn Standard tròn ghi nhận màu `E` và `D`, kích thước 5,1×5,1 mm và 5×5 mm. Natural Diamond Certified option `c6d8dff2-a6e0-4244-9da2-0e5554d42732` có `ROUND`, `F`, 5,1×5,1 mm. Preview Certified dùng appearance cấp option vì API availability cấp đơn vị công bố danh tính, chứng thư và giá, không cấp appearance riêng. Các trường raw khớp contract FE nên không thay parser appearance.

Gateway `/catalog/templates/{templateId}/3d-assets` ánh xạ đúng slot sang node. Mapping của cả năm asset là `1.0`. SHA-256 của Bypass là `62167744306e9bffda6a6921e6e9885b71df1862ce775734807047d8271b8af3`. Trong cả năm binary GLB thực tế, node từ API nằm dưới `RING_ROOT → GEM_GROUP_MAIN`, có role `gem_slot` và convention `round_brilliant`, đúng một mesh `GEMSTONE_…` và một `GEM_SETTING_…`. Mesh đá có vật liệu truyền sáng `MAT_GEMSTONE_CLEAR`, chấu dùng `MAT_SILVER_POLISHED`. Bản gốc bind đúng node rồi bỏ qua khi tính footprint.

| GLB công khai | Slot và node | Metadata đường kính (mm) | Bản gốc → Sau sửa |
| --- | --- | --- | --- |
| `BAR_001_SW.glb` | 1 · `GEM_SLOT_MAIN_LEFT` | Gốc 1,7. Danh sách 1,3 đến 1,8. | Scaled → Scaled |
| `BAR_001_SW.glb` | 2 · `GEM_SLOT_MAIN_LEFT_2` | Gốc 1,3. Danh sách 1,3 đến 1,5. | Scaled → Scaled |
| `BYPASS_001_SW.glb` | 1 · `GEM_SLOT_MAIN_RIGHT` | Chỉ có `memora_gem_diameter_mm=1.8`. | Unavailable → Scaled |
| `SIGNET_001_FP.glb` | 1 · `GEM_SLOT_MAIN_LEFT` | Chỉ có `memora_gem_diameter_mm=1.5`. | Unavailable → Scaled |
| `SIGNET_002_FP.glb` | 1 · `GEM_SLOT_MAIN_LEFT` | Gốc 3,3. `memora_allowed_diameters_mm="2.4-3.5"`. | Unavailable → Scaled |
| `SIGNET_003_FP.glb` | 1 · `GEM_SLOT_MAIN_LEFT`, 2 · `GEM_SLOT_MAIN_RIGHT` | Gốc 1,8. Danh sách chỉ có 1,8. | Scaled → Scaled |

## Thay đổi

- Renderer đọc đúng ba định dạng đã tìm thấy trong GLB. Asset chỉ công bố đường kính gốc dùng đúng đường kính đó, không phóng to seat. Asset công bố dải clamp theo cận được cấp. Danh sách giá trị riêng giữ cơ chế chọn giá trị gần nhất. Khi có nhiều đá, footprint mỗi slot vẫn bị giới hạn bởi seat gốc. Oval vẫn giữ tỷ lệ trên XZ cục bộ. Chrome hiển thị cảnh báo `Preview scaled to fit` khi kích thước Preview khác Catalog.
- Stage phân biệt metadata đang tải, đã xác minh rỗng, thiếu, lỗi hoặc chỉ hợp lệ ở một số slot. Metadata tải lại chỉ được dùng với đúng URL và phiên bản mapping. BFF giữ mảng `gemstoneAnchors` và bổ sung metadata trạng thái cho Studio. Tên node và slot phải khớp duy nhất. Giao diện development có mã chẩn đoán theo slot. Khách hàng thấy trạng thái preview ngắn gọn và nút Retry 3D preview khi model lỗi.
- Trạng thái render gắn với nhẫn, model, mapping và lựa chọn hiện tại. Khi đổi hoặc tháo đá, Studio trả lại scale, vật liệu và visibility ban đầu rồi giải phóng đúng material clone. Scene, texture và geometry dùng chung được tái sử dụng. Chọn đá không tái tạo Canvas hay tải lại GLB.
- Phase 01.1 đưa Review, Continue và Resume lên CTA chính trong Claim Payment khi có khoản thanh toán hợp lệ. Refresh và Cancel giữ cấp phụ. Evidence, chấp nhận quote, gửi thiết kế duyệt và gửi yêu cầu hủy dùng pending presentation từ Button. Kiểm tra các consumer của Radix Slot không tìm thấy Link dùng đồng thời `asChild` với `disabled` hoặc `pending`. Quyền thao tác, snapshot, quote và contract thanh toán giữ nguyên.

## Bằng chứng

| So sánh Bypass, cùng Sapphire và GLB | Trước | Sau |
| --- | --- | --- |
| Desktop 1440px | [Preview unavailable](../coverage/phase02/phase02-before-bypass-sapphire-1440.png) | [Đá hiển thị](../coverage/phase02/phase02-after-bypass-sapphire-1440.png) |
| Mobile 390px | [Preview unavailable](../coverage/phase02/phase02-before-bypass-sapphire-390.png) | [Đá hiển thị](../coverage/phase02/phase02-after-bypass-sapphire-390.png) |

[Bar hai slot](../coverage/phase02/phase02-after-bar-multi-1440.png) · [Bar Standard + Certified](../coverage/phase02/phase02-after-bar-certified-1440.png) · [Claim Payment pending](../coverage/phase02/claim-account-pending-390.png) · [Đối chiếu binary](../coverage/phase02/asset-audit.json)

- Kiểm tra năm binary thật bằng GLTFLoader. Bản gốc bỏ ba vị trí. Bản sửa render đủ bảy vị trí, gắn đúng màu, hiển thị chấu, thay vật liệu riêng theo scene và hoàn nguyên khi tháo đá. File binary và bằng chứng QA chỉ nằm trong thư mục cục bộ được Git bỏ qua.
- Chromium với dữ liệu Gateway thật và kết nối CDN trực tiếp xác nhận Bypass, Signet Classic và Bar. Đã đổi và tháo đá, thay một vị trí của Bar bằng Certified và kiểm tra đổi qua lại giữa hai nhẫn cùng mẫu lẫn khác mẫu. Hai nhẫn giữ lựa chọn riêng. Ảnh so sánh baseline dùng DevTools cấp chính xác bytes GLB đã tải từ CDN cho Chrome trong sandbox. Bài kiểm tra Retry chủ động trả 503 cho lần tải đầu rồi cấp lại binary thật. [Bypass trực tiếp](../coverage/phase02/phase02-live-bypass-sapphire-390.png) · [Signet Classic trực tiếp](../coverage/phase02/phase02-live-classic-sapphire-390.png)
- Edit Design khôi phục đồng thời hai viên từ draft kiểm thử cùng GLB và Catalog thật. Đổi sang vật liệu không tương thích làm cả hai preview cũ biến mất. [Edit Design sau khôi phục](../coverage/phase02/phase02-edit-restored-1440.png)
- Chromium ở 1440px và 390px giữ đúng Sapphire sau khi quay lại bước Material, trở về Gemstone và đổi liên tiếp giữa Sapphire với Lab-Grown Diamond. Zoom và xoay bằng phím mũi tên thay đổi khung hình 3D, caption vẫn khớp lựa chọn cuối. Slot bắt buộc được kiểm qua test nghiệp vụ vì hai slot trên Bar đều là tùy chọn.
- Fixture Claim Payment trên Account và Guest xác nhận Continue/Resume là primary, Refresh là tertiary, kích thước nút ổn định khi chờ, chỉ gửi một POST theo đúng snapshot và có thể đọc lại trạng thái sau 503. [Guest pending](../coverage/phase02/claim-guest-pending-390.png)
- Scoped ESLint, TypeScript, 487 test và production build với Webpack đều qua. Bộ test bao gồm dữ liệu appearance thiếu, hình/màu chưa hỗ trợ, các định dạng seat, mapping mơ hồ, mesh bị thiếu, parent ẩn, vật liệu không hỗ trợ và cleanup nhiều slot. Điều kiện slot bắt buộc, Cart/Design Code và giá Certified được kiểm bằng bộ test hiện có. Lượt này chỉ đọc Catalog và giá thật. Gateway ghi đơn, thanh toán PayOS thật và độ vừa khi sản xuất vẫn cần dữ liệu nghiệm thu được cấp.

## Mã nguồn

- Catalog và kiểm tra seat nằm ở `lib/catalog/gemstone-preview.ts`, `public-catalog.ts`, `studio-retail.ts`.
- Binding, lifecycle và phản hồi preview nằm ở `components/3d/studio-gemstone-model.ts`, `components/collection/public-ring-canvas.tsx`, `components/shop/designer/editorial/studio-product-stage.tsx` và `components/showcase/ring-canvas-error-boundary.tsx`.
- Các tệp UI trong `components/account/` gồm `claim-payment.tsx`, `account-claim-detail.tsx`, `account-claim-evidence.tsx`, `account-claim-quote-acceptance.tsx`, `account-order-quote.tsx`, `account-design-review.tsx` và `order-cancellation-request.tsx`. Bài test hồi quy nằm ở `lib/gemstone-preview.test.mjs` và `lib/public-catalog.test.mjs`.

## Handoff asset và BE

Các model Bypass, Signet Fingerprint & Gemstone và Signet Classic render với metadata đã công bố sau khi FE hỗ trợ đúng các định dạng thực tế. Artist có thể đồng nhất các file mới theo `memora_base_diameter_mm` và `memora_allowed_diameters_mm` được kiểm tra, đồng thời giữ nguyên `mappingVersion` theo quy trình phát hành asset. Khi thiếu kích thước gốc hoặc khoảng cho phép không hợp lệ, cần sửa metadata tại asset nguồn. Nếu tên node/slot bị trùng hoặc mapping thuộc model khác, BE cần phát hành lại cặp mapping và asset đúng định danh. Các lựa chọn mua hợp lệ vẫn được giữ trong Studio khi 3D gặp lỗi.

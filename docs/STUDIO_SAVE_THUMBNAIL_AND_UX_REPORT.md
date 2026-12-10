# Memora · Phase 03.4 Studio Save và thumbnail

Đối chiếu FE `787dbc4976f4fe5437c0888e1ad4b328975bbc18` trên `HungND` và BE `f1fe1ea47079dd319ee830a5bf85cf2cef32f62c` trên `main`. Quy tắc Cart, guest và personalized checkout theo BM04 WF-01.

## Save và revision

Điều kiện `saved && (target || edit)` tự rời Studio sau mọi PATCH Edit. `editCommitted` đánh dấu kết thúc phiên và khóa cấu hình. Phase này cập nhật baseline từ snapshot đã gửi và được Cart xác nhận. Manual Save giữ route, step, nhẫn và Canvas. **Save changes & leave** mới tiếp tục navigation intent sau receipt.

BFF kiểm tra đúng Cart, draft, cấu hình khớp, giá và revision mới lấy từ lần đọc Cart sau PATCH. Client kiểm tra lại draft, giá và thứ tự revision trước khi cập nhật baseline. Lần lưu sau gửi revision mới trên cùng draft. Preview-only vẫn có thể lưu cục bộ với revision mới. Snapshot đã lưu sạch được dọn khỏi recovery. Conflict giữ bản nháp để mở lại bản hiện hành. Kết quả chưa xác minh giữ checkpoint và yêu cầu kiểm tra Cart trước khi ghi tiếp.

## Thumbnail

Ảnh trước đây lấy gallery đầu tiên theo `templateCode`. Hai chiếc cùng template nhận cùng ảnh. Account Cart, Guest Cart và guest claim hiện chiếu riêng descriptor từ response đã xác nhận. Design Code dùng `templateId` từ resize policy đúng variant khi đủ dữ liệu. Checkout và Studio picker dùng chung component. Browse collection giữ ảnh Catalog. Ring Folio hiện dùng nội dung sản xuất riêng và không gọi bộ tải ảnh gallery Cart.

| Phần | Cách triển khai |
| --- | --- |
| Dữ liệu dựng | GLB công khai, đúng variant trong catalog, màu kim loại của Studio, option đá theo slot và mapping của asset. Certified preview dùng diện mạo option giống Studio. |
| Framing | Một góc 3/4, raster 384 × 384, nền trong suốt trên ivory của component, khoảng 76% chiều dài khung theo bounding box. Ảnh được ưu tiên WebP. |
| Lịch dựng | Bắt đầu khi ảnh gần viewport. Một Canvas dùng chung chạy tuần tự, hủy job đã hết người dùng và giải phóng renderer sau khi hàng chờ rỗng. Studio Canvas của khách giữ camera riêng. |
| Cache | LRU trong bộ nhớ với tối đa 32 ảnh hoặc 6 MiB. Khóa gồm phiên bản renderer, template, variant, option theo slot, model và mapping. Giá, thông tin tài khoản, size không tác động GLB và các lựa chọn dịch vụ không đổi khóa. |
| Thiếu dữ liệu | Dùng placeholder trung tính khi thiếu variant, asset, slot, hoặc WebGL thất bại. Tổng giá và việc lưu Cart vẫn theo kết quả commerce. |
| Semantics riêng tư | Descriptor dùng dữ liệu công khai. Không chứa draft ID, certified unit ID, signed URL hay media của khách. Cart hiện lưu package và chưa lưu style minh họa. Ảnh dựng thể hiện kim loại và đá, còn Studio tiếp tục hiển thị PBR engraving sample. |

## Studio UI

Save, Saving và Saved dùng một vị trí ở header. Lỗi ghi Cart và đường xử lý nằm cạnh panel. Footer dành cho giá và hành động tiếp theo. Stage giữ tên, controls và một dòng hướng dẫn hoặc trạng thái preview. Thông tin gemstone và style vẫn có ở đúng bước. Review giữ cấu hình, Edit từng field, breakdown và giá quote. Dialog leave điều chỉnh theo cấu hình có thể lưu, dang dở hoặc chưa xác minh. Resume thu gọn và vẫn báo khi revision cục bộ đã cũ.

## Hình ảnh

Ảnh chụp Chromium trong `coverage/phase034/`. Các tình huống Cart và ghi Studio dùng fixture có kiểm soát. GLB và mẫu khắc dùng tài nguyên Memora.

- [Studio trước khi lưu ở Phase 03.3A](../coverage/phase034/before-saving-1440.png) · [Đang lưu Phase 03.4](../coverage/phase034/saving-studio-1440.png) · [Đã lưu và vẫn ở Studio](../coverage/phase034/saved-studio-1440.png)
- [Clean desktop 1920](../coverage/phase034/clean-studio-1920.png) · [Dirty desktop 1440](../coverage/phase034/dirty-studio-1440.png) · [Review tablet 768](../coverage/phase034/one-ring-review-768.png)
- [Gemstone cần xem lại ở 430 px](../coverage/phase034/invalid-gemstone-430.png) · [Save & leave 390 px](../coverage/phase034/save-leave-390.png) · [Resume 320 px](../coverage/phase034/resume-320.png)
- [Account Cart hai màu cùng template](../coverage/phase034/account-cart-dual-1440.png) · [Guest Cart mobile](../coverage/phase034/guest-cart-dual-430.png) · [Checkout Summary](../coverage/phase034/checkout-dual-1440.png)
- [Rose Gold, Platinum và guest claim](../coverage/phase034/account-cart-precious-1440.png) · [Fallback khi asset không hợp lệ](../coverage/phase034/cart-invalid-asset-1440.png) · [Review hai nhẫn](../coverage/phase034/two-ring-review-1440.png)
- [Hai cấu hình vị trí đá](../coverage/phase034/account-cart-stones-1440.png) · [SoundWave trong Studio](../coverage/phase034/pbr-soundwave-1440.png) · [Fingerprint trong Studio](../coverage/phase034/pbr-fingerprint-1440.png)

## Kiểm chứng và số đo

- Chromium thực hiện ba lần Save tại chỗ theo thứ tự đổi material, size, gemstone. Mỗi PATCH dùng cùng `draftId` và revision mới từ phản hồi trước. Studio giữ step và Canvas, local recovery của cấu hình sạch được xóa, Cart hiển thị lựa chọn mới. Back to cart khi sạch và Save & leave với intent đều đến đúng Cart.
- Kiểm tra invalid gemstone, draft trên thiết bị, restore, discard, preview-only style, estimate chậm, quote cần cập nhật, ghi chưa xác minh, revision conflict và chuyển tài khoản. Review hai nhẫn giữ disclosure độc lập và Edit dẫn đúng ring. Đã xem ảnh trên 1920, 1440, laptop 1100 × 610, tablet 768, mobile 430, 390 và 320 px.
- Chromium hiển thị thumbnail 384 px cho Yellow/White Gold và Rose Gold/Platinum. Hai thiết kế cùng kim loại với đá ở các vị trí khác nhau cho ra hai ảnh khác nhau. Lượt Rose Gold/Platinum có ba vị trí ảnh, một request metadata, một WebGL context và hai ảnh raster khoảng 11,7 và 10,6 KB. Các ảnh sẵn sàng sau 16,4 giây trong lượt dev có chèn 600 ms độ trễ catalog. Một lượt Checkout trên dev lạnh mất 39,5 giây từ navigation đến ảnh. Các số này gồm khởi tạo ứng dụng và trình duyệt thử nghiệm. Canvas dẫn xuất đã được dọn khi hết job.
- Strict audit dùng metadata và SVG đọc từ BFF cùng GLB Memora, kiểm tra 5 GLB, 28 trường hợp đặt đá và 18 footprint khắc. Chromium xác nhận thay style SoundWave và frame Fingerprint làm thay đổi ảnh của canvas đang mở. [Audit JSON](../coverage/phase034/asset-audit.json)
- ESLint theo phạm vi, TypeScript, 533 tests, production Webpack build và `git diff --check` đã qua. QA browser dùng các response Cart được kiểm soát và tài nguyên đồ họa chính thức.

## Handoff

Chưa dùng tài khoản production để ghi Cart. BFF có revision preflight và read-back. Commerce chưa nhận điều kiện revision nguyên tử trong Cart update, và chưa có URL ảnh đồng bộ giữa thiết bị. [BE handoff](BE_DESIGN_THUMBNAIL_HANDOFF.md)

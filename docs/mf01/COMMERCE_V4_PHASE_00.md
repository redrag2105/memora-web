# Commerce V4 — Phase 00 baseline audit

**Phạm vi** My Designs và Shopping Bag. Nhánh `dev`, HEAD `beccc864306e73b83eb43db047abb3fb464d29cc`, trùng commit tham chiếu. Working tree sạch trước audit. Phase này chỉ có tài liệu và bằng chứng QA. Orders, Studio Review, Checkout và navbar được giữ nguyên.

## Nguồn và độ tin cậy

| Nguồn | Bằng chứng và cách dùng |
| --- | --- |
| Commerce V4 Phased Implementation Prompts, Global Contract và Phase 00 | Phạm vi và tiêu chí nghiệm thu được duyệt cho lượt này. |
| BM04, `SWP490_R2_BM04_Review2_Commitment_1.docx` và gói Review 2 local | Đã kiểm tra biểu mẫu, gồm phần Final Registration Form và Workflow Commitments. Bản tìm thấy là mẫu Review 2, chưa xác minh được bản đã điền hoặc điều khoản Commerce/DP1/FP/SW được ký. |
| [MF01 Business Contract](BUSINESS_CONTRACT.md), [Flow and State Matrix](FLOW_AND_STATE_MATRIX.md), [UI/UX Guardrails](UI_UX_GUARDRAILS.md), [API gaps](API_CONTRACT_GAPS.md), [Roadmap](MIGRATION_ROADMAP.md) và [Runtime decisions](../DECISIONS.md) | Nguồn repo tách chính sách mục tiêu khỏi hành vi hiện tại. Đường dẫn workspace `../mainflows/LATEST/README.md` không tồn tại khi kiểm tra. |
| `MEMORA_Design_Distribution_Defense.docx` và `MEMORA_Design_Distribution_Defense(1).docx` | Đã đọc bản gốc và bản ghi **V2, 27/12/2026**, mục kiến trúc Design/revision, Cart, Checkout và các quyết định còn mở. Defense V3 và HTML Approval V4 không tìm thấy trong nguồn local đã kiểm tra. V2 hỗ trợ giải thích kiến trúc, không xác nhận quyền mua hoặc chính sách production. |
| Web `beccc86` và backend checkout lân cận `c781bd87` | Bằng chứng source, không phải xác nhận cấu hình hay dữ liệu production. Ảnh sử dụng app chạy local với API fixture. |

## Route và luồng hiện tại

| Luồng | Source hiện tại | Phạm vi xác nhận |
| --- | --- | --- |
| Navbar, bag badge và My Designs | [navbar](../../components/ui/navbar.tsx), [badge subscription](../../components/ui/use-cart-badge.ts), [Cart snapshot](../../lib/catalog/studio-picker-cart.ts). My Designs là `/account/designs`; bag icon dẫn `/cart`. Badge dùng snapshot Cart theo actor. | Có đường vào thư viện và số item giỏ. Badge không tính design, yêu cầu báo giá hay số item đang chọn. |
| My Designs | [route](<../../app/(marketing)/account/designs/page.tsx>), [library](../../components/account/my-designs.tsx), [loading](../../components/account/my-designs-loading.tsx). Đọc device drafts theo owner; có Continue, preview, xóa dựa trên version; trả về giữ filter/selection/scroll theo owner. | Desktop full/split và mobile một màn chi tiết. Scope hiện là All designs/Drafts; Requests và Quoted thông báo unavailable. Chưa có search, pagination, archive hoặc lifecycle server. |
| Studio Save và Add | [Original workspace](../../components/shop/designer/original-design-workspace.tsx), [Preset workspace](../../components/shop/designer/published-ring-designer.tsx), [recovery](../../components/shop/designer/use-studio-recovery.ts), [pending guard](../../components/shop/designer/editorial/studio-pending-edit.tsx), [add/handoff](../../components/shop/designer/studio-cart-add.ts). | Save giữ draft; chỉ Preset qua điều kiện catalog mới dùng Add/Checkout. Custom trong Review tách riêng và không đi Cart tiêu chuẩn. Early preview không làm bằng chứng khả thi. |
| Shopping Bag và actor | [Cart route](<../../app/(marketing)/cart/page.tsx>), [account](../../components/cart/use-account-cart.ts), [guest](../../components/cart/use-guest-cart.ts), [transfer](../../server/cart-claim.ts), [guest Cart route](../../app/api/guest/cart/route.ts), [account Cart BFF](../../app/api/account/cart/route.ts). | Account và guest có authority riêng. Transfer kiểm tra cart/revision và receipt; các dòng chưa chuyển được duy trì theo contract. Không đồng nhất Cart với thư viện. |
| Cart rows, Edit và Design Code | [page](../../components/cart/cart-page.tsx), [row](../../components/cart/cart-item-card.tsx), [controls](../../components/cart/cart-controls.tsx), [Edit adapter](../../server/cart/edit-design.ts), [Design Code](../../server/cart/design-code-actions.ts). | Edit giữ đúng cart `draftId` và revision. Remove/Duplicate là thao tác trên Cart. “Add a saved design” dẫn vào Design Code, chưa phải import từ My Designs hay Save for later hai chiều. |
| Hình thu nhỏ | [thumbnail](../../components/cart/configured-design-thumbnail.tsx), [scene descriptor](../../lib/catalog/design-thumbnail-scene.ts), [renderer](../../components/cart/studio-thumbnail-renderer.tsx), [protected Original asset](../../app/api/studio/generation/[designId]/[attemptId]/route.ts). | Catalog kiểm tra template/variant/slot. Original lấy lại đúng asset của revision có scope. Lazy loading, tối đa hai lượt tải GLB private đang chạy, asset tối đa 24 MB, renderer dùng hàng đợi và không cache ảnh private dùng chung. |
| Selection, revalidation, Checkout | [selection](../../lib/catalog/cart-selection.ts), [estimates](../../components/cart/use-cart-prices.ts), [quote parser](../../lib/catalog/cart-checkout-quote.ts), [place-order adapter](../../server/cart/place-order.ts), [Checkout route](<../../app/(marketing)/checkout/page.tsx>). | Badge đếm toàn bag, subtotal tính selection. Review ràng buộc item/version và phát hiện đổi giá/stock. Checkout bắt đầu bằng quyền và review hợp lệ, tạo order cần receipt khớp, thanh toán tiếp nối riêng. |
| Custom và Orders | [Custom adapter](../../server/custom-dossier.ts), [Custom schemas](../../lib/catalog/custom-dossier.ts), [Orders route](../../app/order-status/page.tsx), [Account orders alias](<../../app/(marketing)/account/orders/page.tsx>), [order/payment schemas](../../lib/account-orders.ts). | Orders có route theo order đã tạo. Custom authority hiện không được gắn vào adapter. QA fixture chỉ minh họa contract. Final Quote của order đã tạo thuộc một luồng khác. |

## Identity, revision và authority

| Record | Identity/version đang có | Nguồn và liên kết còn thiếu |
| --- | --- | --- |
| Original design | Device scope theo owner cộng UUID design; version schema, `createdAt`, `updatedAt`, `savedAt`; selected shape `selectedId` và cấu hình theo revision. | Local browser, xem [Original draft](../../lib/catalog/original-design-draft.ts). Shape attempt/asset là identity riêng có quyền truy cập. Chưa có head revision cấu hình bền vững trên BE cho toàn library. |
| Preset design | Owner + template + saved design scope, gồm các record legacy/default/handoff. Workspace dùng ring ID nội bộ; cấu hình và lựa chọn hiện tại được lưu trong cùng record. | Local browser, xem [Preset draft](../../lib/catalog/studio-draft.ts). Phải đọc đúng scope và giữ ID legacy; title, template, ngày hoặc URL không đủ để suy ra quan hệ giao dịch. |
| Cart item | Scoped Cart ID + Cart `draftId`, template/variant, size/services/stones; `updatedAt` cho Edit, `reviewKey`/`removeKey`/`duplicateKey` cho các action. | Cart server qua BFF, xem [Cart schemas](../../lib/catalog/account-cart.ts). Có draft pointer local sau receipt, nhưng payload Add và read model không có quan hệ server ổn định `designId + designRevision` hai chiều. |
| Custom request | Note local có ring scope và note ID. Contract dự kiến bind owner + design/geometry/config revision, receipt và request binding riêng. | Draft local đang chạy, submission thật chưa hỗ trợ. Cần request ID bền vững, immutable revision, list/readback, idempotency và reconcile khi timeout. |
| Quote và quyền Direct Checkout | Contract dự kiến có quote binding/version, validity, exact acceptance và entitlement liên kết cùng request/revision. | Custom adapter trả unavailable nếu thiếu provider. Chưa có cơ sở cho Quote ready, accepted, expired, hoặc Direct Checkout trong library thật. |
| Order và order item | Commerce xác nhận tạo order bằng `orderId`, `orderNo`, status; server kiểm tra response khớp request và tập Cart drafts đã chuyển. Order Detail sở hữu ring item và phiên bản downstream. | Có read/receipt của Orders; chưa có reverse lookup đã xác minh để nối item/revision về mọi design trong library. Order đã tạo vẫn là order khi DP1 đang chờ. |
| Payment attempt và receipt | `orderId`, attempt/payment ID, currency và số tiền từ server. [Receipt matching](../../lib/catalog/checkout-deposit-receipt.ts) kiểm tra đúng order, attempt, trạng thái và amount. | Quyền post-deposit phụ thuộc xác minh receipt. Không dùng CTA, chuyển route, quote acceptance hay local state để báo đã thanh toán. |

## Những quyết định còn mở

| Vấn đề | Hiện trạng và fallback | Quyết định cần xác minh |
| --- | --- | --- |
| DP1 | [MF01 § Checkout](BUSINESS_CONTRACT.md#checkout-money-and-handoff) ghi mục tiêu 50% net merchandise sau giảm giá, không gồm delivery. Backend local `c781bd87` vẫn có P1 legacy 30% trong `create-order.use-case.ts` và `ordering-state.ts`. Handoff trước ghi MF01/MF03 chưa thống nhất cơ sở delivery. Preview Lunar 50% ở dev không phải payable amount. | Policy version, cơ sở phí, rounding, payable pre-order, expiry và matching receipt từ Commerce. Shipping/checkout hiện hành không đổi trong Phase 00. |
| FP/SW | Runtime quyết định dùng mẫu trước DP1, giữ protected source tại Orders sau xác minh quyền/consent. MF01 mô tả early SoundWave chỉ khi có hỗ trợ. BM04 đã ký chưa xác minh được. | Đối chiếu BM04 điều khoản/version chính xác, license consent, quyền thu, nguồn theo từng ring và nơi capture FP. |
| Sức chứa Checkout | Giới hạn 24 của [order selection](../../lib/catalog/order-selection.ts) là transport. Khi `MEMORA_MULTI_RING_CHECKOUT` tắt, selection trên hai ring dừng ở capability message. Studio workspace có phạm vi khác. | Commerce và downstream xử lý được bao nhiêu ring trong từng scope, bao gồm cá nhân hóa. Không hardcode số mới theo prototype. |
| Retention/Archive và Save for later | Recovery draft có ngưỡng 7 ngày. Explicit save sống ngoài ngưỡng recovery. Xóa hiện là xóa local với version check. | Cần quyết định archive/restore/retention và lưu trước khi gỡ Cart với readback/safe retry. Không biến xóa Cart thành archive hoặc xóa design. |
| Quote concurrency | Chưa có authority Custom; có kiểm tra exact receipt trong adapter boundary. Chưa có hợp đồng một active request/quote cho mỗi design. | Idempotency, unknown-result readback, supersede/withdraw/renew, concurrent accepts và đời sống entitlement. |
| Link My Designs → Bag → Orders | Dùng route hiện có và record đã xác minh. Chưa chiếu trạng thái In bag/Ordered cho library bằng dữ liệu suy đoán. | Cần ownership + identity/revision ổn định, cart-to-design và order-item-to-revision read models; nối đúng revision cả sau edit hoặc purchase. |

Phase 01 của prompt dùng **Ordered** khi đã có order association hợp lệ, kể cả lúc chờ DP1. Defense V2 dùng **Purchased** sau khi DP1 được xác minh. Hai nhãn biểu thị hai mốc khác nhau. Trong dữ liệu hiện có của thư viện, cả hai đều chưa chiếu được theo revision.

## Reuse và nhận xét giao diện

- Dùng [Button](../../components/ui/button.tsx), [Account shell](../../components/account/account-page-shell.tsx), [AccountLineTabs](../../components/account/account-line-tabs.tsx), [Pagination](../../components/ui/pagination.tsx), [Checkbox](../../components/ui/checkbox.tsx), [Folio](../../components/ui/folio.tsx), [PriceAmount](../../components/ui/price-amount.tsx) và [Folio dialogs](../../components/ui/folio-dialogs.tsx).
- Giữ [design tokens](../../app/luminous-tokens.css), [motion](../../app/motion.css), [navigation](../../components/page-transition-layer.tsx), [StorefrontLink](../../components/ui/storefront-link.tsx), route loading và [Lenis bridge](../../components/landing/lenis-scroll-bridge.ts). My Designs có lớp restore scope riêng, Cart có dock và Folio.
- **Cao — business gate.** Nút Save for later, Archive và trạng thái Orders/Quote chưa có đủ authority. Chưa thể nghiệm thu lifecycle hợp nhất bằng các card local.
- **Trung bình — clarity.** Nhãn “Add a saved design” ở Bag hiện dùng Design Code. Cần phân biệt hành động này với thư viện draft khi lập Phase 04/06. Ở 390 px, dock ưu tiên subtotal và Checkout; tiêu đề Pricing preview (nếu dev bật) nằm trong Folio phía dưới, nên không dùng ảnh preview làm chuẩn thông tin giá production.
- **Trung bình — discoverability.** My Designs 390 px giữ được tiêu đề dài và CTA, nhưng mỗi hàng chưa có search, sort hoặc pagination. Requests/Quoted hiển thị unavailable đúng dữ liệu. Desktop có dark info panel và preview ổn định; Phase 02 nên tận dụng thay vì thay layout nền.

## Kế hoạch theo gate

| Phase | Khu vực thay đổi tối thiểu dự kiến | Gate và phụ thuộc |
| --- | --- | --- |
| 01 | `original-design-draft.ts`, `studio-draft.ts`, adapter/projection dùng chung với `my-designs.tsx` nếu cần. | Tách origin, business type, retention và commerce authority. Kiểm tra owner, V1/V2, legacy, empty drafts. Làm được với device records và fixture; trạng thái server chưa có giữ unavailable. |
| 02 | Route, shell extension, `my-designs.tsx`, CSS module và skeleton. | So V4 khi có HTML. Tận dụng master–detail, thumbnail và actions đang chạy. Giữ desktop/mobile, thu hẹp và focus. |
| 03 | Filter/sort/search/pagination trong My Designs và primitive có sẵn. | Chỉ search dữ liệu thật và phân trang đúng scope. Attention hoặc archive chỉ khi authority hỗ trợ. Preserve restore và query state. |
| 04 | `cart-page.tsx`, `cart-layout.tsx`, row/controls và `cart.module.css`. | Giữ cùng Folio, giá/selection và Checkout boundary. So layout với HTML V4 khi có; lock Orders và Checkout. |
| 05 | Selection helpers, `use-cart-prices.ts` và Cart hooks. | Kiểm chứng giá/stock thay đổi và multi-ring capability trên version chính xác. Không tự tính DP1. |
| 06 | Cart hooks, Studio Add/Save receipt và library adapter. | Reuse transfer và Design Code; chỉ bật link/Save for later khi có identity/readback an toàn. Kiểm chứng guest/account isolation và từng trạng thái thất bại. |
| 07 | `server/custom-dossier.ts`, authorized projection/link helpers, My Designs. | Bị chặn cho production đến khi có Custom authority và order/link binding. Không sửa giao diện Orders/Review. |
| 08 | Pending guard, route transition hoặc skeleton theo bằng chứng lỗi. | QA Back/Forward, keyboard, reduced motion, retry/unknown. Ít thay đổi nhất và có kiểm tra caller hiện tại. |
| 09 | Báo cáo, visual baseline QA và checklist. | So ảnh cùng fixture/viewport; các luồng live cần môi trường QA có quyền. Ghi rõ kết quả và giới hạn còn lại. |

## Bằng chứng và quyết định gate

- Chromium local dùng code baseline, 3 draft tổng hợp, 2 Cart item tổng hợp và renderer hiện có. Checkout không được mở. Protected API và outbound request không thuộc fixture bị chặn. Các POST preview giá được xử lý trong fixture, không đến server. Đã chụp 12 ảnh tại **1440×900, 1920×1080, 390×844**. `my-designs-full-*` và `my-designs-preview-*` ghi hai trạng thái thư viện. `shopping-bag-standard-*` chụp Bag với `MEMORA_CHECKOUT_SMS_PREVIEW=0`. `shopping-bag-*` không có chữ `standard` ghi chế độ dev preview. Hai bộ cho thấy bản standard dùng merchandise estimate mà không hiển thị mức cọc mô phỏng.
- `measurements.json` và `measurements-standard-cart.json` ghi computed style, grid và overflow. My Designs ở 1440 có title 46 px và grid mở khoảng 702/626 px. Bag có title 52 px. Không thấy horizontal document overflow trong các ảnh baseline.
- **PASS** Source inventory, authority map, reuse map, kế hoạch giới hạn file và điều kiện từng phase. **PASS** 36 kiểm tra hiện có cho draft, Cart selection/quote/order, receipt và Custom Dossier. **NOT RUN** build/lint toàn repo, checkout live, payment, chuyển guest Cart live, publish quotation. **BLOCKED** xác minh BM04/MF01 từ bản final, Defense V3/HTML V4, và các contract production đã nêu.
- **Sẵn sàng cho người duyệt Phase 00.** Phase 01 chỉ được xem xét riêng sau phê duyệt và có thể bắt đầu từ projection local có owner, với giao dịch chưa có authority giữ unavailable. Không có thay đổi code production, commit hoặc push.

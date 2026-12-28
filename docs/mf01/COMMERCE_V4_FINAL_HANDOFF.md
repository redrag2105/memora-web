# MEMORA Commerce V4 Final · Phase 01–06

Nhánh `dev`, HEAD trước triển khai `beccc864306e73b83eb43db047abb3fb464d29cc`. Thay đổi Phase 00–04 có sẵn trong worktree được giữ lại. Hai đầu vào trực tiếp là master prompt V4 Final và `MEMORA_My_Designs_Cart_Approval_V4_Final.html`. HTML cung cấp bố cục và điều hướng mẫu. Dữ liệu, mức giá, quote, cọc và số nhẫn mẫu trong HTML chỉ dùng để đối chiếu thiết kế. Khảo sát lại hai file Defense có sẵn, trong đó bản `(1)` là V2 theo [Phase 00](COMMERCE_V4_PHASE_00.md). Chưa có bản Defense V3. BM04 trong gói Review 2 là biểu mẫu với mục Final Registration Form và Workflow Commitments. Chưa có điều khoản đã ký để ưu tiên hơn runtime MF01 về DP1 và FP/SW.

## Thay đổi trên route thực

| Khu vực | File và hành vi |
| --- | --- |
| My Designs | [Workspace](../../components/account/my-designs.tsx), [CSS](../../components/account/my-designs.module.css) và [skeleton](../../components/account/my-designs-loading.tsx). Toolbar V4 cùng hàng trên desktop, gồm ba scope, tìm kiếm và popover Filter với status, loại và sắp xếp. Thư viện toàn chiều rộng trước khi chọn. Preview desktop chia khoảng 55:45, artwork ivory trên panel navy, hành động chính dùng Button inverse. Dưới 1280 px chỉ còn một pane. Dùng AccountPageShell, AccountLineTabs, Button, Input, Popover, Pagination, DropdownMenu, OperationalDialog và thumbnail đã có. |
| Danh tính và mutation | [Projection](../../lib/catalog/design-library.ts) và [paging](../../lib/catalog/design-library-results.ts). Draft giữ ID/owner và thời điểm chủ động lưu. Rename đọc lại đúng version. Có thể sao chép Preset local đã lưu với một cấu hình thường và không có nguồn riêng tư hoặc certified unit. Bản sao ghi kho Studio hiện có dưới UUID mới. Draft có Cart pointer hoặc nghi vấn Cart write không xóa từ library. [Preset Studio](../../components/shop/designer/published-ring-designer.tsx) giữ tên đã lưu khi mở lại, phục vụ thao tác Rename. |
| Shopping Bag | [Cart shell/Folio](../../components/cart/cart-layout.tsx), [Cart page](../../components/cart/cart-page.tsx), [rows](../../components/cart/cart-item-card.tsx), [controls](../../components/cart/cart-controls.tsx) và [CSS](../../components/cart/cart.module.css). Khung gần 1420 px ở màn rộng, hàng nhẫn có checkbox 19 px trong hit target 44 px, ảnh cấu hình hoặc fallback trung tính, Edit và Remove thứ cấp. My Designs và Design Code là lối vào riêng, dock chỉ hiện CTA mua trên màn hẹp. |
| Giá và giấy Folio | [Estimate](../../lib/catalog/cart-selection.ts), [bill items](../../components/cart/cart-bill-items.ts), [Folio](../../components/ui/folio.tsx), [Folio styles](../../components/ui/folio.module.css), [document](../../lib/ui/folio-document.ts). Một tập ID trỏ tới cùng danh sách trong Selected items, View full bill, Folio, dock và đường dẫn Checkout. Giấy `#FDFAF2`, màu mua `#873438` và PriceAmount dùng token/component hiện có. Có giá thay đổi, mất hàng hoặc kết quả revalidation không chắc thì bỏ số ước tính của món đó và chặn checkout của selection. Giữ món và selection để chỉnh, bỏ chọn hoặc kiểm tra lại. |

Navbar/footer, Orders, Studio Review, Checkout và Product Detail vẫn do các thành phần hiện có phụ trách. Diff của các màn hình đóng băng và navbar rỗng. Không có thay đổi mặc định cho Button, font toàn cục, owner/consent policy, order capacity hay DP1. Khung V4 dùng font có sẵn của dự án. HTML mẫu có Needs your attention và CTA giao dịch dựa trên fixture. Giao diện thật chỉ hiển thị hành động có hợp đồng được xác minh.

## Backend authority và câu hỏi còn mở

| Khả năng | Bằng chứng và hành vi hiện tại | Yêu cầu còn thiếu |
| --- | --- | --- |
| Account library, kho lưu trữ | Original và Preset dùng `original-design-draft.ts` và `studio-draft.ts`. Gateway `DesignDraftController` có `GET /design/drafts/:draftId`, copy và Design Code dành cho draft có quyền. Chưa thấy danh sách account library, archive flag hoặc phiên bản thư viện từ API này. | Nguồn đọc có owner, design ID, head revision, lịch sử và archive/restore policy. Xóa cục bộ chỉ cho bản nháp đủ điều kiện. |
| Save for later và liên kết hai chiều | Account Cart có `draftId`, `reviewKey`, `removeKey`, cấu hình và estimate; guest cũng có revision riêng. Cart ID hoặc dấu vết cùng template không chứng minh trùng thiết kế/revision trong thư viện. | Cần lệnh lưu snapshot chính xác và receipt trả owner, design ID, revision, ID dùng để readback. Cần binding để kiểm tra/remove chính Cart item sau khi lưu và chỉ retry remove nếu đủ bằng chứng. Giữ item trong Bag đến khi có authority. |
| Custom workflow | [Custom dossier adapter](../../server/custom-dossier.ts) export `createCustomDossierAdapter()` với provider chưa kết nối. Status và link yêu cầu/báo giá không được chiếu từ prototype. | Cần nguồn request/assessment/quote và entitlement có binding exact revision, expiry và owner. Khi có nguồn thật mới bật attention, Quote ready, reply hoặc direct checkout tương ứng. |
| Ordered và cọc | [Order placement](../../server/cart/place-order.ts) ràng buộc receipt với expected draft IDs. Order Details đọc theo quyền riêng. Projection V1/V2 có kiểm thử nhưng chưa có reverse link từ Order item đến library design revision. DP1 còn xung đột giữa tài liệu và runtime đã ghi tại [Phase 00](COMMERCE_V4_PHASE_00.md). | Commerce trả exact order-item/owner/design-revision association và hợp đồng versioned payable DP1. Ordered và DP1 verified phải có hai bằng chứng riêng. |

## Acceptance matrix

PASS ở lớp UI nghĩa là đã chạy route bằng Edge. Tài khoản giả lập và snapshot riêng chỉ được dùng trong QA cô lập, không được đưa vào mã chạy của sản phẩm. Kịch bản ghi dữ liệu trong kiểm thử đơn vị sử dụng memory store hoặc interceptor. Không gửi lệnh tạo đơn hàng, mua hoặc thanh toán tới backend.

| Gate | Kết quả và bằng chứng |
| --- | --- |
| MD01, MD03, MD04, MD05 | PASS UI cho full-width, mở/đóng preview, Escape và Back to My Designs trả focus; 35 draft, trang 5, status, sort, search tiếng Việt không dấu, deep link ra ngoài trang và link không tìm thấy. Đã đổi desktop → mobile → desktop khi preview mở và giữ đúng ID. Unit kiểm 0/1/8/9/35/100 bản và page clamp. |
| MD02, MD08, MD09 | BLOCKED nguồn báo giá, yêu cầu và trạng thái attention thiếu provider thật. |
| MD06, MD07 | PASS unit cho V1 có order và V2 draft, thiết kế rỗng không lưu, hồi phục vs lưu chủ động. Live order-to-design join BLOCKED. |
| MD10, MD11, MD12 | PASS UI tiếng Việt, fallback, sửa tên, xóa cập nhật count, no results và đổi phiên tài khoản cô lập. PASS unit cho owner isolation, chính sách xóa, đổi version chống thao tác cũ và duplicate Preset thường. Archive/Restore BLOCKED. Live account switch và mutation có nhiều tab chưa xác minh với backend thật. |
| CT01, CT02, CT03, CT10, CT11 | PASS UI fixture cho empty selection, mixed/all, changed price, chính xác checkout query, Folio có đúng món, một CTA ở mỗi viewport và dock ẩn khi dialog. Bằng chứng giỏ khách thật từ Phase 04 đối chiếu tại cùng route. |
| CT04, CT05, CT08 | PASS regression unit cho Cart edit/exact revision, remove, transfer và Design Code. NOT RUN giao dịch đăng nhập/transfer trên backend thật trong lượt này. |
| CT06, CT07 | BLOCKED lưu đúng revision và receipt readback của Save for later. Kịch bản partial trong HTML chưa phải capability runtime. |
| CT09, FL01, FL02 | PASS unit/kiểm tra wiring cho scope selection, quote revalidation, receipt và không tạo thêm order khi retry trong các kịch bản có sẵn. NOT RUN giao dịch thật; Custom quote/direct checkout BLOCKED. |
| FL03, FL04 | Kiểm tra source Apply/Keep/Discard và luồng về theo `resume=1`. PASS UI cho deep link, preview close, focus, mở Studio và browser Back khôi phục trang 5. Chưa diễn tập dirty editor trong Studio trên browser trong lượt này. |
| UX01–UX05 | PASS UI viewport 2560×1440, 1920×1080, 1440×900, 1366×768, 1280×720, 1440×560, 1024×768, 768×1024, 430×900, 390×844, 320×700 và 720×450. Không thấy tràn ngang. Route test dùng reduced motion. Mốc 720 CSS px kiểm tra reflow, chưa đo browser zoom 200% hoặc máy chiếu thật. |
| UX06–UX08 | PASS diff scope, review HTML/ảnh thực, UI lỗi/no results và stale price fixture. NOT RUN live pending payment và liên kết order còn thiếu. |

## Chạy kiểm tra và bằng chứng

- TypeScript bằng `npx.cmd tsc --noEmit --incremental false`, ESLint phạm vi file sửa và `git diff --check`.
- 99/99 kiểm tra tập trung đạt với `node --experimental-strip-types --test --test-reporter=spec --disable-warning=MODULE_TYPELESS_PACKAGE_JSON` trên 13 file kiểm thử design library, Original/Preset draft, Cart, checkout quote/DP1 receipt, Custom dossier và Design Code. Chạy toàn repo bằng `npm.cmd test` với `NODE_OPTIONS=--experimental-strip-types` được 739/742. Ba lỗi trùng baseline đã ghi ở Phase 01 là Memory card theo Order ring, danh sách Account Profile route và Guest Session response.
- Ảnh Edge đặt ngoài repo trong thư mục `commerce-v4-final`. Các file `reference-*` là HTML được duyệt, `before-designs-1440.png` và `before-preview-1440.png` là route web trước lượt này. `after-*` là hai route thực với dữ liệu cô lập. `after-cart-configured-1440.png` và `after-cart-configured-bill-390.png` dùng thumbnail render từ catalog thật (Signet White Gold 14K) qua GET công khai. Giá và snapshot Cart trong bộ ảnh cuối là fixture. Các ảnh Bag thật của Phase 04 là bằng chứng riêng từ lần trước và không thay cho xác minh đặt hàng.
- Tại 1920×1080, Edge đo heading 54 px, tên dòng 28 px, tên preview 35 px, preview 611 px. Màu heading navy trên porcelain có tỷ lệ tương phản 13.42:1, tên preview 13.67:1 và status champagne trên navy 7.53:1. Xem `computed-designs-1920.json`. Đây là các mẫu đo cụ thể, chưa phải audit WCAG toàn diện.

Sẵn sàng để duyệt UI và các khả năng đang có. Các mục BLOCKED ở trên cần nguồn dữ liệu được xác thực trước khi bật cho khách hàng.

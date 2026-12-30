# Giỏ hàng, đơn chờ cọc và My Designs

Theo `mainflows/LATEST` và quyết định mới nhất về cọc. Mã checkout chỉ trở thành đơn trong Orders khi đã xác nhận cọc 50% giá sản phẩm sau giảm giá, làm tròn lên một lần cho cả đơn. Phí giao không tính vào tiền cọc. Số dư sau QC thuộc Orders.

## Bản đồ màn hình

| Tab / màn hình | Dữ liệu hiển thị | Hành động của khách |
| --- | --- | --- |
| **Shopping Bag** · `/cart` | Nhẫn khách đã thêm vào giỏ và thông số của từng dòng. Tạm tính chỉ gồm các dòng đang chọn. | Chọn nhẫn, chỉnh cấu hình hoặc quản lý món theo quyền hiện có. Giá cần kiểm tra lại phải được xác minh trước khi thanh toán. **Checkout** tiếp tục luồng Cart/Checkout hiện có. |
| **Awaiting Deposit** · `/cart?tab=deposit` | Checkout của tài khoản hoặc Guest đã xác minh email đang ở `AWAITING_P1` và còn liên quan đến khoản cọc đầu. Mỗi dòng có mã đơn và trạng thái; chỉ hiển thị số tiền cọc khi chi tiết xác nhận còn được trả. | Mở từng đơn. Desktop có thẻ tóm tắt cạnh danh sách; mobile mở ngay dưới dòng. **View orders** đi tới danh sách đầy đủ. **Refresh payment status** đọc lại các trạng thái đang hiển thị. |
| **My Designs** · `/cart?tab=designs`, lối cũ `/account/designs` | Bản thiết kế thuộc tài khoản trên thiết bị này, kèm tiến trình báo giá đúng phiên bản nếu có. Guest có thể mở Catalog để chọn Preset không khắc hoặc đăng nhập để dùng Studio. Giữ các phạm vi, tìm kiếm, phần xem chi tiết và Design Theatre hiện có. | **Start a design**, tìm theo tên, **Continue designing**, **Resume design** hoặc **Review options**. Với bản có tham chiếu giỏ đã lưu, mở preview rồi dùng **Shopping bag references** → **Check shopping bag** để mở đúng dòng theo `draftId`. |
| **Orders** · `/orders` | Chỉ đơn đã xác nhận cọc, gồm chi tiết chính thức, các đợt thanh toán, biên nhận, tiến độ và giao nhận. Đơn đã cọc hoặc các đơn ở bước sau vẫn tra cứu tại đây. | Tìm theo mã đơn hoặc tên nhẫn. Mở đúng đơn qua `/orders?order=<orderId>`. Mở đúng nhẫn qua `/orders?order=<orderId>&ring=<ringItemId>` khi có quan hệ xác thực. |

## Trạng thái trong Awaiting Deposit

| Khách thấy | Bằng chứng cần có | Nút chính |
| --- | --- | --- |
| **Deposit due** | Đơn thuộc phiên đăng nhập, cùng `orderId` ở danh sách và chi tiết, `AWAITING_P1`, bước `DEPOSIT_P1`, chưa có khoản P1 thành công hay đang xử lý. Chi tiết xác nhận có quyền trả cùng số tiền VND. | **Review and pay deposit** mở `/checkout?deposit=<orderId>&scope=account`. Checkout đọc lại order trước khi cho thanh toán. Guest dùng `scope=guest`. Link cũ từ Orders mở lại đúng checkout trong Cart. |
| **Payment pending** | Chi tiết ghi nhận lần thanh toán P1 còn chờ xác nhận. | **View payment status** mở đúng phiên thanh toán. Số tiền trong Cart và CTA đặt cọc không xuất hiện trong thẻ này. |
| **Payment session expired** | Link/lần trả tiền cũ hoặc thời hạn thanh toán hết hạn theo dữ liệu của đơn. | **Check again**. Khách xem lại trạng thái trước khi tiếp tục. |
| **Payment unsuccessful** | Các lần trả P1 trước đây đã có kết quả cuối, đồng thời máy chủ xác nhận đơn được phép trả lại, còn nguyên liên kết và khoản phải trả. | **Review and pay deposit** tiếp tục đơn cũ. |
| **Payment status unavailable** | Chi tiết tìm được đơn đang ở `AWAITING_P1`, nhưng chưa đủ bằng chứng để trả hoặc kiểm tra tiền. | **Check again**. |
| **Không có dòng trong tab** | Có P1 `SUCCEEDED`, thuộc bước thanh toán khác, hoặc đơn đã chuyển sang xác nhận thiết kế, sản xuất, chờ bàn giao, hoàn tất hay hủy. | Theo dõi trong **Orders** theo quyền và trạng thái gốc. |
| **No deposits due** | Kết quả đọc thành công, danh sách được kiểm tra đầy đủ và không có đơn phù hợp. | **View orders** nếu cần xem lịch sử. |
| **Không tải được / không đủ kết quả** | Lỗi danh sách, thiếu chi tiết hoặc trả sai ID. Các dòng chưa xác minh không được đưa vào danh sách. | **Try again** hoặc **View orders**. Khi hết phiên, **Sign in** giữ đường trở lại tab. Khách vãng lai dùng **Verify guest email** nếu cờ guest orders được bật, giữ luồng xác minh hiện tại. |

Desktop và mobile dùng chung quy tắc. Guest dùng `/cart?tab=deposit&view=guest`. Khi hết phiên, xác minh email qua `/orders?view=guest&return=deposit` rồi quay lại giỏ của Guest. Chỉ mở trả cọc khi số tiền khớp. Khi lịch sử vượt giới hạn tổng hợp, xem từng trang.

## Cách truy vết một thiết kế

1. Vào **My Designs**, tìm tên thiết kế và mở preview. Có thể phân biệt các bản theo loại, ngày cập nhật và thông số. **Draft** là bản đã lưu, **Recovered draft** là bản phục hồi trên thiết bị và **Review options** là bản có lựa chọn cần kiểm tra.
2. Nếu một nhẫn đã có tham chiếu Shopping Bag trong bản lưu, mở **Shopping bag references** và chọn **Check shopping bag**. Giỏ tìm theo `draftId` trong dữ liệu của phiên hiện tại. Nếu dòng đã bị xóa, giỏ hiển thị thông báo dòng không còn trong giỏ.
3. Trước khi xác nhận cọc, kiểm tra mã tại **Awaiting Deposit**. Sau khi xác nhận, tìm mã trong **Orders**.
4. **Related orders** của bản thiết kế cần dữ liệu ghép đúng chủ sở hữu, design key, phiên bản thiết kế, `orderId` và `ringItemId`. Web hiện có phần hiển thị và helper liên kết, nhưng nguồn đọc quan hệ này chưa kết nối. Khi khách lọc **Ordered designs**, thư viện báo liên kết chưa khả dụng và có nút **View orders**. Việc tìm đơn theo mã hoạt động độc lập.
5. Bản Custom đã hoàn tất có thể chỉnh trong Studio tới khi gửi yêu cầu. Khi gửi, khóa phiên bản. Jeweler kiểm tra tính khả thi, có thể hỏi thêm hoặc báo không khả thi. Manager báo giá. Khách có thể đồng ý để sang Checkout hoặc từ chối. Khi hết hạn, yêu cầu giá mới cho cùng phiên bản. Âm thanh và Text không có bước duyệt sau cọc.
6. Hợp đồng tạm `/api/account/design-progress` ghép tài khoản, mã thiết kế, thời điểm lưu và phiên bản. Chưa có BE mới. Dữ liệu thiết bị không tự tạo giá, giao dịch hay xác nhận thành công. Trong môi trường QA, từ memora-web chạy `node ../.workspace-artifacts/customer/galleries/Memora-Customer-QA/tools/preview-orders.cjs --designs` với web đang chạy trên localhost:5176. Thêm `--check` để tự kiểm tra trong Edge. Mock chỉ tồn tại trong cửa sổ thử nghiệm, không gọi PayOS.

## Ghi nhận lần tích hợp trước (baseline e629eea)

| Phase | Phạm vi |
| --- | --- |
| 00 · Baseline | Đối chiếu Cart, thư viện thiết kế, bộ lọc Orders, quyền tài khoản/guest, checkout và thanh toán hiện có. LATEST trong checkout không tồn tại, đối chiếu thêm MF01 TXT bản ngày 29/12 và tài liệu MF01 trong repo. |
| 01 · Điều hướng | Ba tab cùng bố cục Cart; đầu vào từ My Designs cũ, từ Giỏ hàng, deep link và Back. |
| 02 · Đọc đơn và cọc | Đọc dữ liệu thuộc tài khoản qua Orders API hiện có. Đối chiếu chi tiết trước khi cho chuyển sang thanh toán. Lỗi, phiên hết hạn và kết quả rỗng có cách xử lý riêng. |
| 03 · Truy vết thiết kế | Tái sử dụng thư viện, preview và Theatre. Mở dòng giỏ theo tham chiếu đã lưu. Đường sang nhẫn theo hồ sơ đã mua vẫn phụ thuộc quan hệ được máy chủ xác minh. |
| 04 · QA | Hợp đồng trạng thái, lint, TypeScript và browser fixture của route thật. Web/API hiện có là legacy theo quy tắc của dự án. Việc kích hoạt hợp đồng báo giá, thương mại và đối soát mới cần kiểm chứng riêng. |

### Các file triển khai

- `app/(marketing)/cart/page.tsx`, `app/(marketing)/account/designs/page.tsx`
- `components/cart/cart-layout.tsx`, `components/cart/cart-workspace.tsx`, `components/cart/cart-workspace-navigation.tsx`, `components/cart/cart-workspace.module.css`
- `components/cart/awaiting-deposit.tsx`, `lib/orders/initial-deposit.ts`, `lib/shopping-workspace.test.mjs`, `lib/account-destination.ts`
- `components/account/my-designs.tsx`, `docs/mf01/SHOPPING_WORKSPACE.md`, `docs/CURRENT_STATE.md`

### Kết quả xác minh

- **PASS · ESLint và TypeScript.** ESLint các file sửa và `tsc --noEmit --incremental false` đều qua.
- **PASS · 57/57 kiểm thử tập trung.** Bao gồm phân loại cọc, chống điều hướng sang sai đơn, xác minh thanh toán theo đúng ID và đường trở lại tab sau đăng nhập.
- **PASS · Edge/Playwright tại 1366, 390 và 320 px.** Trang thật trên `localhost:5176` dùng fixture cô lập. Xác nhận chọn nhẫn được giữ khi đổi tab, Back trở lại My Designs, tham chiếu thiết kế mở đúng dòng giỏ, trạng thái đang chờ chỉ cho xem và đơn đã cọc rời tab sau làm mới. Đã mở Checkout đúng mã `QA-DUE`, scope `account` và đọc lại 3.600.000 ₫. Fixture dừng trước PayOS. Đã kiểm tra HTTP 503, Retry, danh sách rỗng, hết phiên và chi tiết sai ID.
- **FAIL · 759/760 ở bộ unit toàn repo.** `lib/guest-session.test.mjs:72` vẫn mong phản hồi chỉ có `ready`, trong khi route trả thêm `cartSession`. Handoff Commerce V4 ghi nhận lỗi Guest Session từ baseline. Đã kiểm tra route, server guest và test này trùng HEAD.
- **BLOCKED · Truy vết tự động từ design sang mục đơn và Custom pre-order.** Cần nguồn xác minh quan hệ và nguồn báo giá Custom như mô tả ở trên. Chưa kiểm tra giao dịch PayOS thật hay build triển khai trong lần này.

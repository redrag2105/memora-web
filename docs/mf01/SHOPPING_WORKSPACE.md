# Shopping Bag, My Designs và Orders

Shopping Bag không hỗ trợ tạo, nhập hay đổi Shared Design Code để sao chép thiết kế cho Guest hoặc Customer. Liên kết xem trước chỉ cho phép xem.

## Mốc tạo đơn

Bấm Buy now từ Studio, My Designs hoặc Checkout từ giỏ gửi yêu cầu tạo đơn. Chỉ khi tạo thành công và có mã đơn mới đưa vào Orders, kể cả khi chưa mở QR hoặc chưa trả cọc. Nếu kết quả chưa rõ, đối soát thay vì tự tạo thêm đơn. Buy now chỉ mua nhẫn hiện tại. Không mở danh sách giỏ hoặc chọn thêm nhẫn khi Checkout. Hợp đồng API mới chưa có, không giả định endpoint hay payload.

| Trang | Nội dung | Hành động |
| --- | --- | --- |
| Shopping Bag | Preset và Custom có giá đúng phiên bản do khách chủ động thêm. | Nhấn dòng xem thông số. Checkbox tròn chọn nhiều, độc lập với xem, sửa và xóa. Xóa từ thông số hoặc vùng lựa chọn có xác nhận. Checkout được nhiều Custom hoặc trộn với Preset. |
| My Designs | Chỉ Custom thuộc tài khoản. | Xem các trạng thái bên dưới. Trang riêng, gồm cả nhẫn đã báo giá. Không có Preset hoặc đơn chờ cọc. |
| Orders | Mọi đơn tạo thành công của chủ tài khoản hoặc Guest đã xác minh, gồm cả Awaiting deposit. | Xem chi tiết, mở lại Pay your deposit cho cùng đơn nếu đủ điều kiện. Không có tab Awaiting Deposit hoặc All trong Cart. |

Trong Shopping Bag, nhãn PRESET có biểu tượng vương miện, nhãn CUSTOM có biểu tượng ngòi bút. Không lặp lại trạng thái sẵn sàng thanh toán hoặc đã có giá dưới tên nhẫn. Giữ nút Remove riêng cho vùng chọn và cửa sổ thông số. Dùng liên kết My Designs trên thanh điều hướng.

## Studio và phiên bản

- Studio chỉ thiết kế một nhẫn mỗi lần. Preset không tự lưu và không lưu nháp. Rời khi đang sửa chỉ hỏi xác nhận thoát, do nhóm Studio phụ trách. Hoàn tất chọn Add to cart hoặc Buy now. Guest chỉ mua Preset không khắc qua Catalog, xác minh email tại Checkout.
- Custom đang sửa hiển thị **In progress**, mở tiếp tại Studio. **Design complete** cho sửa hoặc hỏi giá. **Awaiting quote** chỉ xem thông số. **Rejected** là Jeweler từ chối vì không khả thi, hiển thị lý do. Khách không thực hiện bước duyệt hoặc từ chối giá riêng.
- Khi Manager gửi giá, giữ phiên bản đó ở My Designs với trạng thái **Quote ready**. Buy now chỉ mua nhẫn này. Add to cart thêm vào Bag để có thể mua cùng nhẫn khác. Xóa khỏi Bag vẫn giữ thiết kế. Tab Quote details trong My Designs giải thích từng khoản và có nút Revise in Studio. Review quote trong giỏ chỉ để xem. Phiên bản kế tiếp tăng số, giữ nguyên phôi nhẫn. Mọi lựa chọn khác có thể thay đổi trên bản mới theo quy tắc dịch vụ. Lưu lịch sử, không ghi đè bản đã gửi. Khi gửi lại, không cho Checkout bằng giá cũ. Phát hành lại giá cho cùng thiết kế không sửa không làm tăng phiên bản thiết kế.
- Có thể tái sử dụng tài nguyên cá nhân hóa hợp lệ theo chủ sở hữu và consent từng nhẫn. SW khóa sau lần gắn thành công trên từng phiên bản. FP thật chỉ thu ở cửa hàng sau cọc.

## Cọc và nhận hàng

- Trang Checkout dùng thay cho popup Review selection. Chọn phương thức thanh toán và nhận hàng. Home delivery chỉ chọn địa chỉ, chưa chọn ngày hoặc khung giờ. Chốt lựa chọn rồi chỉ đọc trong Order Details cho tới Ready for handover. Không hẹn ngày nhận FP ở Checkout.
- Cọc bằng 50% tổng sản phẩm sau giảm giá, làm tròn lên một lần cho cả đơn, loại phí giao. Order Details và Checkout dùng chung popup Pay your deposit. Trạng thái giao dịch chờ, lỗi hoặc hết hạn thuộc đúng đơn trong Orders. Chỉ xác nhận cọc khi đối soát thành công. Không mở sản xuất hoặc thu FP thật chỉ vì đã tạo đơn.
- Khi toàn bộ đơn đạt QC, ở Ready for handover và còn chờ xác nhận, Order Details tự mở popup thông báo hoàn thành, nêu lựa chọn từ Checkout và hỏi giữ hay đổi. Đóng popup không đồng nghĩa xác nhận. Chỉ sau khi chốt Home delivery mới chọn ngày và khung giờ. Pickup không hiện lịch giao. Phí giao và xác nhận lịch theo MF03, lịch đề xuất chưa phải lịch chính thức.

## Tra cứu và quyền chia sẻ

- Mỗi lần Guest tra cứu đơn phải xác minh bằng OTP mới qua đúng email Checkout. OTP không thay mã bàn giao.
- Khi đăng ký tài khoản bằng email đã xác minh có đơn Guest, luôn cho chọn Đồng bộ hoặc Để sau cho tới khi các đơn đó được liên kết.
- Sau khi nhận nhẫn, chủ đơn đăng nhập đặt PIN và tự chia sẻ liên kết kèm PIN. Người xem không cần tài khoản. Đổi PIN yêu cầu tất cả nhập lại, xóa PIN ngừng chia sẻ. Không gửi lời mời qua email, không lưu email người xem, không thu hồi từng người.
- Khi đạt QC báo khách qua thông báo và email kèm số dư. Nếu đơn chưa tiến triển, nhắc lại qua cả hai kênh sau 3, 7 và 14 ngày. Sau 30 ngày báo Quản lý. Đơn vẫn chờ để Quản lý liên hệ và quyết định.

## Phạm vi H.5

Bản thử độc lập trong Concept → Giỏ hàng dùng dữ liệu giả trong phiên, QR không thanh toán, giao diện chuyển tiếp Studio chỉ minh họa. Không kết nối backend. Các bản ghi dưới đây là lịch sử triển khai trước H.5.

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

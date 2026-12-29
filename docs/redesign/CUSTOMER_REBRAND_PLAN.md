# Kế hoạch rebrand các màn Customer Web

Tiếp tục từ mốc 11/12 với hướng **trình diễn theo tinh thần Awwwards**. Think out of the box ở cấp từng màn. Làm lại bố cục, hệ màu, kiểu chữ, chuyển động và cách thao tác xoay quanh vật thể thật của màn đó. Landing, Collection và Studio là các chuẩn thị giác, còn Cart và Checkout là các mốc cần đi qua khi kiểm luồng. Mỗi màn dữ liệu cần có trạng thái tải, rỗng và lỗi phù hợp, thao tác bàn phím và bố cục ở 320 px. So ảnh desktop và mobile với ít nhất một màn đã rebrand. [Hướng thiết kế](ART_DIRECTION.md#customer-web--rebrand-direction)

| Lượt | Màn hình | Thay đổi thiết kế và nghiệp vụ cần kiểm |
| --- | --- | --- |
| 1 | Orders của tài khoản và Guest đã xác minh | Dùng bố cục rộng trên desktop với ảnh nhẫn cho từng đơn, cùng mã, trạng thái, giá và nút mở đơn. Mobile đặt ảnh và nội dung cạnh nhau. Giữ tìm kiếm, lọc, phân trang, trạng thái truy cập, link sâu và vị trí khi quay lại. |
| 1 | Guest Tracking, email và mã xác minh | Đặt ảnh chiến dịch và form ở hai nửa của cùng một bố cục. Tiêu đề thay theo bước, thông báo lỗi cạnh thao tác, lối sang Account Orders rõ ràng. Giữ hợp đồng OTP và đích quay lại. |
| 2 | Order Details | Mở bằng chân dung của đơn và trạng thái đang diễn ra. Đặt thanh tiến độ, thanh toán hoặc giao nhận ngay cạnh nhẫn khi đó là việc cần làm. Phần dưới trình bày báo giá, hóa đơn và lịch sử. Giữ tóm tắt giá dễ đối chiếu và chỉ hiển thị hành động đã được API cấp. |
| 2 | Your Design và tài liệu đơn | Đưa nhẫn hiện hành lên sân khấu theo tinh thần Studio. Cho đổi phiên bản tại chỗ và dùng kiểu trình bày tài liệu có thứ bậc cho báo giá, hóa đơn và biên nhận. Giữ liên kết chính xác theo nhẫn và phiên bản. |
| 3 | Cá nhân hóa sau cọc | SW đã khóa khi thêm trong Studio cho cả Preset và Custom. Không có màn nộp hoặc xác nhận lại SW. Với FP, hướng dẫn đến MEMORA, sau đó hiển thị bản thật trên web với hai điều khiển tỷ lệ và góc xoay. Giữ bước chốt Text nếu có. |
| 3 | Thanh toán và giao nhận | Đưa QR/biên nhận, thay đổi người nhận và thông tin nhận hàng vào luồng Order Details. MF03 mở sau Final QC, cho giao tận nhà chọn ngày và buổi, nhận tại MEMORA trong giờ mở cửa. Chốt contract thanh toán số dư, lịch và mã giao nhận trước khi kích hoạt. |
| 4 | Hậu mãi | Làm lại danh sách, tiếp nhận, chi tiết, báo giá và bàn giao. Thể hiện đúng nhẫn vật lý và tiến độ theo từng yêu cầu. MF04 đưa Guest tới Store, thu phí có điều kiện sau Final QC và gửi QR nhận lại qua email đã xác minh. |
| 5 | My Memories và link người nhận | Dùng ảnh poster làm tâm điểm. Thể hiện riêng trạng thái đọc Digital Memory, PIN và tình trạng sẵn sàng của WebAR. Dùng Keepsake Atelier cho bước chỉnh poster hiện có. |
| 6 | Shared Design và Edit Design từ Cart | Đưa preview công khai vào ngôn ngữ Product Detail. Đồng bộ Edit Design với Preset Studio và giữ revision, đá, chất liệu cùng đích quay lại Cart. |
| 6 | Consultation của Account và Guest | Đồng bộ danh sách cuộc hẹn, hội thoại và trạng thái liên hệ với Profile. Duy trì UI chat hiện có, giữ lựa chọn Guest hoặc Account và bảo toàn đích trở lại sau đăng nhập. |
| 7 | About, Blog và Size Guide | Bám typography và nhịp nội dung của Luminous. About giữ câu chuyện thương hiệu, Blog ưu tiên khả năng đọc, Size Guide ưu tiên thao tác đo và bảng đối chiếu. |
| 7 | Biometric Privacy và Privacy Requests | Dùng bố cục nội dung rõ theo nhu cầu đọc và gửi yêu cầu. Giữ copy chính sách, quyền riêng tư và điều kiện danh tính đang vận hành. |
| 7 | Đăng nhập, xác minh và trạng thái hệ thống | Rà các màn reset mật khẩu, lỗi đăng nhập, 404 và lỗi tải còn dùng khung cũ. Dùng cùng khung điều hướng và form với Profile. Giữ đích quay lại và trạng thái phục hồi theo từng luồng. |
| Luồng mới | Yêu cầu và báo giá Custom trước đặt đơn | Thiết kế trạng thái từ gửi thẩm định đến nhận, chấp nhận hoặc từ chối báo giá. Checkout phải nhận đúng báo giá và revision. Ghép UI sản xuất sau khi kiểm tra contract liên thông Jeweler, Manager và Customer. |

Các lượt cập nhật ảnh cùng một [gallery Customer Web](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html).

## Lượt 1 · Orders và Guest Tracking

- Orders mở rộng theo màn hình desktop. Mỗi đơn giữ ảnh nhẫn ngay cạnh thông tin và nút mở đơn. Bộ lọc nằm trên cùng một thanh với tìm kiếm.
- Guest Tracking dùng nền Glacier, ảnh chiến dịch và typography của Collection. Form dẫn từ email đến OTP, với phản hồi trong bước hiện hành.
- [Kết quả kiểm tra desktop, mobile và ảnh](QA_REPORT.md#customer-rebrand--orders-and-guest-tracking)
- Bảy kiểm thử Orders Gallery và ESLint theo phạm vi thay đổi đã qua. TypeScript toàn repo vẫn báo bốn lỗi có sẵn ở Consultation, Public Ring Estimate, Published Ring Designer và Guest Session Client.

## Lượt 2 · Order Details

- Nền ảnh trong Orders có thêm nếp lụa nhẹ từ bộ ảnh Memora. Layout và ảnh nhẫn đã chọn được giữ nguyên.
- Order Details của Account và Guest đã xác minh dùng chung bố cục mới. Tiến độ và thao tác cần làm nằm gần đầu trang. Vùng ảnh tự xếp cột theo số nhẫn và chuyển sang danh sách trên điện thoại. Order Summary gom giá và giao dịch. Khu chứng từ có nút tải hóa đơn và các tab hồ sơ tại chỗ.
- [Kiểm tra bố cục và luồng chính](QA_REPORT.md#customer-rebrand--order-details)

## Lượt tinh chỉnh · Orders và Order Details

- Orders dùng lại bố cục ảnh lớn bên cạnh hai đơn. Với năm đơn, hàng dưới có hai ảnh. Với sáu đơn, hàng dưới có ba ảnh trên desktop rộng.
- Order Details mở bằng trạng thái và đường tiến độ trên nền xanh đêm. Hóa đơn có mã và nút tải PDF. Khách mở lịch sử khi cần. Thông số nằm sát ảnh từng nhẫn và các khoản phí nằm trong Price breakdown.
- [Order Details toàn trang](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-details) · [Orders](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#orders)

## Lượt 2 · Your Design và tài liệu đơn

- Nút View specifications mở chi tiết đúng nhẫn ngay trong Order Details. Phiên bản hiện hành có thông số và ảnh catalog khi có. Lịch sử và chứng nhận đá thay thế nằm trong tab kế bên khi có dữ liệu. Đường dẫn Your Design hiện hữu vẫn phục vụ các luồng đang dùng nó.
- Order Summary hiện tổng tiền, số dư và các khoản phí. Khách xem lại bản báo giá cũ hoặc duyệt bản cần xác nhận ngay trong đơn. Mỗi giao dịch có một hộp thoại gồm trạng thái, số tiền và nút tải biên nhận khi đã phát hành. Hóa đơn và biên nhận vẫn gắn với đúng đơn và giao dịch.
- [Your Design](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#your-design) · [Tài liệu đơn](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-documents) · [Kiểm chứng](QA_REPORT.md#your-design-and-order-documents)
- Lượt kế tiếp gồm Studio cá nhân hóa sau cọc, rồi thanh toán và giao nhận. Các màn từ Hậu mãi đến trạng thái hệ thống nằm trong bảng đầu tài liệu.

## Studio handoff from Order Details

- Nút Engraving Studio trong hộp thoại thông số hiện giải thích trạng thái. Bật điều hướng sau khi đội Studio giao điểm vào đã chốt. Dùng đúng `orderId`, `ringId`, phiên bản hiện hành và trạng thái cho phép chỉnh từ dữ liệu đã xác thực. Khi quay lại Order Details, phục hồi đúng nhẫn. Không gắn dữ liệu nhạy cảm vào URL.
- Trước khi thu gọn Your Design cũ, kiểm tra đường quay về từ màn chỉnh FP và Text, nháp chưa lưu, xem bản khắc đã khóa, SW chỉ đọc và các liên kết sang Digital Memory. Luồng guest hiện chỉ cho đọc dữ liệu mà hợp đồng đơn khách cung cấp.

[Mốc rebrand](ROUTE_INVENTORY.md) · [Mainflows hiện hành](../../../mainflows/LATEST/README.md) · [MF01 và các hợp đồng còn mở](../mf01/API_CONTRACT_GAPS.md)

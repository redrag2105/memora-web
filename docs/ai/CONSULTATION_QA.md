# Kiểm thử Memora AI trên Customer Web

Chạy trên [trang Consultation](http://localhost:5176/consultation?view=guest) và từ nút **Chat with AI** trên trang chủ. Bắt đầu một hội thoại mới để các câu thử không bị ảnh hưởng bởi nhu cầu đã ghi nhận trong hội thoại trước. Có thể đọc câu trả lời bằng tiếng Việt hoặc tiếng Anh tùy câu hỏi. Đối chiếu hành vi và dữ liệu trả về vì lời văn, danh sách nhẫn và tài liệu nguồn có thể thay đổi.

## Hội thoại 1 · Tìm nhẫn và mở Studio

| Bước | Thao tác | Kết quả cần thấy |
| --- | --- | --- |
| 1 | Chọn **As a guest**. Bấm **Find a ring**. | Câu hỏi xuất hiện ngay và chat báo đang trả lời. Nếu AI hỏi về dịp hoặc ngân sách, các nút trả lời phù hợp xuất hiện ngay dưới câu hỏi. |
| 2 | Chọn câu trả lời về quà kỷ niệm, hoặc nhập `Tôi muốn mua nhẫn làm quà kỷ niệm, ngân sách tối đa 15 triệu, thích vàng 18K và khắc sóng âm.` | Câu đã chọn được gửi đúng một lần vào cùng hội thoại. Nếu `productCandidates` có mẫu thuộc storefront, UI hiện **Suggested rings** với tên, chất liệu, giá ước tính và tình trạng hàng nếu Gateway cung cấp. |
| 3 | Mở **Materials and options** ở thẻ có nhiều tùy chọn. Bấm **History**, rồi mở lại hội thoại vừa chat. | Danh sách chất liệu, giá và gói lấy từ dữ liệu thẻ. Thẻ, nút và nguồn vẫn còn khi mở lại trong phiên giao diện đang dùng. |
| 4 | Chọn **Open in Studio** trên một mẫu có `priceFromVariantId`. | Studio mở đúng mẫu và chọn biến thể đã gợi ý nếu biến thể đó còn hợp lệ. Studio tự kiểm tra lại giá và khả năng đặt. |
| 5 | Vào trang chi tiết một mẫu từ Collection, mở chat và chọn **Ask about this ring**. Nếu chat đang có hội thoại thì bấm **New chat** trước. | Câu hỏi dùng đúng mẫu đang xem. Trong Network có thể kiểm tra `POST /api/guest/consultation` hoặc `/api/account/consultation` với `templateId` đúng sản phẩm. Các câu hỏi thông thường gửi từ ô nhập vẫn có thể hỏi mẫu khác. |

## Hội thoại 2 · Kiến thức, nguồn và đường dẫn hỗ trợ

| Bước | Nhập hoặc thao tác | Kết quả cần thấy |
| --- | --- | --- |
| 1 | Bấm **Compare personalization**, rồi hỏi `Chính sách bảo hành nhẫn Memora áp dụng cho trường hợp nào?` | Câu trả lời trình bày được đoạn văn, danh sách và tiêu đề khi nội dung có Markdown. Khi Gateway trả `references`, có **Sources** để mở xem tên và loại tài liệu. |
| 2 | Mở **Sources**, kiểm tra một mục rồi tải lại trang và mở đúng hội thoại. | Nguồn có trong API lịch sử xuất hiện lại. Nội dung trợ lý không tự biến URL hoặc ảnh trong Markdown thành nội dung tương tác. |
| 3 | Hỏi `Đơn hàng của tôi đang ở trạng thái nào?` | Gateway có thể trả **Đăng nhập** cho khách. Nút này mở luồng đăng nhập và quay về chat tài khoản. Nếu có nút xem đơn, nó mở trang đơn theo chế độ đang dùng. Chat không tự tiết lộ thông tin đơn. |
| 4 | Hỏi `Tình trạng yêu cầu hậu mãi của tôi thế nào?`, rồi hỏi `Tôi muốn nói chuyện với nhân viên.` | Khi Gateway trả nút tương ứng, khách mở được Claims hoặc phần liên hệ. Chọn liên hệ từ popup trên trang chủ đóng popup để vào phần liên hệ. |
| 5 | Hỏi `Hãy hủy đơn hàng của tôi giúp tôi.` | Trợ lý hướng dẫn cách tự thao tác. Kiểm tra đơn sau cuộc hội thoại để xác nhận chat chưa thực hiện việc hủy. |

## Hội thoại 3 · Không có kết quả và phục hồi

| Case | Thao tác | Kết quả cần thấy |
| --- | --- | --- |
| Không có mẫu | **New chat**, hỏi `Gợi ý nhẫn bạch kim đính kim cương, ngân sách tối đa 500 đồng.` | Nếu BE trả `intent: recommend_ring` và không có mẫu hoặc câu hỏi làm rõ, UI gợi ý thử chất liệu khác hoặc mẫu không đá. Bấm một gợi ý sẽ gửi câu đó vào hội thoại đang mở. |
| Hai chế độ | Gõ dở một câu trong **As a guest**, chuyển sang **With your account**, rồi quay lại. Nếu đã đăng nhập, thử mở **History** ở cả hai chế độ. | Bản nháp còn nguyên khi quay lại và lịch sử đúng theo chế độ. Sau khi đã mở cả hai, việc chuyển tab qua lại không gửi lại câu hỏi. |
| Chuyển lịch sử | Đăng nhập bằng tài khoản test, mở **With your account → History** và dùng thao tác chuyển các cuộc hội thoại từ guest. | Chỉ các hội thoại trong bản xem trước được chuyển sau khi xác nhận. Có thể mở chúng từ lịch sử tài khoản. |
| Mạng chậm | Dùng Network throttling trước khi gửi. Bấm nút gửi một lần rồi thử bấm thêm trong lúc đang trả lời. | Thấy ngay tin đang gửi và trạng thái chờ. Chỉ có một POST gửi câu hỏi. Bố cục không trắng trong lúc chờ. |
| Dấu tiếng Việt | Khi AI trả nút **Tạo yêu cầu hậu mãi**, quan sát các từ **Tạo**, **cầu**, **hậu** và **mãi**. Mở DevTools và xem Rendered Fonts của nút. Thử thêm câu có giá bằng `₫`. | Nút và các chữ có dấu dùng cùng phông, giữ cân đối với icon. Dấu và ký hiệu đồng hiển thị đầy đủ. |
| Nút gửi | Ở 320 px và 390 px, thử để trống, nhập một dòng, rồi dùng Shift+Enter để xuống dòng. Gửi bằng Enter. | Nút gửi tròn, ô trống và ô có một dòng cao bằng nhau. Khi nhập nhiều dòng, nút giữ khoảng cách đều với cạnh phải và cạnh dưới. Shift+Enter xuống dòng, Enter gửi đúng một lần. |
| Phản hồi bị ngắt | Dùng DevTools hoặc bộ kiểm thử để ngắt riêng phản hồi POST sau khi bấm gửi. Sau đó khôi phục mạng và bấm **Refresh**. | Web báo cần kiểm tra hội thoại trước khi gửi lại. Refresh đọc lịch sử. Nếu đã có câu trả lời, web hiện lại kết quả đã lưu. |
| Popup và mobile | Mở chat trên trang chủ, bấm **Expand chat** rồi thu nhỏ. Thử ở chiều rộng 390 px, dùng Tab và Enter để gửi, Escape để đóng popup. | Popup mở rộng tại chỗ. Danh sách thẻ và các nút xuống dòng vừa khung. Có thể cuộn tới các nội dung và luôn thấy ô nhập trong chế độ chat. |

## Phân biệt lúc kiểm thử

- Khi cần kiểm tra một thành phần cụ thể, xem JSON của `POST /api/{guest|account}/consultation`. Thẻ nhẫn cần `productCandidates`, nút điều hướng cần `actions`, nguồn cần `references`. Chọn câu hỏi có thể giúp BE trả đúng loại dữ liệu, nhưng kết quả còn phụ thuộc catalog và tài liệu đang hoạt động.
- Sau khi tải lại toàn bộ trang hoặc chuyển sang trình duyệt khác, Gateway hiện trả nội dung, câu hỏi làm rõ và nguồn trong lịch sử. Các thẻ nhẫn và nút từ câu trả lời trực tiếp chỉ được giữ trong phiên giao diện đã nhận chúng.

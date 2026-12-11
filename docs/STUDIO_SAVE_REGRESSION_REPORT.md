# Memora · Báo cáo regression Phase 03.3A

Phase 03.4 áp dụng Save tại chỗ với revision mới nhất. Ảnh và tên action dưới đây ghi lại giao diện Phase 03.3A. [Hành vi hiện hành](STUDIO_SAVE_THUMBNAIL_AND_UX_REPORT.md)

Đối chiếu working tree với `4977bb9d7ba1d35c33e7f5d44d074a42d88c8f92` trên `HungND`. Các ảnh trước và sau được chụp trên Chromium với cùng tình huống Cart được kiểm soát để tái hiện lỗi. Ảnh và log kiểm chứng nằm trong `coverage/phase033a-regression/` tại máy làm việc.

| Triệu chứng | Nguyên nhân trong source | Sau khi sửa |
| --- | --- | --- |
| Thiếu Add second ring | Baseline đã giới hạn Edit từ Cart vào một `draftId`. Trong New Design, điều kiện khóa thao tác tạm thời cũng quyết định có render nút quản lý nhẫn hay không. | Edit có nhãn **Editing cart design**. New Design hiện **Add second ring** khi có một nhẫn và **Manage rings** khi có hai nhẫn. Trạng thái khóa tạm thời chỉ vô hiệu hóa thao tác. |
| Đổi Material nhưng Save changes bị khóa | Header dùng điều kiện ghi Cart để khóa thao tác. Một cấu hình đã thay đổi vẫn có thể thiếu catalog, đá tương thích hoặc quote hiện hành. | So sánh snapshot chỉnh sửa độc lập với điều kiện ghi Cart. Header mở hộp hướng dẫn theo lỗi cụ thể và cho giữ draft cục bộ khi đủ điều kiện. Có quote khớp thì lưu ngay từ bước hiện tại. |
| Gemstone báo Needs review | Khi chưa có danh mục đá, danh sách lựa chọn trống khiến đá đang lưu bị đánh dấu sai là không tương thích. | Tách đang tải, chưa tải được và đã xác minh. Chỉ báo **Needs review** sau khi catalog xác nhận. Giữ lựa chọn gốc và dẫn từ Material đến đúng bước Gemstone. |
| Estimated price hiện dấu gạch | Footer dùng cùng trạng thái rỗng cho nhiều nguyên nhân. Việc giữ estimate seed có thể trình bày giá của cấu hình trước. | Footer hiển thị trạng thái xác minh đá, cần hoàn tất cấu hình, đang tính giá hoặc giá tạm thời chưa có. Retry lấy quote mới. Giá và breakdown tiếp tục lấy từ quote hiện hành hoặc Cart receipt. |
| Engraving sample unavailable | `CartDesignSeed` giữ package `SOUNDWAVE`. Style metadata và SVG mẫu được tải riêng. BFF có thể tải được danh sách style nhưng trả `502` khi lấy hoặc kiểm tra SVG thất bại. Một style phục hồi không còn trong catalog cũng cần được chọn lại. | Khi chưa chọn style, Studio dùng default do API trả về. Preview phân biệt lỗi danh sách và lỗi mẫu, thử lại đúng request và cho trở về default nếu style phục hồi đã bị gỡ. Lỗi preview không làm mất package hay chặn giá và Cart save. |

Validation vật liệu, đá bắt buộc, giá và quyền ghi Cart vẫn đi qua luồng hiện có. Edit ghi đúng `draftId` và revision từ seed, rồi chờ Cart xác nhận bản ghi khớp. Điều hướng khi cấu hình đang lỗi vẫn mở xác nhận. **Keep draft & leave** cất bản nháp cục bộ. **Discard changes** bỏ thay đổi trên thiết bị và giữ Cart item. Hộp hướng dẫn Save dùng chuyển động 180 ms và hỗ trợ cài đặt reduced motion. Rose Gold realism thuộc Phase 03.3B.

## Ảnh Chromium

| Tình huống | Trước | Sau |
| --- | --- | --- |
| Cart edit trên desktop | [Header và giá 1440 px](../coverage/phase033a-regression/before-edit-1440.png) | [Đang xác minh catalog](../coverage/phase033a-regression/after-catalog-loading-1440.png) · [Hướng dẫn sửa đá](../coverage/phase033a-regression/after-edit-1440.png) |
| New Design một hoặc hai nhẫn | | [Một nhẫn 1440 px](../coverage/phase033a-regression/after-new-one-ring-1440.png) · [Hai nhẫn 1440 px](../coverage/phase033a-regression/after-new-two-rings-1440.png) · [Một nhẫn 390 px](../coverage/phase033a-regression/after-new-one-ring-390.png) · [Hai nhẫn 390 px](../coverage/phase033a-regression/after-new-two-rings-390.png) |
| Tải mẫu SoundWave trên mobile | [Thông báo cũ 390 px](../coverage/phase033a-regression/before-engraving-390.png) | [Retry sample 390 px](../coverage/phase033a-regression/after-engraving-error-390.png) |
| Estimate chậm, lưu và rời Studio | | [Updating estimate](../coverage/phase033a-regression/after-estimate-pending-1440.png) · [Saving](../coverage/phase033a-regression/after-save-pending-1440.png) · [Xác nhận khi Back to cart](../coverage/phase033a-regression/after-invalid-leave-390.png) |

## Kiểm chứng

- ESLint trên các file của Phase 03.3A, TypeScript, 530/530 tests và production build Webpack đã qua.
- Chromium kiểm tra thêm nhẫn, huỷ xác nhận, xoá từng nhẫn, đánh số lại và thêm lại. Các kích thước 320, 360, 390, 430 và 1440 px giữ thao tác quản lý nhẫn. Sample tải chậm của Ring 02 không xuất hiện trên Ring 01.
- Chromium mô phỏng catalog và estimate tải chậm, catalog lỗi, đá bắt buộc không tương thích, kích cỡ đang nhập dở, retry estimate và PATCH lỗi. Luồng giữ draft, khôi phục và discard không gửi PATCH. Lưu hợp lệ gửi một PATCH cho mỗi lần thử với đúng draft và revision. Button pending chặn lần bấm lặp và giữ nguyên Canvas. Cart edit không gửi POST tạo thiết kế mới.
- BFF trả `200` cho danh sách SoundWave và cả ba mẫu chính thức `CLASSIC`, `HAIRLINE`, `OSCILLOSCOPE`. Chromium tái hiện lỗi SVG `502`, xác nhận preview lỗi vẫn cho phép lưu cấu hình hợp lệ và dùng **Retry sample** để hiển thị mẫu Classic từ BFF.
- Chromium đo thời lượng mở hộp hướng dẫn Save ở 180 ms và xác nhận tắt hiệu ứng khi bật reduced motion.

## Giới hạn kiểm chứng

Các thao tác ghi Cart trên Chromium dùng response kiểm soát. Chưa có log request của phiên lỗi gốc để xác định nguyên nhân chính xác của SVG trong phiên đó. Phase này dựa vào revision check hiện có tại BFF. Kiểm tra revision nguyên tử ở BE và xác nhận ghi với tài khoản production vẫn là việc mở trong [báo cáo Save and Recovery](STUDIO_SAVE_AND_RECOVERY_REPORT.md).

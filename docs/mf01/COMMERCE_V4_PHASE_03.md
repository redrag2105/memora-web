# Commerce V4 · Phase 03

My Designs dùng dữ liệu thiết bị đã xác thực chủ tài khoản. Tìm theo tên, nguồn, loại, trạng thái và các thông tin cấu hình đang hiển thị. Từ khóa hỗ trợ tiếng Việt có hoặc không dấu. Lọc theo loại và ba phạm vi của Phase 02, sắp xếp theo ngày hoặc tên, rồi chia 8 kết quả mỗi trang. Thumbnail chỉ được gắn cho các hàng trên trang hiện tại.

Session và history giữ trạng thái tìm kiếm, lọc, sắp xếp, trang và preview theo tài khoản. Tham số `design` điều hướng tới trang chứa khóa thiết kế thuộc tài khoản hiện tại. Mục không truy cập được hiển thị thông báo chung. Xóa local giữ xác nhận và kiểm tra phiên bản hiện có. Draft có Cart pointer, trạng thái Cart chưa rõ hoặc liên kết giao dịch không có thao tác xóa.

Các liên kết order chỉ hiển thị khi có bản ghi đúng owner, design và revision. Runtime chưa có read model cho những liên kết này hoặc nguồn xác thực cho Needs your attention, archive/restore và duplicate. Các khả năng đó chưa được bật. Phase 04 chưa triển khai.

Kiểm thử dữ liệu đạt 5/5, bao gồm phân trang với 0, 1, 8, 9, 35 và 100 thiết kế, kẹp trang và tìm tiếng Việt không dấu. Các thao tác Back/Forward, preview từ deep link và việc chuyển focus sau phân trang chưa được kiểm tra qua trình duyệt đăng nhập. Cần tài khoản QA có quyền để xác minh các thao tác này với dữ liệu thật.

# Customer Web · Bàn giao phiên đăng nhập Google

Cập nhật ngày 09/12/2026. Google callback về Gateway của BE. Gateway bàn giao phiên cho máy chủ Customer Web bằng mã dùng một lần.

| Chặng | Địa chỉ | Vai trò |
| --- | --- | --- |
| Google → Gateway | `https://api.memora.style/api/v1/auth/google/callback` | Gateway xác thực tài khoản Google và xử lý phiên phía BE. |
| Gateway → Customer Web | `https://memora.style/api/account/google/callback/{attemptId}` | Gateway nối ID lượt đăng nhập vào URL gốc callback. Máy chủ Web đổi mã bàn giao để tạo phiên của Customer Web. |

## Hợp đồng Web đã xác nhận

BE xác nhận dùng chung các endpoint PKCE. Customer Web đã triển khai theo hợp đồng này. [Phản hồi BE](../../bioring-web-portal/docs/implementation/BE_OAUTH_RESPONSE.md)

| Bước | Xử lý |
| --- | --- |
| Bắt đầu đăng nhập | Next gọi `POST /api/v1/auth/google/mobile/start` với S256 challenge và đúng URL gốc `https://memora.style/api/account/google/callback`. Gateway trả `201`, ID lượt và `authorizationUrl` để trình duyệt mở trực tiếp. Nút đăng nhập gọi route nội bộ Next bằng POST để kiểm tra Origin trước khi tạo lượt. |
| Trả kết quả về Web | Gateway chuyển về callback Web đã đăng ký với `attemptId` trên đường dẫn và `code` hoặc `error` trong query. Web đối chiếu lượt đăng nhập với cookie chứa verifier. |
| Đổi mã qua máy chủ | Next gọi `POST /api/v1/auth/google/mobile/exchange` với `attemptId`, `code` và PKCE verifier. Next giữ access token, refresh cookie và CSRF cookie Gateway trong phiên Web được mã hóa. Refresh và logout dùng cơ chế Account hiện có. |
| Quay lại thao tác trước đó | Customer Web tự lưu và kiểm tra đích nội bộ trước khi bắt đầu đăng nhập. Sau khi tạo phiên, Web đưa khách về đúng Checkout hoặc đơn hàng. |

## Kiểm tra Gateway và Customer Web

Lúc 22:25 ngày 09/12/2026 (giờ Việt Nam), Gateway chấp nhận callback `https://memora.style/api/account/google/callback`. Start trả `201` với lượt PKCE sống 600 giây. Mở URL được cấp trả `302` sang `accounts.google.com`, có cookie state và callback Google là `https://api.memora.style/api/v1/auth/google/callback`.

Đối chiếu lại ngày 10/12/2026.

| Môi trường | Kết quả | Điểm chặn |
| --- | --- | --- |
| `http://localhost:5176` | Sau khi BE bật hỗ trợ test, Gateway trả `201` cho đúng `http://localhost:5176/api/account/google/callback`. URL được cấp trả `302` sang Google. | Giữ `MEMORA_ACCOUNT_ORIGIN=http://localhost:5176` và chạy `npm run dev`. Dùng đúng host và port đó. Đây là cấu hình tạm của BE. |
| `https://memora.style` | Gateway chấp nhận callback Web với `201` và chuyển sang Google với `302`. Lần kiểm tra trước, web công khai trả `404` cho `POST /api/account/google/start` và `GET /api/account/google/callback/{attemptId}`. | Kiểm tra bản đang deploy và ingress của hai route trước khi nghiệm thu bằng tài khoản Google thật. |

Sau khi triển khai, POST start từ cùng origin phải trả `303` sang Gateway. Một GET callback với ID thử và chưa có cookie phải trả `303` về `/auth/error?error=oauth_state_expired`. Đây là cách xác nhận hai route đã đến Next trước khi dùng tài khoản Google để kiểm thử toàn luồng.

`GET /api/v1/auth/csrf` dùng để đọc CSRF của một phiên Gateway đã có refresh cookie. Request công khai chưa có phiên trả `401`. Trong luồng PKCE, Next nhận refresh cookie và CSRF cookie ngay ở bước exchange, rồi dùng chúng cho refresh và logout.

Hai lượt start và exchange đi qua Next nên các request có thể được tính theo IP của Next. Customer Web giữ đích để khách thử lại khi Gateway trả `429`. Giới hạn áp dụng cho Web do BE chốt trước khi nghiệm thu tải cùng lúc.

## Tiêu chí nghiệm thu

- Từ Checkout có hai nhẫn, khách đăng nhập Google và trở lại đúng Checkout với hai nhẫn đã chọn.
- Từ một đơn cần đăng nhập, khách trở lại đúng đơn.
- Khi khách hủy ở Google, web hiện thông báo và giữ đích để thử lại.
- Gateway từ chối mã đã dùng hoặc hết hạn, và khách có thể bắt đầu lại lượt đăng nhập.
- Khi access token hết hạn, Web làm mới phiên và thay cả cookie refresh lẫn cookie CSRF bằng giá trị Gateway vừa cấp.

# Chạy thử Memora Customer Web

Dùng cùng nhánh hoặc commit Customer Web cần nghiệm thu. Mỗi người lấy [`.env.example`](../.env.example) làm mẫu và tạo một file `.env` riêng ở thư mục `bioring-web`. Biến `MEMORA_ACCOUNT_SESSION_SECRET` là khóa riêng của server FE để bảo vệ cookie phiên và xác nhận checkout. Mỗi máy chạy riêng tạo khóa mới. Các máy sử dụng chung một bản web đã triển khai dùng khóa của bản đó.

## Tạo cấu hình trên Windows

Mở PowerShell tại thư mục chứa `package.json` và chạy đoạn dưới đây. Lệnh dừng nếu máy đã có `.env`. API mặc định trỏ tới Gateway công khai của Memora.

```powershell
if (Test-Path -LiteralPath '.env') {
  throw 'Đã có .env. Hãy kiểm tra các biến trong file hiện tại.'
}

$memoraSessionKey = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
if ($LASTEXITCODE -ne 0 -or $memoraSessionKey -notmatch '^[0-9a-f]{64}$') {
  throw 'Không tạo được khóa phiên. Kiểm tra lại Node.js.'
}

$memoraTestEnv = @"
MEMORA_PUBLIC_API_BASE_URL=https://api.memora.style/api/v1
MEMORA_ACCOUNT_API_BASE_URL=https://api.memora.style/api/v1
MEMORA_ACCOUNT_ORIGIN=http://localhost:5176
MEMORA_ACCOUNT_SESSION_SECRET=$memoraSessionKey
MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN=
"@
New-Item -Path '.env' -ItemType File -Value $memoraTestEnv -ErrorAction Stop | Out-Null
Remove-Variable memoraSessionKey, memoraTestEnv
```

```sh
npm ci
npm run dev
```

Mở [Collection](http://localhost:5176/collection), [Cart](http://localhost:5176/cart) hoặc [My Memora](http://localhost:5176/profile). Dùng đúng `localhost:5176` để khớp với `MEMORA_ACCOUNT_ORIGIN`. Khởi động lại dev server sau khi đổi `.env`.

## Nghiệm thu theo luồng

| Luồng | Cấu hình và dữ liệu cần dùng |
| --- | --- |
| Collection, Studio và xem giá | Dùng Gateway công khai như đoạn trên. Nếu đội có Gateway test riêng, điền URL kết thúc bằng `/api/v1` vào hai biến API để cùng đọc một bộ dữ liệu. |
| Đăng nhập bằng email và mật khẩu | Dùng tài khoản khách test tại Gateway đang cấu hình. Mở My Memora để đăng nhập. |
| Đăng nhập bằng Google | Dùng bản web HTTPS và Gateway đã cho phép đúng callback `<MEMORA_ACCOUNT_ORIGIN>/api/account/google/callback`. Thử từ Checkout hoặc Order Status để đối chiếu trang quay lại. Xem [luồng bàn giao phiên Web](BE_GOOGLE_SIGN_IN_HANDOFF.md) để kiểm tra allowlist trước. |
| Tạo đơn, email OTP hoặc PayOS | Dùng Gateway test và dữ liệu do đội cung cấp. Chọn đúng tài khoản hoặc email test trước khi chạy luồng ghi đơn và thanh toán. |
| Tải audio SoundWave | Điền `MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN` bằng origin HTTPS của `uploadUrl` do Gateway test trả về, ví dụ `https://storage.memora.style` nếu đúng host được cấp. Storage cần cho phép browser gửi `PUT` từ origin của web test. Khi chỉ kiểm thử các luồng khác, có thể để biến này trống. |

File `.env` được Git bỏ qua. Khi dùng chung một bản web đã chạy, gửi URL web và thông tin tài khoản test qua kênh nội bộ phù hợp.

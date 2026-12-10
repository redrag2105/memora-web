# Memora Web · Phase 01

Baseline `e409ff8aa5976b72979ac1421391cea02582044f` trên `HungND`. Ngày 10/12/2026.

## Hệ thống nút

| Hành động | Trước | Sau |
| --- | --- | --- |
| Primary | Studio có nút vuông. Một số nút Account, Cart và marketing dùng pill, hiệu ứng và cỡ chữ riêng. | `customer-primary` dùng nền navy. `customer-inverse` dùng nền sáng trên vùng marketing tối. |
| Secondary | Nhiều helper tự định nghĩa padding, border và màu. | `customer-secondary` dùng viền mảnh và nền sáng. `customer-inverse-secondary` dành cho nền tối. |
| Tertiary | Back, Edit, Refresh và View dùng nhiều biến thể outline và text tự viết. | `customer-tertiary` dùng chữ và gạch chân. Link vẫn là link, action vẫn là button. |
| Destructive | Một số action xóa dùng cùng lớp với Save hoặc Cancel. | `customer-danger-link` dành cho điểm mở hành động hủy/xóa. `customer-destructive` dành cho xác nhận phá hủy trong dialog. |
| Icon | Nút tròn và vuông dùng kích thước khác nhau, có chỗ chưa có focus rõ. | `customer-icon` dùng cùng bán kính và trạng thái. Icon-only có accessible name qua label hoặc văn bản ẩn. |

`--radius-action` là token 6px trong theme. `Button` và `buttonVariants` dùng token này. Các kích thước customer là 36px, 44px và 48px cho nút chữ, 36×36px hoặc 44×44px cho icon. Nút chữ dùng font sans-serif sẵn có, semibold, 13/14/15px, có thể cao hơn khi nhãn xuống dòng. Các variant và size tổng quát cũ vẫn được hỗ trợ.

Hover, pressed và focus dùng màu, viền và outline với chuyển màu 150ms, tắt chuyển động theo reduced motion. Native disabled chặn activation. `pending` dùng trực tiếp state từ controller, giữ vùng cho cả hai nhãn, thêm spinner ẩn với screen reader, cập nhật `aria-busy` và giữ native `disabled`. `asChild` giữ cấu trúc Radix Slot và thẻ con. Các màn cần tải thêm dữ liệu sử dụng Skeleton chung trong vùng nội dung.

## Phạm vi đã rà và thay đổi

- Studio dùng chung trọng số cho Back, Continue, Add to cart, Edit, Add second ring, nút camera, nút chỉnh size và chức năng mở picker. Position, size và nút đổi nhẫn vẫn là control chọn có trạng thái riêng. Các swatch tròn, thanh bước, tabs, radio, checkbox và slider giữ hình dạng theo chức năng.
- Cart và Checkout dùng nút chính 48px, trình đơn mở thao tác xóa và xác nhận đỏ. Kích thước placeholder đồng nhất với CTA. Quyền lưu, xóa, chọn nhẫn và gửi Checkout vẫn dựa trên điều kiện đã có.
- Orders, Ring Folio và Claims dùng helper lấy style từ Button, phân biệt View/Back/Refresh, Check/Edit, Confirm/Save, và điểm mở hủy. Quote, PayOS, cancellation và claim tiếp tục dùng cùng handler và điều kiện. Nút từ chối báo giá giữ treatment phụ, tách rõ với xác nhận hủy đơn.
- Home, About, Collection, Product Detail, Consultation, Profile, thông tin Memory và các màn xác minh dùng variants chung. Hình capsule của navbar, tab chat gắn cạnh màn hình, nút Browse Rings quỹ đạo và điều khiển carousel theo vòng vẫn giữ vì là phần của hình dáng và chuyển động riêng. Các nút trong overlay dùng cùng variant; bố cục, focus trap và Escape vẫn do Radix đảm nhiệm.
- Các helper `tw.btnPrimary`, `tw.btnOutline` và `studioPill` được bỏ. `studioSelection` phục vụ lựa chọn. `order-actions.ts` giữ helper nhỏ cho thứ bậc hành động. Auth form, claim details, consultation controls/transport và product notes được tách theo trách nhiệm để giới hạn kích thước tệp.
- Các màn prototype Studio cũ và navbar cũ không nằm trên đường chạy chính hiện tại. Một số control có hình dạng riêng ở những màn đó vẫn tồn tại. Các SVG, GLB, bộ máy định giá và contract nghiệp vụ không có thay đổi trong phase này.

## Ảnh trước và sau

| Màn hình | Desktop 1440px | Mobile 390px |
| --- | --- | --- |
| Home | [Trước](../coverage/button-phase/before-home-1440.png) · [Sau](../coverage/button-phase/after-home-1440.png) | [Trước](../coverage/button-phase/before-home-390.png) · [Sau](../coverage/button-phase/after-home-390.png) |
| Studio | [Trước](../coverage/button-phase/before-studio-1440.png) · [Sau](../coverage/button-phase/after-studio-1440.png) | [Trước](../coverage/button-phase/before-studio-390.png) · [Sau](../coverage/button-phase/after-studio-390.png) |
| Profile | [Trước](../coverage/button-phase/before-profile-1440.png) · [Sau](../coverage/button-phase/after-profile-1440.png) | [Trước](../coverage/button-phase/before-profile-390.png) · [Sau](../coverage/button-phase/after-profile-390.png) |

Các ảnh nằm trong thư mục QA cục bộ `coverage/button-phase/`.

Ảnh bổ sung ở 390 px. [Đăng nhập đang gửi](../coverage/button-phase/after-profile-pending-390.png) · [Picker đang tải](../coverage/button-phase/after-studio-picker-loading-390.png) · [Xác nhận xóa nhẫn](../coverage/button-phase/after-cart-confirmation-390.png) · [Checkout](../coverage/button-phase/after-checkout-account-390.png) · [Payment Review đang tải](../coverage/button-phase/after-payment-loading-390.png) · [Payment Review đã tải](../coverage/button-phase/after-payment-review-390.png)

## Xác minh

- ESLint trên các tệp sửa, `tsc --noEmit`, 484 test và `npm run build -- --webpack` đều qua. Build tạo lại Next type declarations. Lần kiểm TypeScript đầu tiên bắt được khai báo cũ của route OAuth đã đổi ở baseline và các import cần điều chỉnh khi tách giao diện.
- Chromium kiểm các khung 1920, 1536, 1440, 1366, 1280, 430, 390, 360 và 320 px cho các màn tiêu biểu. Kiểm tra 125% dùng chiều rộng CSS tương đương 1152 px ở mốc 1440 px. Kiểm tra focus bàn phím, Escape trả focus và reduced motion.
- Với phản hồi có độ trễ, đăng nhập giữ chiều rộng/chiều cao và chỉ gửi một request. Studio mở picker và hiện skeleton ngay, sau đó hiển thị lỗi có Try again. Các bước Material, Gemstone và Ring Size giữ điều hướng, nút size hiển thị 44×44 px.
- Fixture Cart và Checkout kiểm giới hạn hai nhẫn, chuyển link thật, lỗi làm mới, xác minh email, xác nhận đơn, hết hạn báo giá, và xóa có xác nhận. Nút Place order giữ chiều cao khi request đang chạy. Fixture Payment Review xác minh skeleton, một POST theo snapshot khi bấm lặp, CTA giữ kích thước và hiển thị đường phục hồi sau 503.
- Màn Studio được kiểm trên dev vì production server chạy trong sandbox trả `EACCES` khi gọi Catalog. Browser headless không tải được 3D ở lượt này. Các giao dịch PayOS, Google OAuth, gửi đơn, Quote, Claim và thao tác bảo vệ trên Gateway thật vẫn cần tài khoản và dữ liệu kiểm thử được cấp. Kiểm thử trình duyệt dùng phản hồi kiểm soát cho các thao tác ghi.

## Tệp

| Thư mục | Tệp sửa hoặc thêm |
| --- | --- |
| `app/` | `globals.css` |
| `app/(marketing)/about/` | `page.tsx` |
| `app/(marketing)/cart/` | `page.tsx` |
| `app/(marketing)/design/shared/` | `page.tsx` |
| `components/account/` | `account-claim-cancellation.tsx`, `account-claims.tsx`, `account-consultation.tsx`, `account-design-review.tsx`, `account-memory-cards.tsx`, `account-order-quote.tsx`, `account-ring-draft.tsx`, `account-soundwave-check.tsx`, `account-soundwave-upload.tsx`, `account-unavailable.tsx`, `consent-withdrawal.tsx`, `consultation-launcher.tsx`, `consultation-workspace.tsx`, `data-rights-request.tsx`, `guest-orders.tsx`, `memora-account.tsx`, `memory-first-photo.tsx`, `memory-pin-reset.tsx`, `memory-pin-settings.tsx`, `order-cancellation-request.tsx`, `order-pay-os-payment.tsx`, `pre-production-cancellation.tsx`, `account-auth-form.tsx`, `account-claim-detail.tsx`, `consultation-controls.tsx`, `consultation-transport.ts` |
| `components/account/orders/` | `account-order-overview.tsx`, `guest-order-overview.tsx`, `guest-order-verification.tsx`, `order-actions.ts`, `order-gallery-controls.tsx`, `ring-folio.tsx` |
| `components/cart/` | `cart-controls.tsx`, `cart-layout.tsx`, `cart-place-order.tsx`, `checkout-page.tsx`, `design-code-actions.tsx`, `design-code-ticket.tsx` |
| `components/collection/` | `certified-stone-picker.tsx`, `collection-split-slider.tsx` |
| `components/collection/product/` | `collection-detail-page.tsx`, `product-detail-page.tsx`, `product-detail-notes.tsx` |
| `components/landing/` | `design-code-lookup.tsx` |
| `components/landing/sections/` | `avant-hero.tsx` |
| `components/orders/` | `fingerprint-placement-check.tsx`, `soundwave-source-input.tsx` |
| `components/shared/` | `unsaved-changes-dialog.tsx` |
| `components/shop/` | `magnetic-button.tsx`, `ring-studio-page.tsx` |
| `components/shop/designer/` | `cart-sync-dialog.tsx`, `design-code-modal.tsx`, `published-ring-picker.tsx` |
| `components/shop/designer/editorial/` | `studio-controls.tsx`, `studio-layout.tsx`, `studio-product-stage.tsx`, `studio-review.tsx` |
| `components/shop/designer/panels/` | `published-gemstone-panel.tsx`, `published-options.tsx`, `published-size-panel.tsx`, `ready-panel.tsx` |
| `components/sizing/` | `size-guide-page.tsx` |
| `components/ui/` | `alert-dialog.tsx`, `button.tsx`, `customer-access.tsx`, `dialog.tsx`, `sheet.tsx` |
| `lib/ui/` | `memora-tw.ts` |

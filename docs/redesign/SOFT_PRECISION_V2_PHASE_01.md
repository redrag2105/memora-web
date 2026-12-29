# Soft Precision V2 · Phase 01

Hợp đồng này ghi quyết định đã duyệt trong Soft Precision V2 Master Implementation Prompt. Phase 00 kiểm kê tại `dev` SHA `f0b5ecb`. Hợp đồng áp dụng theo vai trò và bề mặt thực tế. Phase 02 sẽ triển khai trên `components/ui/button.tsx` và xác minh mẫu component trước khi áp dụng cho route.

## Vai trò, bề mặt và mật độ

| Trục | Quy ước |
| --- | --- |
| Vai trò | `primary` dẫn tới thao tác chính trong một quyết định, `secondary` hỗ trợ, `tertiary` dùng cho thao tác nhẹ. `destructive` mô tả tác động gây mất dữ liệu hoặc thay đổi khó đảo ngược. `icon` dùng khi biểu tượng đủ thể hiện thao tác và có nhãn truy cập. |
| Bề mặt | Theo theme của bề mặt chứa nút, có thể khai báo ngữ cảnh sáng hoặc tối khi panel khác theme trang. Với ảnh, video, gradient hoặc 3D, chọn tông cố định dựa trên vùng đặt nút ở các viewport và khung hình đại diện. Nếu cần, dùng lớp nền cục bộ dưới nhóm nút. |
| Mật độ | `compact`, `standard`, `prominent`. Nút ngang hàng dùng cùng mật độ và khoảng cách 10–12px. Cách phần mô tả 20–24px khi bố cục cho phép. Nút rộng theo nội dung trên desktop, toàn chiều ngang khi cần trong vùng thanh toán, biên tập hoặc màn nhỏ. |
| Điều khiển cấu trúc | Giữ hành vi và style của tab, segment, switch, select, pagination, nút đóng, reel, điều hướng, điều khiển camera và canvas. Liên kết nội văn tiếp tục dùng underline. Brand/provider button có thể dùng ngoại lệ có ghi nhận. |

| Mật độ | Chiều cao tối thiểu | Bán kính | Padding ngang | Nhãn Manrope |
| --- | ---: | ---: | ---: | --- |
| Compact | 44px | 16px | 16px | 14px / 650 |
| Standard | 48px | 16px | 20px | 15px / 650 |
| Prominent | 52–54px | 18px | 24px | 16px / 650–700 |
| Icon-only | Vùng tương tác 44×44px | Tròn khi phù hợp | Căn tâm | Icon 20px, nhãn qua ARIA |

Nhãn văn bản dùng line-height 1.35, Standard dùng padding dọc 11–12px. Cho phép xuống dòng trên màn 320px. Dùng Manrope local đã khai báo ở `app/luminous-tokens.css`. Xác minh đúng weight và glyph tiếng Việt, ký hiệu `₫`. Giữ màu, kiểu chữ và bán kính của nội dung xung quanh. Token bán kính hành động mới dùng 16px và 18px, tách khỏi `--radius-action` hiện có.

## Màu và trạng thái

| Vai trò | Trên bề mặt sáng | Trên bề mặt tối |
| --- | --- | --- |
| Primary | Nền và viền `#142B40`, chữ `#FFFDF8`. Hover `#203E55`, active `#0D2234`. Shadow tùy chọn `0 2px 6px rgb(20 43 64 / 0.09)`. | Nền và viền `#FFFDF8`, chữ `#142B40`. Hover `#EDE5D7`, active `#DCD3C2`. |
| Secondary | Nền đục `#FFFDF8`, chữ `#142B40`, viền `#647582`. Dùng `#435766` trên glacier đậm, nền be hoặc vùng sáng nhiều chi tiết. Hover `#EDEFF0` hoặc `#F2ECE3` cho tông ấm. Active `#E0E7EA`. | Nền `#19384C`, chữ `#FFFDF8`, viền `#B2C2CD`. Hover `#23435C`, viền `#FFFDF8` nếu cần. Dùng nền cục bộ phù hợp nếu biên thiếu tương phản. |
| Tertiary | Chữ `#142B40` hoặc ink đậm hơn. Underline cho liên kết, offset 4px. Nền trung tính cục bộ nếu cần phản hồi hover. | Chữ `#FFFDF8` hoặc màu sáng đủ tương phản. Giữ underline cho liên kết. |
| Destructive | Chữ hoặc viền `#8B3034`. Xác nhận thao tác không thể đảo ngược dùng nền đặc `#8B3034`, chữ ivory. | Chữ hoặc viền `#EFC1C0`. Xác nhận dùng nền `#8B3034` và chữ ivory, thêm viền sáng khi cần phân biệt trên nền tối. |
| Disabled | Nền `#E6EBED`, chữ `#4E6070`, viền `#A0ABB3`. | Nền `#263E50`, chữ `#BECBD2`, viền `#546977`. |
| Focus | Outline 2px `#2149B5`, offset 3px. | Outline 2px `#F5D69C`, offset 3px. |

Checkout, Add to bag và payment dùng primary navy hoặc ivory theo bề mặt. `customer-purchase` tiếp tục tương thích cho đến lượt chuyển đổi. Giữ burgundy trong các vai trò đã được duyệt như destructive hoặc điểm nhấn. Nếu có duyệt riêng yêu cầu commerce burgundy, ghi xung đột để người dùng quyết định trước khi đổi. Dùng vàng cho nhận diện và trạng thái có ý nghĩa, kể cả badge chỉ khi có số lượng được xác thực.

### Đối chiếu tương phản

Tỷ lệ dưới đây tính từ RGB sRGB đặc với độ chói tương đối. Kiểm nghiệm qua composite thực tế ở Phase 02, gồm ảnh, alpha, gradient, focus và forced-colors. Mục tiêu nhãn thường ≥4,5:1, chữ lớn ≥3:1 và biên/focus cần nhận diện ≥3:1. Mục tiêu vùng chạm của Memora là 44×44px. [WCAG 2.2 · Contrast Minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum) · [Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

| Cặp kiểm tra | Tỷ lệ | Quyết định |
| --- | ---: | --- |
| Ivory `#FFFDF8` / navy `#142B40` | 14,25:1 | Nhãn primary sáng/tối. |
| Fill navy / porcelain, glacier, glacier đậm | 13,42 / 11,37 / 6,84:1 | Biên primary sáng. |
| Viền `#647582` / porcelain, glacier, glacier đậm | 4,41 / 3,74 / 2,25:1 | Dùng `#435766` trên glacier đậm để đạt 3,55:1. |
| Viền `#435766` / be `#E5D7BF` | 5,30:1 | Secondary trên vùng Studio be. |
| Ivory / `#10293C`, `#3B6780`, `#7196A8` | 14,71 / 6,01 / 3,12:1 | Trên `#7196A8`, dùng cho biên khi phù hợp. Chữ ivory cần nền tối hơn. |
| Viền `#B2C2CD` / `#3B6780`, `#7196A8` | 3,34 / 1,73:1 | Vùng tối vừa cần viền tăng tương phản hoặc lớp nền cục bộ. |
| Ivory / burgundy `#8B3034` | 8,04:1 | Nhãn xác nhận destructive. |
| Nhãn disabled sáng / tối trên fill tương ứng | 5,41 / 6,71:1 | Giữ khả năng đọc và lý do bị chặn. |
| Focus sáng trên `#93B7CF`, focus tối trên `#3B6780` | 3,69 / 4,36:1 | Kiểm tra mép outline trong giao diện thật. |

## Tương tác và biểu tượng

- Dùng nút cho thay đổi trạng thái hoặc submit. Dùng liên kết cho điều hướng. `Button asChild` tiếp tục giữ ref, URL, prefetch, `onNavigate`, và tránh phần tử tương tác lồng nhau. Giữ `type` của caller. Khi vô hiệu hóa điều hướng cần chặn kích hoạt cả từ pointer và bàn phím.
- Hover chỉ cho pointer phù hợp. Dùng `--luminous-ease` 160–200ms cho màu nền, viền và text. Active đổi màu hoặc inset nhẹ. Focus xuất hiện ngay. Tắt chuyển động trang trí theo reduced motion. Giữ chuyển cảnh GSAP, Lenis, vòng quay 3D và vị trí tâm hiện có.
- Pending giữ hình học, khoảng cách và kích thước từ label dài nhất bằng grid hiện có. Đặt `aria-busy`, disabled thực và trạng thái đọc được, icon loader 16px khi phù hợp. Dùng nền primary khi đang thực thi nếu cần. Lý do disabled nằm gần nút, giữ hướng khắc phục và phân biệt với error hoặc pending.
- Icons Lucide 16–18px trong nút thông thường, 20px khi prominent hoặc icon-only, cách nhãn 8px, cùng màu nhãn. Giữ mũi tên khi dẫn thật tới bước sau hoặc về trước, chevron cho reel/disclosure, kính lúp cho tìm kiếm, Plus khi tạo thêm đối tượng, Download khi tải và mở tab mới khi thật sự có ngữ cảnh riêng. Save, Apply, Checkout, View details, Service requests và Confirm dùng nhãn đủ ý. Ẩn icon trang trí khỏi cây truy cập.
- Một primary cho mỗi quyết định. Công cụ tìm kiếm ở header thường là secondary khi stage đã có tác vụ chính. Chỉ xem Find là primary nếu tìm kiếm là mục đích hiện tại. Chip/filter đang mở dùng pressed/expanded. Hộp thoại không thể đảo ngược ưu tiên focus lựa chọn an toàn.

## Áp dụng theo bề mặt

| Bề mặt | Quyết định cần kiểm chứng |
| --- | --- |
| Orders, My Designs, My Jewelry | Navy trên ivory/glacier. Secondary viền đậm ở vùng glacier bão hòa. Tác vụ của đối tượng đang chọn ưu tiên hơn tiện ích header. Loading, empty, error và ready giữ cùng logic thứ bậc. |
| Studio | Navy/ivory trên panel cream và be. Dùng tông đảo trong toolbar tối khi là CTA. Bảo toàn vị trí nút, ảnh, 3D, điều khiển camera, quyền và trạng thái Save. |
| Bag, Checkout | Navy trên biên nhận sáng. Ivory khi dock hoặc bề mặt thanh toán tối. Giữ giá trị, tiền tệ, điều kiện payment và receipt. |
| Landing, Collection, PDP | Chọn tông theo vùng ảnh hoặc video sau khi đo các khung hình. Giữ asset, composition, carousel, hành động mở gallery và nội dung cạnh CTA. |
| Claims, Memory, Account, Auth, Dialog | Đo trên bề mặt trực tiếp của form hoặc dialog. Bảo toàn provider brand, quyền, intent destructive, lỗi và focus. |

## Tương thích và cổng duyệt

Phase 02 dùng một nền tảng `Button`. Giữ aliases và tập `default`, `outline`, `ghost` theo tương thích giải pháp hiện có. Ánh xạ `customer-primary/secondary/tertiary` theo vai trò cùng tên. `customer-inverse*` là vai trò theo bề mặt tối, `customer-purchase` dùng primary theo bề mặt, `customer-destructive/danger-link` giữ intent. `editorial-*`, `sculptural-*` và `ActionMedallion` được xét theo caller. Giữ các selector liên quan tới chuyển động trước khi thay class. Phase 01 chỉ chốt hợp đồng CTA.

Kiểm chứng Phase 02 cần specimen cô lập cho cream, glacier, dark và ảnh. Gồm Save, Service requests và Checkout, các mật độ, focus, pending, disabled, touch, forced-colors và reduced motion. So với CSS/composite baseline và đo độ ổn định trước/sau khi pending. Quét tác vụ còn chưa migrate và đối chiếu các selector được bảo vệ. Bắt đầu Phase 02 sau khi người dùng duyệt.

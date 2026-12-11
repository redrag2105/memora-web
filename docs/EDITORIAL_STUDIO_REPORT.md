# Bàn giao Memora Editorial Ring Studio

## Kiến trúc và phạm vi

- Triển khai trên `HungND` tại Web commit tham chiếu `9a0556a1`, trên các thay đổi đã có trong working tree. Studio published và Edit Design dùng chung bố cục mới với các URL và BFF hiện hành.
- Studio cũ đặt header, bộ chuyển nhẫn và bottom sheet lên Canvas toàn màn hình. Layout mới đặt header trong flow và chia thành ba vùng ở desktop. Tablet đủ rộng dùng thanh bước ngang và hai cột. Màn hình hẹp xếp vùng xem nhẫn trên phần cấu hình, với giá và thao tác ở thanh cuối. Desktop cuộn riêng nội dung cấu hình. Kích thước Canvas do grid điều khiển.
- Header dùng Memora wordmark. Picker dùng lại ba lối vào từ bộ sưu tập hiện tại, duyệt bộ sưu tập và Cart. Ảnh sản phẩm lấy từ catalog đã công bố. Nhẫn thứ hai có bước gần nhất, trạng thái cấu hình và báo giá riêng. Với nhẫn đã lưu, Review hiển thị thông tin Cart trả về và giữ khóa chỉnh sửa.
- Khách xác nhận trước khi bỏ Ring 02 khỏi Studio. Nhẫn đã có receipt hoặc chọn từ Cart vẫn nằm trong Cart. Remove và Add second ring ẩn trong lúc ghi hoặc khi cần kiểm tra Cart. Edit Design chỉ có một draft với revision gốc. Continue to checkout đi thẳng qua handoff hiện hành với đúng một hoặc hai draft.

## File triển khai

| Khu vực | File |
| --- | --- |
| Điều phối | `components/shop/designer/published-ring-designer.tsx`, `published-ring-picker.tsx` |
| Bố cục mới | `components/shop/designer/editorial/studio-layout.tsx`, `studio-review.tsx`, `studio-product-stage.tsx` |
| Cấu hình và dữ liệu | `components/collection/public-ring-estimate.tsx`, `use-catalog-request.ts`, `certified-stone-picker.tsx`, `components/shop/designer/panels/published-options.tsx`, `published-size-panel.tsx` |
| Ví dụ và sizing | `components/shop/designer/engraving-examples.tsx`, `components/sizing/size-guide-page.tsx`, `lib/catalog/studio-size.ts`, `lib/studio-size.test.mjs` |
| 3D và loading | `components/collection/public-ring-canvas.tsx`, `catalog-route-loading.tsx`, `components/showcase/ring-canvas-error-boundary.tsx` |

Các phần dùng lại gồm Radix Dialog và Dropdown, MemoraLogo, định dạng VND, Catalog request cache, CertifiedStonePicker, EngravingExamples, StudioBenefitPreview, StudioModelLoading, GLTF loader, đèn môi trường của public preview, error boundary và các coordinator Cart/Checkout. Bottom sheet và hook chuyển chiều cao vẫn phục vụ các màn hình cũ.

## Ring Size và validation

- Đã đọc chín file nguồn Mobile ở đúng commit `44cacfdb63e0abbdac79e1d052299d98dcb70cff`, gồm picker, panel điều khiển, helpers, test, bảng quy đổi và màn hình hướng dẫn. Web port bố cục nút trừ/cộng, ô số, hàng chip cuộn ngang, trạng thái chọn và lối vào hướng dẫn đo. [Mobile RingSizePicker](https://github.com/redrag2105/memora-mobile/blob/44cacfdb63e0abbdac79e1d052299d98dcb70cff/src/components/ring-studio/basic-specs/RingSizePicker.tsx)
- Mobile ghi Size 12 là 52 mm chu vi và 16,5 mm đường kính, đồng thời thiếu Size 14. Bảng Web cũ ghi 56,9 mm và 18,1 mm. Studio dùng `standardSize`, `minSize`, `maxSize` và API estimate. Chip là lối tắt nằm trong khoảng công bố. Ô nhập giữ số thập phân, và nút trừ/cộng chuyển tới chip liền kề. Size cố định dùng ô chỉ đọc. Hướng dẫn đo mở ở tab riêng và giữ lại cấu hình. Studio bỏ thông số mm và chưa ánh xạ kết quả từ bộ quy đổi của trang Sizing. [Mobile studioMeasure.ts](https://github.com/redrag2105/memora-mobile/blob/44cacfdb63e0abbdac79e1d052299d98dcb70cff/src/constants/studioMeasure.ts)
- Review chỉ mở thao tác lưu hoặc checkout khi khớp quote hiện tại. Giá cũ hiện trong lúc cập nhật, có nhãn trạng thái. Lỗi báo giá có Retry. Review hiển thị giá cho từng nhẫn và tổng khi có đủ giá hiện hành. Ước tính phí điều chỉnh cỡ, đá, package và care đọc từ API.
- Gemstone phân biệt metadata đang tải, lỗi, không tương thích, tồn kho và chứng thư thiếu giá. Studio giữ vị trí từ Catalog, yêu cầu xem lại đá khi đổi kim loại, và chặn trùng certificate khi có ID của hai lựa chọn. Tóm tắt Account Cart chỉ có số lượng đá. Checkout vẫn kiểm tra các draft đã chọn.
- Package, quyền lợi Digital Memory và care nằm ở từng nhóm trong Personalization. Ví dụ minh họa dùng SVG và code trả về từ API. Bảy code hiện hành có bản tiếng Anh. Nội dung Catalog ngoài mapping giữ nhãn nguồn.

## 3D và motion

- Studio dùng public GLB viewer với một Canvas đang hoạt động. Model được chuẩn hóa và camera fit theo bounds cùng aspect ratio của vùng Stage. Đổi material giữ góc nhìn và zoom. Viewer có kéo xoay, phím mũi tên, zoom, reset và auto-rotate.
- Ánh sáng phòng chụp dùng môi trường phản xạ trung tính, lightformer bù sáng mặt dưới, roughness và metalness cho lớp kim loại, với tone mapping mặc định của R3F. Hồ sơ màu đạt mức minh họa sản phẩm. Stage tắt mesh mẫu đá/bản khắc, vì Catalog chưa xác minh geometry của lựa chọn thật. Hiển thị riêng trạng thái route, lúc tải 3D, model thiếu và lỗi GLB/WebGL.
- GSAP chuyển nội dung bước trong 220 ms, fade model khi sẵn sàng trong 280 ms và chuyển màu trong 300 ms. Animation chỉ chạy trong phạm vi component và được dọn khi thay đổi. Reduced motion bỏ các chuyển cảnh tự động. Canvas dùng demand render khi tắt auto-rotate, IBL 128 px, DPR tối đa 1,5 và không đổ bóng theo frame.

## Ảnh Chromium

| Bước | Desktop 1440 × 900 | Tablet 768 × 1024 | Mobile 390 × 844 |
| --- | --- | --- | --- |
| Material | [Ảnh](../coverage/editorial-studio/1440-01.png) | [Ảnh](../coverage/editorial-studio/768-01.png) | [Bố cục](../coverage/editorial-studio/390-01.png) · [Cấu hình](../coverage/editorial-studio/390-01-configuration.png) |
| Gemstone | [Ảnh](../coverage/editorial-studio/1440-02.png) | [Ảnh](../coverage/editorial-studio/768-02.png) | [Bố cục](../coverage/editorial-studio/390-02.png) · [Cấu hình](../coverage/editorial-studio/390-02-configuration.png) |
| Ring Size | [Ảnh](../coverage/editorial-studio/1440-03.png) | [Ảnh](../coverage/editorial-studio/768-03.png) | [Bố cục](../coverage/editorial-studio/390-03.png) · [Cấu hình](../coverage/editorial-studio/390-03-configuration.png) |
| Personalization | [Ảnh](../coverage/editorial-studio/1440-04.png) | [Ảnh](../coverage/editorial-studio/768-04.png) | [Bố cục](../coverage/editorial-studio/390-04.png) · [Cấu hình](../coverage/editorial-studio/390-04-configuration.png) |
| Review | [Hai nhẫn](../coverage/editorial-studio/1440-two-rings-review.png) | [Ảnh](../coverage/editorial-studio/768-05.png) | [Bố cục](../coverage/editorial-studio/390-05.png) · [Cấu hình](../coverage/editorial-studio/390-05-configuration.png) |

Các ảnh QA nằm trong `coverage/` của working tree.

## Tinh chỉnh Editorial Studio trên `a7ee12c`

- **Ruler.** Desktop có năm vạch chính neo sát mép trái và ba vạch phụ cố định giữa các bước. Mỗi hàng dành sẵn chiều cao và khoảng dịch cho tiêu đề serif cùng tóm tắt. Tablet và mobile dùng thanh bước ngang từ cùng trạng thái điều hướng. Điều khiển bàn phím có viền focus riêng. Tóm tắt Review dùng hướng dẫn kiểm tra thiết kế và trạng thái đã lưu.
- **Motion.** GSAP chạy đồng thời vạch cũ và mới bằng `scaleX` neo bên trái, opacity lớp mực và transform của cụm chữ. Các tween dài 320/210/260 ms và dùng `overwrite: "auto"` để tiếp tục từ vị trí đang hiển thị khi chọn nhanh. Nội dung panel vào trong 200 ms. Giá và CTA nằm ngoài nội dung chuyển động. Hook theo dõi bước hiện tại, dọn GSAP context khi unmount và cập nhật tức thời với reduced motion.
- **Bề mặt.** Workspace dùng một radial champagne dưới ruler và Canvas alpha. Panel dùng lớp trắng 50% với đường phân cách mảnh. Backdrop filter bằng `none` trong Chromium. Thanh hành động trên mobile có nền kín để chữ bên dưới dễ phân biệt khi cuộn. Thiết lập GLB và ánh sáng WebGL lấy từ viewer hiện có.
- **Gemstone.** Trước đây Standard liệt kê mọi slot trong một danh sách và Certified quản lý vị trí riêng. Bây giờ một bộ chọn position lấy hợp mapping của variant. Radix Tabs chọn danh mục đang xem. Vị trí và danh mục duyệt thuộc từng nhẫn và chỉ quyết định danh sách hiển thị. Chọn một viên mới mới đổi cấu hình báo giá. Without gemstone xóa lựa chọn của cả nhẫn. Tóm tắt hiển thị vị trí đã chọn khi khách chuyển tab hoặc position.
- **Certified.** Tên và shape lấy từ đúng `optionId` trong mapping của variant và slot. Hàng hiển thị tên trước, chứng thư và giá phía sau. Pagination, retry, unpriced, withheld và kiểm tra PriceVersionId dùng luồng hiện có. Carat giữ trong tên công bố vì configuration-options chưa có thuộc tính carat riêng. Studio chưa có geometry slot được xác nhận để vẽ vị trí gắn đá.
- **Ring Size.** Bố cục giữ nút trừ/cộng, ô số nhập thập phân và chip chọn cỡ kiểu Mobile. Số dùng sans-serif, `tracking-normal` và `tabular-nums`. Dòng Size adjustment có vị trí cố định dưới Size Guide và đọc `breakdown.resizeFee` khi quote khớp cấu hình. Một báo giá hợp lệ bằng 0 hiện Included. Báo giá đang tải, thiếu, lỗi hoặc không khớp có phản hồi riêng. [Mobile RingSizePicker](https://github.com/redrag2105/memora-mobile/blob/DuyPQ/src/components/ring-studio/basic-specs/RingSizePicker.tsx)

### File thay đổi

| Khu vực | File |
| --- | --- |
| Studio | `published-ring-designer.tsx`, `editorial/studio-layout.tsx`, `studio-navigation.tsx`, `studio-controls.tsx`, `studio-product-stage.tsx`, `studio-review.tsx` |
| Panel | `panels/published-gemstone-panel.tsx`, `published-options.tsx`, `published-size-panel.tsx` |
| Data và tái sử dụng | `components/collection/public-ring-estimate.tsx`, `certified-stone-picker.tsx`, `lib/catalog/studio-gemstones.ts`, `gemstone-compatibility.ts`, `public-catalog.ts`, `studio-retail.ts`, `server/catalog/published-ring.ts` |
| Test | `lib/studio-gemstones.test.mjs` |

### Kết quả báo giá Gateway

Bar Ring `BAR_001_SW`, Yellow Gold 18K, variant `fa3be0fb-e9e9-4eb9-b79a-486ff19b96df`, NONE, standard size 12 và khoảng 10–14. Yêu cầu gửi đúng template, variant và targetSize qua BFF, với kiểm tra cấu hình và breakdown của Gateway.

| Target size | HTTP | Resize fee | Estimated total |
| --- | --- | --- | --- |
| 11 | 200 | 0 ₫ | 7.200.000 ₫ |
| 12 | 200 | 0 ₫ | 7.200.000 ₫ |
| 12,5 | 200 | 0 ₫ | 7.200.000 ₫ |
| 13 | 200 | 0 ₫ | 7.200.000 ₫ |

### Ảnh Chromium

| Kiểm tra | Ảnh |
| --- | --- |
| Năm bước desktop | [Material](../coverage/editorial-studio/refinement-desktop-01-material.png) · [Gemstone](../coverage/editorial-studio/refinement-desktop-02-gemstone.png) · [Ring Size](../coverage/editorial-studio/refinement-desktop-03-size.png) · [Personalization](../coverage/editorial-studio/refinement-desktop-04-personalization.png) · [Review](../coverage/editorial-studio/refinement-desktop-05-review.png) |
| Chuyển vạch | [Vạch cũ và mới đang chuyển động](../coverage/editorial-studio/refinement-ruler-in-flight.png) |
| Position và chứng thư | [Đang duyệt Certified ở Position 2](../coverage/editorial-studio/refinement-certified-position-2.png) |
| Responsive | [1024 px](../coverage/editorial-studio/refinement-viewport-1024.png) · [Tablet 768 px](../coverage/editorial-studio/refinement-viewport-768.png) · [Mobile 390 px](../coverage/editorial-studio/refinement-viewport-390.png) · [Mobile 320 px](../coverage/editorial-studio/refinement-viewport-320.png) · [Cấu hình đá trên mobile](../coverage/editorial-studio/refinement-mobile-gemstone-configuration.png) |

### Kiểm tra tương tác

- Chromium kiểm tra 1920×1080, 1536×864, 1440×900, 1366×768, 1280×720, 1120×640, 1024×768, 768×1024, 390×844 và 320×740, cùng viewport mô phỏng zoom 125%. Đã đo vị trí vạch, kích thước Stage/Canvas/panel trước, trong và sau tween. Kiểm tra chuỗi chọn nhanh, hover, Space, focus, thao tác tab bằng phím mũi tên, đổi nhẫn và reduced motion. Các phép đo xác nhận bố cục và một Canvas còn hoạt động. Chưa đo FPS hoặc tải GPU trên thiết bị vật lý.
- Với Gateway, Chromium kiểm tra Standard và Certified ở các slot đã công bố, duyệt vị trí khác mà không phát sinh quote mới, không gọi inventory khi chỉ duyệt Standard, chặn chứng thư trùng giữa hai nhẫn và xóa lựa chọn qua Without gemstone. Fixture bổ sung slot chỉ Standard/Certified, hết hàng, lỗi/retry, thiếu giá chứng thư, báo giá dương, bằng 0, chậm, lỗi, không khớp và response cũ. Cỡ cố định và cỡ thập phân được kiểm tra qua Edit Design fixture. Vị trí Size Guide giữ ổn định khi phí đổi.
- Scoped ESLint, TypeScript, toàn bộ 464 test và build production Webpack đã pass. Các phiên browser dùng public Gateway và fixture đọc. Các kiểm tra Cart/Checkout dựa trên bộ test hiện có trong lượt này.

## Gemstone preview trên GLB

Studio đọc anchor từ cùng phản hồi BE cấp URL model. Lựa chọn theo từng nhẫn mang vị trí, hình dáng, màu và kích thước công bố vào Canvas. Viewer ghép đúng tên node, kiểm tra metadata của slot, dùng mesh đá tròn đã xuất bản cho Round hoặc điều chỉnh tỷ lệ cho Oval, rồi hiển thị đá cùng chấu của đúng slot. Đổi hoặc tháo đá khôi phục trạng thái model trước khi áp dụng lựa chọn mới. Canvas và camera tiếp tục dùng cùng scene.

GLB Bar Ring chỉ có dải kích thước preview 1,3–1,8 mm ở Position 1 và 1,3–1,5 mm ở Position 2. Studio giữ tỷ lệ hình dáng trong kích thước GLB cho phép và hiện `Preview scaled to fit` khi kích thước trưng bày khác Catalog. Preview dùng đặc tính của option Catalog kể cả với đá Certified. Hình dáng, chất liệu quang học và độ vừa của viên đá sản xuất vẫn cần asset tương ứng để xác minh.

Chromium trên Gateway thật xác nhận Sapphire xanh chuyển vị trí trong Canvas khi chọn viên ở slot khác. Duyệt vị trí không đổi viên đã gắn. Chromium cũng xác nhận Diamond Certified, tháo đá, chuyển nhẫn, đổi vật liệu không tương thích, xoay, zoom và bố cục mobile. [Sapphire cận cảnh](../coverage/editorial-studio/gemstone-sapphire-detail.png) · [Position 2](../coverage/editorial-studio/gemstone-sapphire-position-2.png) · [Diamond Certified](../coverage/editorial-studio/gemstone-certified-position-2.png) · [Mobile](../coverage/editorial-studio/gemstone-mobile.png)

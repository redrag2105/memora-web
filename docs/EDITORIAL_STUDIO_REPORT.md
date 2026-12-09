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

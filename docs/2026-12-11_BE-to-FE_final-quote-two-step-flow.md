# BE → FE · Rút gọn luồng duyệt thiết kế và Final Quote đơn FP/SW còn 2 bước

- **Ngày:** 2026-12-11
- **Người nhận:** Staff Portal (Manager) và app khách (Customer mobile / web)
- **Quyết định:** Kiệt duyệt trong phiên BE ngày 11/12/2026.
- **Phạm vi:** chỉ đơn có nhẫn **FINGERPRINT / SOUNDWAVE**. Đơn All-NONE (kể cả đơn rơi về để Manager báo giá) **giữ nguyên**: khách vẫn xác nhận Final Quote rồi trả P1.
- **Trạng thái BE:** xem dòng "Release" cuối file.

## 1. Luồng mới

| # | Ai | Làm gì | Trạng thái đơn |
|---|---|---|---|
| 1 | Khách | Chọn vị trí khắc, duyệt (`approve`) và nộp duyệt (`submit`), như hiện tại | `DESIGN_IN_PROGRESS` |
| 2 | Manager | Duyệt thiết kế từng nhẫn (`POST /admin/design/reviews/{id}/decide` APPROVE). Khi **mọi nhẫn** đã `MANAGER_APPROVED`: tạo bản nháp Final Quote và **Publish** | Publish → **`AWAITING_P2`** |
| 3 | Khách | Xem thiết kế cùng giá cuối, **trả P2**. Trả đủ P2 nghĩa là khách đồng ý cả thiết kế lẫn báo giá | P2 đủ → BE ghi xác nhận → Production Lock → `PRODUCTION_AUTHORIZED` |
| 3' | Khách | Không đồng ý thì **từ chối Final Quote** (chỉ được khi chưa có giao dịch P2 nào `PENDING`/`SUCCEEDED`) | → `DESIGN_IN_PROGRESS`, sửa lại thiết kế |

**Hai bước bị bỏ:**
- Khách **"Confirm design"** sau khi Manager duyệt: không còn là điều kiện để Manager làm Final Quote.
- Khách **"Confirm Final Quote"** của đơn FP/SW: thay bằng việc trả P2.

## 2. Thay đổi phía BE

1. **Final Quote chỉ cần Manager đã duyệt.**
   - Tạo bản nháp, xem trước và Publish Final Quote cho đơn FP/SW không còn chặn bằng `AWAITING_CUSTOMER_CONFIRMATION`; mỗi nhẫn chỉ cần `MANAGER_APPROVED`.
   - Mã `AWAITING_CUSTOMER_CONFIRMATION` không còn được trả cho nhẫn đã duyệt.
2. **Publish FP/SW → `AWAITING_P2` ngay.**
   - Báo giá ở trạng thái `ISSUED`.
   - `nextPayment` của đơn là `MILESTONE_P2`, trả được luôn bằng link PayOS hiện có (`expectedQuoteId` = báo giá vừa phát hành).
3. **Khi P2 trả đủ**, BE làm trong một transaction, trước Production Lock:
   - báo giá → `ACCEPTED` (người chấp nhận = chủ đơn);
   - ghi `final_confirmations` cho chủ đơn;
   - ghi `customerConfirmedAt` cho phiên bản thiết kế của từng nhẫn chưa xác nhận.

   Sau đó tạo Production Lock như cũ. Nếu thiếu vật tư thì đơn vào hàng đợi `STOCK_UNAVAILABLE` có sẵn.
4. **Từ chối Final Quote:**
   - `POST /orders/{orderId}/quotes/{quoteId}/reject` nay nhận cả đơn FP/SW ở `AWAITING_P2`.
   - Đã có giao dịch P2 `PENDING` hoặc `SUCCEEDED` thì trả 409 `P2_PAYMENT_STARTED`.
   - Từ chối thành công thì đơn về `DESIGN_IN_PROGRESS`.
5. **Xác nhận Final Quote của khách** (`.../confirm`): với đơn FP/SW giờ trả 409, vì đơn không còn ở `AWAITING_FINAL_CONFIRMATION`. Đơn All-NONE dùng như cũ.
6. **"Confirm design" của khách** (`designEdit.canConfirm`): API giữ nguyên để tương thích nhưng **không còn bắt buộc**. Nếu khách vẫn bấm, thiết kế bị chốt sớm và mất quyền tự sửa (như hiện tại).
7. **Sửa thiết kế:** chỉ được khi đơn còn `DESIGN_IN_PROGRESS`, nên sau Publish thiết kế bị khoá.
   - Nếu khách sửa giữa lúc Manager duyệt và lúc Publish, lần Publish bị 409 "The final quote does not match the current ring item versions". Manager tạo lại bản nháp.
8. **Thông báo `FINAL_QUOTE_READY`:** đổi câu chữ trung tính, "Báo giá cuối … đã sẵn sàng … thực hiện bước tiếp theo (thanh toán hoặc xác nhận)", vì dùng chung cho cả All-NONE.

## 3. Việc của FE

**Staff Portal (Manager)**
- Thêm nút **"Duyệt & phát hành báo giá"** cho nhẫn **cuối cùng** của đơn. Không cần API mới; gọi lần lượt:
  1. `POST /admin/design/reviews/{reviewId}/decide` `{ decision: "APPROVE", expectedRingItemVersionId }`;
  2. `GET /admin/orders/{orderId}/quotes/preview` để lấy dòng giá theo quy tắc;
  3. `POST /admin/orders/{orderId}/quotes` tạo bản nháp Final Quote từ preview (hoặc `PATCH /admin/orders/{orderId}/quotes/{quoteId}` sửa bản nháp đang có);
  4. `POST /admin/orders/{orderId}/quotes/{quoteId}/publish`.

  Bước nào lỗi thì dừng và hiện lỗi đó. Duyệt đã thành công thì vẫn giữ, Manager phát hành lại sau.
- Với đơn nhiều nhẫn, các nhẫn trước chỉ "Duyệt". Nút gộp chỉ hiện khi đây là nhẫn cuối chưa duyệt.
- Đơn FP/SW sau Publish ở `AWAITING_P2`: bước tiếp theo trên trang đơn là "Chờ khách thanh toán P2", không còn "Chờ khách xác nhận báo giá".

**App khách**
- **Ẩn nút "Xác nhận thiết kế"** sau khi Manager duyệt, hoặc đổi thành chỉ xem.
- Đơn FP/SW ở `AWAITING_P2` với báo giá `ISSUED`:
  - hiện báo giá cuối, thiết kế đã duyệt và nút **"Thanh toán P2"** (`nextPayment.stage = MILESTONE_P2`);
  - kèm nút **"Từ chối báo giá"** khi chưa bắt đầu thanh toán;
  - ghi rõ "Thanh toán P2 nghĩa là bạn đồng ý thiết kế và báo giá; sau khi thanh toán, thiết kế không sửa được nữa".
- **Không** gọi `.../confirm` cho đơn FP/SW nữa.

## 4. Đơn đang dở khi release

- Đơn FP/SW đang ở `AWAITING_FINAL_CONFIRMATION` (báo giá đã phát hành theo luồng cũ) **giữ luồng cũ**: khách xác nhận Final Quote rồi trả P2. Không tự chuyển trạng thái. Production lúc release: **không có** đơn FP/SW nào ở trạng thái này. 9 đơn `AWAITING_P2` đã xác nhận theo luồng cũ, 11 đơn `DESIGN_IN_PROGRESS` sẽ đi luồng mới.
- Đơn FP/SW chưa Publish thì đi luồng mới.

Release: _(BE điền khi release)_

# Pages Có Thể Code Cứng (Không Cần API)

> **Archived reference:** specific routes and rules below are from the previous
> flow baseline. Keep only the general mock-first implementation guidance.

> Trang/shell UI có thể làm **ngay** với mock data, `localStorage`, hoặc file JSON tĩnh.  
> Khi có API, chỉ thay data layer — giữ nguyên UI.

**Legend**

- 🟢 **Làm ngay** — 100% frontend, không phụ thuộc backend
- 🟡 **Prototype** — UI + flow đầy đủ, logic giả (alert, redirect, localStorage)
- 🔴 **Cần API** — không nên fake lâu dài (auth thật, payment, IoT, audit)

---

## 🟢 Làm ngay (static / copy cứng)

| Page                  | Route                   | Ghi chú                                             |
| --------------------- | ----------------------- | --------------------------------------------------- |
| Privacy Policy        | `/privacy`              | Markdown/HTML tĩnh                                  |
| Terms of Service      | `/terms`                | Markdown/HTML tĩnh                                  |
| Warranty Policy       | `/warranty`             | Markdown/HTML tĩnh                                  |
| Biometric Data Policy | `/privacy/biometrics`   | Markdown/HTML tĩnh                                  |
| Partner Stores        | `/stores`               | List/map cửa hàng hardcode (HCM, HN, Singapore…)    |
| Design Code Complete  | `/design/complete`      | Fake `MEMORA-2026-X7K9`, QR + hướng dẫn mở App      |
| AI Style Quiz         | `/discover`             | Câu hỏi + rules → gợi ý ring từ mảng cứng           |
| Warranty Certificate  | `/orders/[id]/warranty` | Template PDF-like UI, data mock theo `orderId` demo |

**Nâng cấp nhẹ (vẫn 🟢):**

- `/shop` — filter client-side trên product list có sẵn HOẶC thêm `lib/mock-products.ts`
- `/shop/[id]` — thêm UI chọn Package 1/2, engraving zones (props cứng trong component)

---

## 🟡 Prototype UI — demo flow đủ, không cần API

### MF-01 — Discovery & configure

| Page                  | Route                  | Cách mock                                                                             |
| --------------------- | ---------------------- | ------------------------------------------------------------------------------------- |
| Configure Base Design | `/shop/[id]/configure` | Wizard 3 bước: material, stone, size → `sessionStorage` → redirect `/design/complete` |
| Import Design Code    | `/design/import`       | Input code → so khớp vài code cứng (`DEMO01`, `DEMO02`) → load preset design          |
| Login / Register      | `/login`, `/register`  | Form UI; submit → `localStorage` fake user → redirect `/account`                      |
| Account Home          | `/account`             | Hub link tới drafts, orders demo                                                      |
| My Designs            | `/account/designs`     | Mảng 2–3 draft cứng hoặc đọc `localStorage`                                           |

### MF-02 — Ring Studio (quan trọng — reuse code sẵn)

| Page                | Route                                   | Cách mock                                                                                                     |
| ------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Ring Studio**     | `/studio/demo` hoặc `/studio/[orderId]` | Reuse `RingShowcaseViewer` / 3D; panel voice upload (file local preview); waveform SVG giả; placement sliders |
| Save Draft          | (button)                                | `localStorage.setItem('draft', …)` + toast                                                                    |
| Submit for Approval | (button)                                | Redirect `/orders/demo/proof`                                                                                 |
| Design Proof        | `/orders/[id]/proof`                    | Ảnh proof cứng + metadata order mock                                                                          |
| Approve Final       | `/orders/[id]/approve`                  | Checkbox + nút Approve → redirect `/orders/demo/checkout`                                                     |
| Revision Request    | `/orders/[id]/revision`                 | Textarea → toast "đã gửi"                                                                                     |

**Có sẵn trong codebase để tái sử dụng:**

- `components/landing/memory-screens.tsx`
- `components/landing/iphone-mockup.tsx`
- `components/3d/ring-showcase-viewer.tsx`
- `components/landing/sections/ai-assistant.tsx` (chat mock → panel studio)

### MF-04 — QR Memory (ưu tiên demo)

| Page                   | Route                   | Cách mock                                                               |
| ---------------------- | ----------------------- | ----------------------------------------------------------------------- |
| QR Landing             | `/m/[qrId]`             | Vài `qrId` demo (`anniversary`, `wedding`) map tới preset               |
| Secret Unlock          | `/m/[qrId]/unlock`      | Secret cứng `forever` / `memora2026`; sai 3 lần → lock UI (state React) |
| Memory View            | `/m/[qrId]/view`        | **Reuse `memory-screens`** full page — voice, gallery, hidden message   |
| Final Checkout         | `/orders/[id]/checkout` | Chọn pickup/shipping + payment method; nút Pay → success screen         |
| Delivery Tracking      | `/orders/[id]/tracking` | Timeline 4–5 bước cứng                                                  |
| Pickup Confirmation    | `/orders/[id]/pickup`   | Nút "I received my ring" → thank you                                    |
| Order Detail (rebrand) | `/orders/[id]`          | Thay data OrchidPal → `lib/mock-orders.ts`                              |

### MF-05 — Post-sales

| Page               | Route                        | Cách mock                                                      |
| ------------------ | ---------------------------- | -------------------------------------------------------------- |
| Post-Sales Hub     | `/orders/[id]/manage`        | Cards: QR status, warranty, secret, tickets — state `useState` |
| Change Secret      | `/orders/[id]/manage/secret` | Form validate strength → toast success                         |
| QR Lock/Unlock     | `/orders/[id]/manage/qr`     | Toggle → badge Locked/Active                                   |
| Edit Memory        | `/orders/[id]/memory/edit`   | Form text + upload preview (không upload server)               |
| Data Deletion      | `/orders/[id]/privacy`       | Checkbox assets → "request submitted"                          |
| New Support Ticket | `/support/new`               | Form warranty/cleaning/resize → mock ticket id                 |
| Support Detail     | `/support/[ticketId]`        | `TICKET-001` cứng + timeline status                            |

### MF-03 — Staff (demo iPad / dashboard)

| Page              | Route                       | Cách mock                                               |
| ----------------- | --------------------------- | ------------------------------------------------------- |
| Customer Check-in | `/staff/check-in`           | Form name/phone → tạo `session-demo-001`                |
| IoT Device Panel  | `/staff/iot`                | Status `Ready` / `Busy`; nút Simulate scan              |
| Biometric Session | `/staff/session/[id]`       | Stepper: fingerprint → voice → heartbeat (progress giả) |
| In-store Studio   | `/staff/studio/[sessionId]` | Giống online studio + banner "Package 2"                |
| Fulfillment Prep  | `/staff/fulfillment`        | Checklist ring/box/QR card/warranty                     |
| Delivery Tasks    | `/staff/delivery`           | Danh sách đơn mock + nút "Mark delivered"               |

### Manager (UI only)

| Page           | Route                     | Cách mock                                     |
| -------------- | ------------------------- | --------------------------------------------- |
| Design Review  | `/manager/orders/pending` | Nâng UI: approve/reject → toast (đã có route) |
| Support Triage | `/manager/support`        | List ticket mock + approve fee                |

---

## 🔴 Không nên chỉ code cứng (cần API/backend)

| Hạng mục                                     | Lý do                   |
| -------------------------------------------- | ----------------------- |
| Auth thật (JWT, session, OAuth)              | Security                |
| Thanh toán (Stripe, VNPay…)                  | PCI, webhook            |
| IoT WebSocket thật                           | Thiết bị store          |
| QR secret validate server-side               | BR-33, BR-34 rate limit |
| Upload voice/fingerprint lên Cloud           | MF-02, MF-03            |
| Version control design / order state machine | Đồng bộ production      |
| Data deletion + audit log                    | BR-38, compliance       |
| Owner check đơn hàng (BR-37)                 | Privacy                 |

→ Các page 🟡 **có thể làm UI trước**, nhưng khi production phải nối API.

---

## Gợi ý thứ tự làm prototype (1–2 sprint, không API)

```
1. /m/[qrId]/unlock + /m/[qrId]/view     ← reuse memory-screens (wow factor)
2. /shop/[id]/configure + /design/complete
3. /studio/demo                           ← Ring Studio shell
4. /orders/demo/checkout + /orders/demo/manage
5. /stores + /privacy + /terms + /warranty
6. /login + /account (fake auth)
7. /staff/check-in + /staff/iot + /staff/session/demo (demo O2O store)
```

**File mock đề xuất tạo một lần:**

```
lib/mock/
  products.ts      # materials, packages, sizes
  orders.ts        # 1 order đủ các state
  memory-pages.ts  # qrId → memory content
  stores.ts        # partner locations
  design-codes.ts  # DEMO01 → preset
```

---

## Tóm tắt số lượng

| Loại                            | Số page ước lượng |
| ------------------------------- | ----------------- |
| 🟢 Static                       | ~8                |
| 🟡 Prototype (mock)             | ~22               |
| 🔴 Cần API trước khi production | ~6 chức năng lõi  |

**Kết luận:** Phần lớn roadmap (~30 màn) có thể **dựng UI + demo flow** không cần API. Chỉ auth, payment, IoT, và persistence nhạy cảm là bắt buộc backend.

---

_Cập nhật: 2026-06-11 — UI prototype đã implement tại `/demo` hub._

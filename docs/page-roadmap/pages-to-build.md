# Pages To Build — Memora Web

> **Archived:** route and priority assumptions below predate the six new main
> flows in `docs/new-flows` and must not be used as the implementation contract.

> Đối chiếu 5 flow docs (`docs/flows/mf-01` … `mf-05`) với codebase hiện tại.  
> **Legend:** ✅ Có · 🟡 Partial · ❌ Chưa có

---

## Tổng quan theo flow

| Flow      | Mục tiêu                                          | Page web còn thiếu (ước lượng) |
| --------- | ------------------------------------------------- | ------------------------------ |
| **MF-01** | Discovery, chọn model, base design, `design_code` | 5–6                            |
| **MF-02** | Ring Studio online, duyệt design, approve final   | 4–5                            |
| **MF-03** | Store check-in, IoT biometric, in-store studio    | 4–5                            |
| **MF-04** | Thanh toán cuối, giao hàng, **QR Memory unlock**  | 5–6                            |
| **MF-05** | Quản lý QR/secret, memory edit, support, warranty | 5–6                            |

**Tổng ước lượng: ~24–28 page/screen** (chưa tính mobile app).

---

## 1. Marketing & Discovery — MF-01

| #    | Page                         | Route đề xuất          | Flow         | Priority | Status | Ghi chú                                                                                |
| ---- | ---------------------------- | ---------------------- | ------------ | -------- | ------ | -------------------------------------------------------------------------------------- |
| 1.1  | Landing                      | `/`                    | MF-01        | —        | ✅     | Hero, story, showcase, FAQ…                                                            |
| 1.2  | About                        | `/about`               | MF-01        | —        | ✅     | Đã rebrand Memora                                                                      |
| 1.3  | Collection                   | `/shop`                | MF-01        | P1       | 🟡     | Thiếu filter: material, price, style, **package**, category (Personal/Couple/Wedding…) |
| 1.4  | Product Detail               | `/shop/[id]`           | MF-01        | P1       | 🟡     | Thiếu: engraving zones, hardware compatibility, **chọn Package 1/2**                   |
| 1.5  | 3D Preview                   | `/shop/immersive`      | MF-01        | —        | ✅     | Orbit 3D ring                                                                          |
| 1.6  | **Configure Base Design**    | `/shop/[id]/configure` | MF-01        | **P0**   | ❌     | Stone, material, size; lưu draft; guest OK                                             |
| 1.7  | **Design Code Complete**     | `/design/complete`     | MF-01        | **P0**   | ❌     | Hiển thị `design_code`, hướng dẫn mở App import                                        |
| 1.8  | **Import Design Code**       | `/design/import`       | MF-01        | P1       | ❌     | Web (sau login) hoặc chủ yếu App — sync state từ guest web                             |
| 1.9  | **Partner Stores**           | `/stores`              | MF-01, MF-03 | P1       | ❌     | Map/list cửa hàng cho Package 2 & check-in                                             |
| 1.10 | **AI Style Quiz** (optional) | `/discover`            | MF-01        | P2       | ❌     | Purpose, occasion, budget → gợi ý model                                                |

---

## 2. Auth & Account (xuyên suốt MF-01 → MF-05)

| #   | Page                    | Route               | Flow     | Priority | Status | Ghi chú                      |
| --- | ----------------------- | ------------------- | -------- | -------- | ------ | ---------------------------- |
| 2.1 | **Login**               | `/login`            | All      | **P0**   | ❌     | Guest web → App auth bridge  |
| 2.2 | **Register**            | `/register`         | All      | **P0**   | ❌     |                              |
| 2.3 | **Account Home**        | `/account`          | MF-02,05 | P1       | ❌     | Hub đơn hàng, drafts, memory |
| 2.4 | **My Designs (Drafts)** | `/account/designs`  | MF-01,02 | P1       | ❌     | Resume `Save Draft`          |
| 2.5 | **Profile & Settings**  | `/account/settings` | MF-05    | P2       | ❌     |                              |

---

## 3. Online Design — MF-02

| #   | Page                     | Route                     | Flow  | Priority | Status | Ghi chú                                                |
| --- | ------------------------ | ------------------------- | ----- | -------- | ------ | ------------------------------------------------------ |
| 3.1 | **Ring Studio**          | `/studio/[orderId]`       | MF-02 | **P0**   | ❌     | Voice upload/trim, waveform, memory card, 3D placement |
| 3.2 | **Studio: Save Draft**   | (action trong studio)     | MF-02 | P0       | ❌     | Cloud `design_state`                                   |
| 3.3 | **Submit for Approval**  | (action trong studio)     | MF-02 | P0       | ❌     | → `Pending Review`, `version_1`                        |
| 3.4 | **Design Proof Review**  | `/orders/[id]/proof`      | MF-02 | **P0**   | ❌     | Customer xem bản manager approved                      |
| 3.5 | **Approve Final Design** | `/orders/[id]/approve`    | MF-02 | **P0**   | ❌     | Lock version → trigger MF-04 payment                   |
| 3.6 | **Revision Request**     | `/orders/[id]/revision`   | MF-02 | P1       | ❌     | Customer phản hồi khi rejected / cần sửa               |
| 3.7 | Manager Design Review    | `/manager/orders/pending` | MF-02 | P1       | 🟡     | Có route; cần align BR-05, BR-06, version control      |

---

## 4. Offline Biometrics & Store — MF-03

| #   | Page                     | Route                       | Flow  | Priority | Status | Ghi chú                                                    |
| --- | ------------------------ | --------------------------- | ----- | -------- | ------ | ---------------------------------------------------------- |
| 4.1 | Staff Home               | `/staff`                    | MF-03 | —        | 🟡     | Có dashboard cơ bản                                        |
| 4.2 | **Customer Check-in**    | `/staff/check-in`           | MF-03 | **P0**   | ❌     | Walk-in quick profile, link session                        |
| 4.3 | **IoT Device Panel**     | `/staff/iot`                | MF-03 | **P0**   | ❌     | WebSocket, status `Ready`, fingerprint/voice/heartbeat     |
| 4.4 | **Biometric Session**    | `/staff/session/[id]`       | MF-03 | **P0**   | ❌     | Acquire → validate → upload assets                         |
| 4.5 | **In-store Ring Studio** | `/staff/studio/[sessionId]` | MF-03 | **P0**   | ❌     | Layout + collision check + customer confirm (BR-11, BR-12) |
| 4.6 | **Deposit (customer)**   | App primary                 | MF-03 | P0       | ❌     | Web có thể `/orders/[id]/deposit`                          |
| 4.7 | Manager Biometric Review | `/manager/orders/pending`   | MF-03 | P1       | 🟡     | Chung với MF-02 review queue                               |

> **Lưu ý:** MF-03 ghi rõ **Mobile App bắt buộc login**; web staff là dashboard + iPad flow.

---

## 5. Delivery, Payment & QR Memory — MF-04

| #    | Page                             | Route                   | Flow     | Priority | Status | Ghi chú                                                              |
| ---- | -------------------------------- | ----------------------- | -------- | -------- | ------ | -------------------------------------------------------------------- |
| 5.1  | Order Detail                     | `/orders/[id]`          | MF-04,05 | P1       | 🟡     | Có page; cần rebrand + state machine đúng flow                       |
| 5.2  | **Final Checkout**               | `/orders/[id]/checkout` | MF-04    | **P0**   | ❌     | Balance payment, chọn delivery method                                |
| 5.3  | **Delivery Tracking**            | `/orders/[id]/tracking` | MF-04    | P1       | ❌     | Internal waybill, status timeline                                    |
| 5.4  | **Pickup Confirmation**          | `/orders/[id]/pickup`   | MF-04    | P1       | ❌     | Customer confirm in-store receipt                                    |
| 5.5  | Staff Fulfillment Prep           | `/staff/fulfillment`    | MF-04    | P1       | ❌     | Ring, box, QR card, warranty card                                    |
| 5.6  | Delivery Staff Tasks             | `/staff/delivery`       | MF-04    | P2       | ❌     | Pack, seal, waybill, POD                                             |
| 5.7  | **QR Memory Page (public)**      | `/m/[qrId]`             | MF-04    | **P0**   | ❌     | Landing sau scan QR — **page quan trọng nhất còn thiếu**             |
| 5.8  | **Secret Unlock Gate**           | `/m/[qrId]/unlock`      | MF-04    | **P0**   | ❌     | Nhập secret, rate limit, lock (BR-33, BR-34)                         |
| 5.9  | **Memory Experience (unlocked)** | `/m/[qrId]/view`        | MF-04    | **P0**   | ❌     | Voice, story, photos, anniversary (mock trên landing → product thật) |
| 5.10 | **Warranty Certificate**         | `/orders/[id]/warranty` | MF-04,05 | P2       | ❌     | Auto-activate sau Completed/Delivered                                |

---

## 6. Post-Sales & Support — MF-05

| #    | Page                      | Route                        | Flow  | Priority | Status | Ghi chú                                              |
| ---- | ------------------------- | ---------------------------- | ----- | -------- | ------ | ---------------------------------------------------- |
| 6.1  | Orders List               | `/orders`                    | MF-05 | P1       | 🟡     | Có route; cần owner check (BR-37)                    |
| 6.2  | **Post-Sales Hub**        | `/orders/[id]/manage`        | MF-05 | **P0**   | ❌     | QR state, secret, assets list, warranty, tickets     |
| 6.3  | **Change Secret**         | `/orders/[id]/manage/secret` | MF-05 | P1       | ❌     | Mutate secret, QR vật lý không đổi                   |
| 6.4  | **QR Lock / Unlock**      | `/orders/[id]/manage/qr`     | MF-05 | P1       | ❌     | Disable/enable scan                                  |
| 6.5  | **Edit Memory Page**      | `/orders/[id]/memory/edit`   | MF-05 | P1       | ❌     | Text/images within policy (BR-42)                    |
| 6.6  | **Data Deletion Request** | `/orders/[id]/privacy`       | MF-05 | P1       | ❌     | Voice/fingerprint/heartbeat purge + audit (BR-38–41) |
| 6.7  | **New Support Ticket**    | `/support/new`               | MF-05 | P1       | ❌     | Warranty / cleaning / resize                         |
| 6.8  | **Support Ticket Detail** | `/support/[ticketId]`        | MF-05 | P1       | ❌     | Status, media upload, fee approval                   |
| 6.9  | Manager Support Triage    | `/manager/support`           | MF-05 | P2       | ❌     | Warranty vs paid service                             |
| 6.10 | Admin Privacy Queue       | `/admin/privacy-requests`    | MF-05 | P2       | ❌     | Duyệt data deletion                                  |

---

## 7. Legal & Trust (hỗ trợ conversion + compliance)

| #   | Page                  | Route                 | Priority | Status |
| --- | --------------------- | --------------------- | -------- | ------ |
| 7.1 | Privacy Policy        | `/privacy`            | P1       | ❌     |
| 7.2 | Terms of Service      | `/terms`              | P1       | ❌     |
| 7.3 | Warranty Policy       | `/warranty`           | P1       | ❌     |
| 7.4 | Biometric Data Policy | `/privacy/biometrics` | P2       | ❌     |

---

## Priority Summary

### P0 — Làm trước (core O2O loop)

1. `/shop/[id]/configure` — Base design (MF-01)
2. `/design/complete` — Design code handoff (MF-01)
3. `/login`, `/register` — Auth bridge (MF-01→02)
4. `/studio/[orderId]` — Ring Studio online (MF-02)
5. `/orders/[id]/proof`, `/orders/[id]/approve` — Design approval (MF-02)
6. `/orders/[id]/checkout` — Final payment (MF-04)
7. `/m/[qrId]`, `/m/[qrId]/unlock`, `/m/[qrId]/view` — QR Memory (MF-04)
8. `/orders/[id]/manage` — Post-sales hub (MF-05)
9. `/staff/check-in`, `/staff/iot`, `/staff/session/[id]`, `/staff/studio/[sessionId]` — Store flow (MF-03)

### P1 — Sau P0

- Filter/catalog nâng cao, `/stores`, `/account/designs`, tracking, support tickets, legal pages

### P2 — Polish

- AI quiz, delivery staff UI, admin privacy queue, biometric policy

---

## Mapping: Landing section → Page thật

| Section landing (mock UI)         | Page production tương ứng               |
| --------------------------------- | --------------------------------------- |
| Memory Experience (iPhone mockup) | `/m/[qrId]/view`                        |
| AI Assistant (chat mock)          | `/studio/[orderId]` + AI panel          |
| Ring Showcase 3D                  | `/shop/immersive` + `/studio` placement |
| Personalization features          | `/shop/[id]/configure` + `/studio`      |
| How It Works (4 steps)            | Toàn bộ funnel MF-01 → MF-04            |

---

_Cập nhật: 2026-06-11 — dựa trên audit codebase + `docs/flows/mf-01` … `mf-05`._

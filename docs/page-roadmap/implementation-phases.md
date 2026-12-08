# Implementation Phases — Page Build Order

> **Archived:** this sequence targets the previous five-flow model. The active
> prototype sequence starts with the mock-first MF-01 Draft workspace.

Gợi ý thứ tự triển khai để có **demo end-to-end** sớm nhất, dựa trên [`pages-to-build.md`](./pages-to-build.md).

---

## Phase A — Close the marketing → design gap (MF-01)

**Mục tiêu:** Guest web chọn nhẫn → base design → nhận `design_code`.

| Thứ tự | Page | Lý do |
|--------|------|-------|
| A1 | `/login`, `/register` | Cần auth trước studio & orders |
| A2 | Nâng `/shop` + `/shop/[id]` | Filter, package, engraving zones |
| A3 | `/shop/[id]/configure` | Base design (material, size, stone) |
| A4 | `/design/complete` | O2O handoff — design code |
| A5 | `/stores` | Package 2 — book store visit |

**Exit criteria:** User chọn product → configure → thấy design code trên màn hình.

---

## Phase B — Online Ring Studio (MF-02)

**Mục tiêu:** Authenticated user thiết kế voice/memory → submit → manager duyệt → customer approve.

| Thứ tự | Page | Lý do |
|--------|------|-------|
| B1 | `/studio/[orderId]` | Core studio: voice, waveform, 3D placement |
| B2 | `/account/designs` | Resume drafts |
| B3 | Nâng `/manager/orders/pending` | Approve/reject + version |
| B4 | `/orders/[id]/proof` | Customer xem proof |
| B5 | `/orders/[id]/approve` | Lock design → chuyển MF-04 |

**Exit criteria:** Order đi full vòng Pending Review → Approved → Locked.

---

## Phase C — QR Memory public experience (MF-04)

**Mục tiêu:** Scan QR → secret → memory page (thay mock trên landing).

| Thứ tự | Page | Lý do |
|--------|------|-------|
| C1 | `/m/[qrId]` | QR landing |
| C2 | `/m/[qrId]/unlock` | Secret gate + rate limit |
| C3 | `/m/[qrId]/view` | Memory UI (reuse `memory-screens` components) |

**Exit criteria:** Demo scan QR với secret → xem voice/gallery như landing mockup.

---

## Phase D — Payment & delivery (MF-04)

| Thứ tự | Page | Lý do |
|--------|------|-------|
| D1 | `/orders/[id]/checkout` | Final payment + delivery method |
| D2 | Nâng `/orders/[id]` | State machine: QA Passed → Paid → Completed |
| D3 | `/orders/[id]/tracking` | Internal tracking |
| D4 | `/staff/fulfillment` | Staff prep handoff |

---

## Phase E — Store & biometrics (MF-03)

| Thứ tự | Page | Lý do |
|--------|------|-------|
| E1 | `/staff/check-in` | Customer session |
| E2 | `/staff/iot` | Device status |
| E3 | `/staff/session/[id]` | Capture fingerprint/voice/heartbeat |
| E4 | `/staff/studio/[sessionId]` | In-store layout + confirm |

**Exit criteria:** Staff check-in → IoT capture → submit Pending Manager Review.

---

## Phase F — Post-sales (MF-05)

| Thứ tự | Page | Lý do |
|--------|------|-------|
| F1 | `/orders/[id]/manage` | Owner hub |
| F2 | `/orders/[id]/manage/secret`, `/qr` | Digital control |
| F3 | `/orders/[id]/memory/edit` | Content updates |
| F4 | `/support/new`, `/support/[ticketId]` | Physical support |
| F5 | `/orders/[id]/privacy` | Data deletion request |

---

## Phase G — Legal & polish

- `/privacy`, `/terms`, `/warranty`
- `/discover` (AI quiz) — optional
- `/admin/privacy-requests` — compliance

---

## Đếm nhanh

| Phase | Page mới (ước lượng) |
|-------|----------------------|
| A | 5 |
| B | 5 |
| C | 3 |
| D | 4 |
| E | 4 |
| F | 6 |
| G | 4 |
| **Tổng** | **~31** (một số là nâng cấp page có sẵn) |

Ưu tiên demo investor/user: **A → B → C** (marketing → design → memory QR).

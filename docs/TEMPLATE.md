Written for: team FE (Customer Web) và Mobile, gửi qua chat. Bản `main@a06fcfb0` vẫn đang chạy CI, nên đợi tôi báo deploy xong rồi mới gửi.

---

**[BE → FE/Mobile] Memory template theo bộ MEMORA Digital Memory Kit**

Áp dụng trên `api.memora.style` từ bản `main@a06fcfb0`. Các API cũ giữ nguyên, chỉ **thêm field** và thêm mã lỗi.

### 1. Danh sách mẫu: `GET /api/v1/memory/templates`

Hiện có **6 mẫu đang bật** (ACTIVE), xếp theo `sortOrder`:

| `kitTemplateId` | Tên |
|---|---|
| `sobre-mi` | Sobre mí |
| `pocket-sunshine` | Một chút nắng thương |
| `letters-of-a-lifetime` | Letters of a Lifetime |
| `somewhere-with-you` | Những nơi mình từng qua |
| `unsent-letters` | Những lời còn giữ lại |
| `silent-moments` | Những điều đáng nhớ |

9 mẫu còn lại đang tắt: 8 mẫu chờ QA viền, mẫu 13 thiếu file gốc. QA xong Admin sẽ bật lên, API tự trả thêm, FE không cần đổi gì.

Mỗi mẫu có thêm 2 field:
- `kitTemplateId`: id trong `registry.generated.ts` của kit. App dùng id này để lấy layers, ô ảnh và ô chữ.
- `templateVersion`: version hiện tại của mẫu (hiện tất cả là `1`).

Các field khác:
- `previewUrl`: ảnh `thumbnail.webp` của mẫu, link sống khoảng 15 phút, dùng cho lưới chọn mẫu.
- `sampleSections`: danh sách ô của mẫu, kèm quy ước lưu nội dung ở mục 3:
  - ô ảnh: `{"contentType":"IMAGE","title":"Ảnh","layoutJson":"{\"slot\":\"photo_main\"}"}`;
  - ô chữ: `{"contentType":"TEXT","title":"Lời nhắn","placeholderText":"…","layoutJson":"{\"field\":\"message\",\"maxLength\":200}"}`.

Nếu app nhận `kitTemplateId` không có trong registry của mình, hoặc `templateVersion` cao hơn version app đang có, thì **ẩn mẫu đó** (hoặc nhắc cập nhật app).

### 2. Chọn mẫu: `PUT /api/v1/memory/cards/{cardId}/template`

```json
{ "templateId": "<uuid>", "templateVersion": 1, "signatureVisible": true }
```

- `templateId`: id của mẫu. Gửi `null` để bỏ mẫu, thẻ quay về giao diện mặc định.
- `templateVersion` (nên gửi): version mà app đang vẽ.
  - Khác version hiện tại của mẫu thì nhận `409 MEMORY_TEMPLATE_VERSION_CHANGED:<version hiện tại>`. Khi đó tải lại danh sách mẫu.
  - Thẻ **ghim** version này. Sau này mẫu lên version mới, thẻ vẫn giữ version cũ cho tới khi khách chọn lại.
- `signatureVisible`: có hiện chữ ký FP/SW trên poster hay không. Không gửi thì giữ giá trị đang lưu (mặc định `false`).
  - Muốn chỉ bật/tắt chữ ký thì gửi lại đúng `templateId` đang dùng kèm `signatureVisible` và **không gửi `templateVersion`**, để thẻ không bị lên version mới.
- Chỉ chủ thẻ được sửa. Thẻ phải đang `PENDING` hoặc `ACTIVE`, nhẫn đủ điều kiện và đã thanh toán P1. Nếu không, nhận `409 MEMORY_CARD_NOT_EDITABLE` hoặc 409 lỗi điều kiện.
- Response: `{ cardId, template, signatureVisible }`.

### 3. Lưu nội dung: `PUT /api/v1/memory/cards/{cardId}/contents`

Mỗi ô chữ hoặc ô ảnh của mẫu là **một item**. `layoutJson` cho biết item đó thuộc ô nào:

```json
{
  "expectedRevision": "<revision từ GET contents>",
  "items": [
    { "contentType": "TEXT", "textContent": "Gửi Linh", "layoutJson": "{\"field\":\"recipientName\"}", "sortOrder": 0 },
    { "contentType": "TEXT", "textContent": "…", "layoutJson": "{\"field\":\"message\"}", "sortOrder": 1 },
    { "contentType": "IMAGE", "assetKey": "<từ POST /memory/cards/{cardId}/media/initiate>",
      "layoutJson": "{\"slot\":\"photo_main\",\"crop\":{\"x\":0,\"y\":0,\"scale\":1}}", "sortOrder": 2 }
  ]
}
```

- `field` và `slot` dùng đúng id trong `template.json` của kit: `title`, `recipientName`, `message`, `photo_main`, `photo_2`…
- **Độ dài:** backend kiểm theo `maxLength` của mẫu đã chọn (tiêu đề 50, tên 40, lời nhắn 200). Đếm theo ký tự sau khi chuẩn hoá NFC.
  - Quá dài thì nhận `400 MEMORY_FIELD_TOO_LONG:<field>`.
  - App vẫn nên chặn trước và hiện bộ đếm ký tự.
- `layoutJson` phải là một JSON object, tối đa 8 KB. Sai thì nhận `400 MEMORY_LAYOUT_INVALID`.
- **Đổi mẫu không xoá nội dung.** Ô nào mẫu mới không có thì backend vẫn giữ và không kiểm. App tự quyết định có hiển thị hay không, và chỉ xoá khi khách chủ động xoá.
- Không lưu ảnh hay chữ demo của kit làm nội dung của khách.

### 4. Đọc thẻ: `template` có thêm field

Các API sau trả `template`:
- `GET /memory/cards`;
- `GET /memory/cards/{cardId}`;
- `GET /memory/cards/{cardId}/contents`;
- các màn xem thẻ được chia sẻ.

```json
"template": {
  "id": "…", "code": "SOBRE_MI", "name": "Sobre mí", "theme": { … }, "backgroundUrl": null,
  "kitTemplateId": "sobre-mi",
  "templateVersion": 1,
  "signatureVisible": true
}
```

- `templateVersion` ở đây là **version đã ghim trên thẻ**, không phải version mới nhất của mẫu. Hãy vẽ poster đúng version này. Khi mẫu lên v2, app cần giữ lại v1 trong bundle.
- `template: null` nghĩa là thẻ dùng giao diện mặc định.
- `signatureVisible: true` thì hiện chữ ký trong ô chữ ký của mẫu. Chỉ dùng hình đã xử lý (ảnh sóng âm hoặc vân tay đã duyệt), không dùng dữ liệu gốc. `false` thì hiện `signature-fallback` của kit.

### 5. Tóm tắt

| Việc | API | Lỗi mới |
|---|---|---|
| Lấy danh sách mẫu | `GET /memory/templates` | — |
| Chọn mẫu, bật/tắt chữ ký | `PUT /memory/cards/{id}/template` | `409 MEMORY_TEMPLATE_VERSION_CHANGED:<n>` |
| Lưu chữ và ảnh | `PUT /memory/cards/{id}/contents` | `400 MEMORY_FIELD_TOO_LONG:<field>` |
| Xem thẻ | Các API đọc ở mục 4 | — |

Lưu ý: bản quyền font và asset của kit chưa được xác minh (README của kit, mục 7). FE cần xác nhận với Product trước khi phát hành.

---

Tôi sẽ báo khi CI deploy xong để bạn gửi tin. Còn câu hỏi của bạn: Admin cấu hình được các mẫu này trên portal tại `/admin/memory-templates` (cần quyền `MEMORY_TEMPLATE_MANAGE`, hiện chỉ role ADMIN có):
- bật/tắt mẫu;
- đổi tên, mô tả, thứ tự, màu, ảnh xem trước;
- sửa `sampleSections`;
- xoá mẫu: mẫu đang có thẻ dùng thì chỉ bị tắt, không bị xoá.

Có hai lưu ý:
- Portal chưa có ô nhập `kitTemplateId` và `templateVersion`. Muốn tăng version thì hiện phải gọi API `PATCH /admin/memory/templates/{id}`, hoặc bổ sung ô này vào portal.
- Nếu Admin sửa `sampleSections`, phải giữ đúng quy ước `layoutJson` (`slot`/`field`/`maxLength`). Nếu không, backend sẽ không kiểm độ dài đúng nữa.
# Knowledge Chat — Hướng dẫn FE tích hợp

Tài liệu dành cho frontend: ghép API chat, hiển thị **câu gợi ý ban đầu** và **chip khai thác thêm** khi BE báo làm rõ / không có sản phẩm.

- File JSON copy (sửa được, không phải API BE): [`fe/chat-ui-copy.json`](./fe/chat-ui-copy.json)
- Upload documents + poll: [`knowledge-fe-api-guide.md`](./knowledge-fe-api-guide.md)
- Luồng BE (intent / early-return): [`knowledge-chat-flow.md`](./knowledge-chat-flow.md)

**Base URL:** gateway (vd. `http://localhost:3000`)  
**Auth:** `Authorization: Bearer <access_token>`  
**workspaceId:** FE **không** gửi — gateway gắn `bioring-catalog`.

---

## 1. Nguyên tắc UX (nên làm)

```text
Màn chat trống
  ├─ Hiện starters (từ JSON FE)
  └─ User gõ / bấm chip
        │
        ▼
POST /knowledge/chat/query
  { question }                    ← không bắt buộc chatSessionId lần đầu
        │
        ▼
Lưu sessionId từ response
Render answer + products / packages / sources
  ├─ shouldAskClarifyingQuestion → chip theo missingFields (JSON FE)
  └─ RING + products rỗng         → emptyProductChips (JSON FE)
        │
        ▼
User bấm chip → gửi question mới cùng sessionId
```

1. **Không bắt buộc** `POST /sessions` trước khi hỏi.  
   Query lần đầu không có `chatSessionId` → BE tự tạo session (title ≈ 80 ký tự đầu của câu hỏi).
2. **Starters / chip làm rõ / chip nới lọc** là **FE-only JSON**. BE không trả danh sách chip; BE chỉ trả `answer`, `missingFields`, `shouldAskClarifyingQuestion`, …
3. Click chip = gọi lại `POST /query` với `question` = nội dung chip (cùng `sessionId`).

---

## 2. API chat

### 2.1 Hỏi đáp (API chính)

`POST /knowledge/chat/query`  
`Content-Type: application/json`

| Field | Bắt buộc | Mô tả |
|-------|----------|--------|
| `question` | ✅ | Câu hỏi / nội dung chip |
| `chatSessionId` | ❌ | UUID session; lần sau nên gửi |
| `documentIds` | ❌ | Giới hạn search vài PDF đã READY; chat thường **không** gửi |

```ts
type ChatQueryBody = {
  question: string;
  chatSessionId?: string;
  documentIds?: string[];
};
```

```ts
async function askChat(
  baseUrl: string,
  token: string,
  body: ChatQueryBody,
): Promise<ChatQueryResponse> {
  const res = await fetch(`${baseUrl}/knowledge/chat/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
```

**Timeout:** query có thể > 30–60s (LLM). Client nên timeout dài (vd. 90–120s), không abort sớm.

### 2.2 Response `POST /query`

```ts
type ChatQueryResponse = {
  messageId: string;
  sessionId: string; // luôn có — lưu vào state
  type: string; // clarification | ring_recommendation | policy_answer | ...
  intent: string; // RING_RECOMMENDATION | POLICY_QA | ...
  answer: string; // bubble assistant
  sources: ChatSource[];
  suggestedProducts: SuggestedProduct[];
  suggestedPackages: SuggestedPackage[];
  missingFields: string[]; // vd. ["purpose","budgetMax","style"]
  productFilters: Record<string, unknown>;
  shouldAskClarifyingQuestion: boolean;
};
```

| Field | FE dùng thế nào |
|-------|------------------|
| `answer` | Text bubble |
| `sessionId` | State session hiện tại |
| `shouldAskClarifyingQuestion` | `true` → hiện chip làm rõ (map từ `missingFields`) |
| `missingFields` | Key để lấy chip trong JSON FE |
| `suggestedProducts` | Card sản phẩm; `length === 0` + intent nhẫn → chip nới lọc |
| `suggestedPackages` | Card gói |
| `sources` | (Tuỳ chọn) nguồn tài liệu |
| `productFilters` | Debug / badge “đang lọc theo…” |
| `intent` / `type` | Badge UI (map label từ JSON) |

### 2.3 Session (tuỳ chọn)

| Method | Path | Khi nào |
|--------|------|---------|
| `POST` | `/knowledge/chat/sessions` | Tạo sẵn / đặt title thủ công |
| `GET` | `/knowledge/chat/sessions` | Sidebar lịch sử |
| `GET` | `/knowledge/chat/sessions/:sessionId/messages` | Mở lại hội thoại |

`POST /sessions` body:

```json
{ "title": "Tư vấn nhẫn cầu hôn" }
```

`title` **optional**. Không bắt buộc tạo session trước query.

#### Lịch sử messages

```ts
type ChatHistoryMessage = {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | string;
  content: string;
  intent?: string | null;
  type?: string | null;
  sources?: ChatSource[];
  suggestedProducts?: SuggestedProduct[];
  createdAt: string;
};
```

**Lưu ý:** history có thể **không** đủ `suggestedPackages` / `missingFields` / `shouldAskClarifyingQuestion`.  
Chip làm rõ / nới lọc ưu tiên gắn vào **response live** của `/query`. Khi load history: render `content` + products/sources nếu có.

---

## 3. File JSON copy — chỉnh theo ý FE

Nguồn chuẩn trong repo BE (copy sang FE):

[`docs/fe/chat-ui-copy.json`](./fe/chat-ui-copy.json)

### 3.1 Schema

```ts
type ChatUiCopy = {
  version: number;
  starters: StarterGroup[];
  clarificationChipsByMissingField: Record<string, QuickChip[]>;
  emptyProductChips: QuickChip[];
  intentLabels: Record<string, string>;
};

type StarterGroup = {
  id: string;
  title: string; // tiêu đề nhóm trên UI
  items: StarterItem[];
};

type StarterItem = {
  id: string;
  label: string; // short label / tooltip
  question: string; // gửi thẳng lên POST /query
};

type QuickChip = {
  label: string; // chữ trên chip
  question: string; // gửi lên POST /query khi click
};
```

### 3.2 Starters (câu gợi ý ban đầu)

- Hiện khi **chưa có message** (hoặc New Chat).
- Click item → `askChat({ question: item.question, chatSessionId? })`.
- Có thể đổi / thêm / xóa group & item trong JSON; **không** cần đổi BE.

Ví dụ rút gọn:

```json
{
  "starters": [
    {
      "id": "ring",
      "title": "Tư vấn nhẫn",
      "items": [
        {
          "id": "ring-clarify",
          "label": "Tư vấn mẫu nhẫn",
          "question": "Tư vấn cho tôi một mẫu nhẫn"
        }
      ]
    }
  ]
}
```

Câu mơ hồ kiểu “Tư vấn mẫu nhẫn” thường kích hoạt clarification phía BE → FE hiện chip theo mục 3.3.

### 3.3 Clarification chips (khai thác thêm khi mơ hồ)

**Khi nào hiện**

```ts
const needClarify =
  res.shouldAskClarifyingQuestion === true || res.type === 'clarification';
```

**Cách chọn chip**

```ts
function chipsFromMissingFields(
  missingFields: string[],
  copy: ChatUiCopy,
): QuickChip[] {
  const chips: QuickChip[] = [];
  const map = copy.clarificationChipsByMissingField;
  for (const key of missingFields) {
    if (map[key]?.length) chips.push(...map[key]);
  }
  return chips;
}
```

`missingFields` BE hay trả với tư vấn nhẫn: `purpose`, `budgetMax`, `style` (có thể thêm `stoneColor`, …).

**Click chip:** gửi `chip.question` (không phải chỉ `label`) cùng `sessionId`.

User có thể trả lời bằng **một câu gộp** thay vì bấm nhiều chip, ví dụ:

> Nhẫn cầu hôn dưới 10 triệu, phong cách tối giản

### 3.4 Empty product chips (không có mẫu khớp)

**Khi nào hiện**

```ts
const isRing =
  res.intent === 'RING_RECOMMENDATION' || res.type === 'ring_recommendation';
const noProducts = (res.suggestedProducts?.length ?? 0) === 0;

if (isRing && noProducts && !needClarify) {
  // Hiện emptyProductChips
  // BE thường đã viết TEMPLATE_NO_PRODUCTS trong `answer` —
  // đừng lặp lại banner “chưa có mẫu” nếu answer đã nói.
}
```

Click chip → gửi `question` trong `emptyProductChips` (câu đã soạn để BE nới budget / bỏ đá).

### 3.5 Intent labels

Map `res.intent` → chữ badge UI từ `intentLabels` trong JSON. Fallback: hiện raw intent.

---

## 4. Quy tắc render theo response

| Điều kiện | UI |
|-----------|-----|
| Luôn | Bubble `answer` |
| `shouldAskClarifyingQuestion` | Badge “Cần làm rõ” + chip từ `missingFields` |
| `suggestedProducts.length > 0` | Grid/card sản phẩm (ảnh, giá, `reason`) |
| Ring + products rỗng + không clarify | Chip `emptyProductChips` (không spam text trùng `answer`) |
| `suggestedPackages.length > 0` | Card gói |
| `sources.length > 0` | Collapsible nguồn (tên file + trang) |
| `productFilters` | (Optional) chip trạng thái lọc |

### Card sản phẩm (field hay dùng)

`id`, `name`, `price`, `material`, `style`, `purpose`, `stoneName`, `stoneColor`, `imageUrl`, `tags`, `reason`, `description`

### Card gói

`id`, `name`, `price`, `description`, `includedServices`, `estimatedDays`, `warranty`

---

## 5. Flow code mẫu (end-to-end)

```ts
import copy from './chat-ui-copy.json'; // hoặc fetch static asset

let sessionId: string | undefined;

async function sendQuestion(question: string) {
  const res = await askChat(BASE_URL, token, {
    question,
    chatSessionId: sessionId,
  });
  sessionId = res.sessionId;

  appendUser(question);
  appendAssistant(res);

  if (res.shouldAskClarifyingQuestion) {
    showChips(chipsFromMissingFields(res.missingFields, copy));
  } else if (
    res.intent === 'RING_RECOMMENDATION' &&
    res.suggestedProducts.length === 0
  ) {
    showChips(copy.emptyProductChips);
  } else {
    clearChips();
  }
}

// Starter / chip click
onChipClick((question) => sendQuestion(question));
```

### New Chat

```ts
sessionId = undefined;
clearMessages();
showStarters(copy.starters);
```

Không cần gọi API xóa session.

---

## 6. Intent BE (FE không gửi)

| `intent` | Thường gặp khi |
|----------|----------------|
| `RING_RECOMMENDATION` | Tư vấn mẫu nhẫn / catalog |
| `GEMSTONE_ADVICE` | Chọn đá / màu đá |
| `PACKAGE_QA` | Gói dịch vụ |
| `POLICY_QA` | Bảo hành, đổi trả, bảo mật… |
| `CUSTOM_DESIGN_CONSULTING` | Vân tay, sóng âm, thiết kế riêng |
| `GENERAL_RAG_QA` | Hỏi chung tài liệu |
| `CLARIFICATION` | (hiếm trên type) làm rõ |

Clarification nhẫn thường vẫn mang `intent = RING_RECOMMENDATION` + `shouldAskClarifyingQuestion = true` + `type = clarification`.

---

## 7. Checklist màn Chat

- [ ] Load `chat-ui-copy.json` (hoặc bản copy trong FE)
- [ ] Hiện `starters` khi empty state
- [ ] `POST /query` với `question`; lưu `sessionId`
- [ ] Không bắt buộc `POST /sessions` trước
- [ ] Timeout HTTP dài cho `/query`
- [ ] Render clarification chips từ `missingFields`
- [ ] Render products / packages / sources
- [ ] Empty products → `emptyProductChips`
- [ ] Sidebar: `GET /sessions` + `GET .../messages`
- [ ] (Optional) scoped `documentIds` chỉ khi admin chọn PDF READY

---

## 8. Lỗi thường gặp

| Triệu chứng | Nguyên nhân | FE xử lý |
|-------------|-------------|----------|
| 401 | Token hết hạn | Login lại |
| Query timeout | LLM chậm / OpenRouter | Tăng timeout; hiện “đang soạn…” |
| Clarification không có chip | `missingFields` rỗng hoặc key chưa có trong JSON | Fallback vài chip purpose/budget/style |
| Chip gửi `label` thay vì `question` | Map sai field | Luôn gửi `question` |
| History thiếu packages/clarify meta | API messages tối giản | Chỉ phụ thuộc live `/query` cho chip |
| `documentIds` 400 | Doc chưa READY | Không gửi, hoặc poll status trước |

---

## 9. TypeScript types gợi ý

```ts
type ChatSource = {
  documentId?: string;
  source?: string;
  page?: number;
  chunkIndex?: number;
  score?: number;
  contentPreview?: string;
};

type SuggestedProduct = {
  id: string;
  name: string;
  price?: number;
  material?: string;
  style?: string;
  purpose?: string;
  stoneName?: string;
  stoneColor?: string;
  imageUrl?: string;
  tags?: string[];
  reason?: string;
  description?: string;
};

type SuggestedPackage = {
  id: string;
  name: string;
  price?: number;
  description?: string;
  includedServices?: string[];
  estimatedDays?: number;
  warranty?: string;
};
```

---

## 10. Prototype tham chiếu

UI demo trong repo:

`prototype/bioring-chat-ui/`

- `starters.json` — tương đương phần `starters` của `chat-ui-copy.json`
- `app.js` — logic chip clarify / empty products

Nên đồng bộ copy về một file JSON trên FE production thay vì hard-code trong component.

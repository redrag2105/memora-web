# Memora Design System

Tài liệu style toàn diện để tái tạo giao diện Memora trên dự án mới (web y chang vibe / font / màu / motion).

Nguồn chuẩn trong repo gốc:

- `lib/theme/memora-theme.ts`
- `lib/ui/memora-tw.ts`
- `app/globals.css`
- `app/layout.tsx` (fonts)
- `components/landing/memora-motion.ts`
- `lib/gsap-setup.ts`
- `lib/smooth-scroll.ts`

## Customer UI Foundation

Cart, Account và danh sách Claims dùng nhóm token `customer-*` trong `app/globals.css`. Palette lấy ivory, navy và champagne từ các màu thương hiệu. Nền trang, surface, surface nổi, chữ, đường viền và trạng thái có tên theo vai trò. Phần Discovery dùng các recipe `tw` hiện có.

- Dùng `customerUi.container`, `CustomerMasthead` và `CustomerPageHeading` theo bố cục của route. Heading dùng Cormorant Garamond. Nội dung chức năng dùng Lato. Tổng tiền và ngày giờ trong danh sách dùng `tabular-nums`.
- Dùng các biến thể `customer-primary`, `customer-secondary`, `customer-tertiary`, `customer-destructive` và `customer-icon` của `Button`. Kích thước `customer` và `customer-icon` cho vùng thao tác từ 44 px. Dùng primary cho bước hiện tại, secondary cho thao tác bổ trợ và tertiary cho điều hướng trong ngữ cảnh.
- Dùng `appearance="customer"` cho Input, Textarea, Dialog và AlertDialog. Select native dùng `customerUi.control`. Radio và checkbox native dùng `customerUi.choice`. OTP giữ nguyên thuộc tính nhập liệu và validation rồi thêm `customerUi.otp`.
- Dùng `CustomerLoading`, `CustomerState`, `CustomerNotice` và `CustomerStatus` cho phản hồi giao diện. Giữ thông điệp tải, rỗng, lỗi và thiếu quyền tương ứng với kết quả thật. Dùng nhãn chữ cùng màu trạng thái.

### Copy tiếng Anh đề xuất cho các phase tiếp theo

| Giá trị hệ thống | Copy và điều kiện hiển thị |
| --- | --- |
| Production Lock | **Approved for production** khi bản ghi khóa đang hiệu lực. **Awaiting production approval** khi báo giá đã được chấp nhận và xưởng chưa xác nhận sản xuất. |
| Version bindings | **Ring design used for this quote** trong chi tiết báo giá. Giữ số phiên bản khi khách cần đối chiếu. |
| Ring reference IDs | **Ring 1**, **Ring 2** khi có số nhẫn được xác nhận. Giữ **Ring reference** cho mã cần tra cứu. |
| Source records | **Fingerprint capture** hoặc **SoundWave recording** khi đã biết loại nguồn. Hiển thị riêng trạng thái tiếp nhận, xử lý và phê duyệt. |
| Payment stage codes | **First deposit (P1)**, **Second payment (P2)** và **Final balance (P3)** cho đúng kỳ đã ghi nhận. Dùng **Full payment** cho giao dịch lịch sử thuộc loại đó. |
| Confirmation records | **Accepted quote** cho xác nhận báo giá. Trình bày thời điểm xác nhận và quyết định sản xuất theo từng bản ghi. |

---

## 1. Vibe & Brand Personality

| Thuộc tính       | Mô tả                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| **Ngành**        | Luxury jewelry / O2O personalized rings                                                                  |
| **Tông cảm xúc** | Thanh lịch, ấm, tối giản, editorial, “atelier”                                                           |
| **Không khí**    | Cream ấm + navy sâu + vàng champagne; nhiều khoảng thở; ánh sáng mềm                                     |
| **Tone chữ**     | Ít chữ, tracking rộng cho label; display serif lớn cho headline                                          |
| **Không làm**    | Purple-indigo AI default, glow neon, pill dày bóng nhiều lớp, dark mode mặc định, card dày đặc trên hero |

**Nguyên tắc bố cục**

1. Một composition rõ ràng mỗi viewport (không biến landing thành dashboard).
2. Brand / product name phải là tín hiệu hero, không chỉ chữ nav.
3. Background không phẳng đơn sắc — dùng radial soft accent hoặc ảnh/atmosphere.
4. Motion tạo hierarchy, không ồn: 2–3 chuyển động có chủ đích mỗi màn.
5. Card chỉ khi cần tương tác; hero không dùng card.

---

## 2. Color Palette

### 2.1 Brand tokens (dùng chính)

| Token                  | Hex (CSS / Tailwind) | Hex (TS constant) | Vai trò                                |
| ---------------------- | -------------------- | ----------------- | -------------------------------------- |
| `ring-primary`         | `#1A3340`            | `#1A3642`         | Navy chính — text, CTA tối             |
| `ring-secondary`       | `#0A1519`            | `#0C1F27`         | Nền tối sâu / footer / surfaces dark   |
| `ring-accent`          | `#C9AD7A`            | `#B69B7A`         | Champagne gold — accent, label, border |
| `ring-accent-soft`     | `#DCC9A0`            | —                 | Gold nhạt hơn                          |
| `ring-background`      | `#FAF7F2`            | `#F8F7F5`         | Nền trang ấm (cream)                   |
| `ring-background-warm` | `#F2ECE3`            | —                 | Cream ấm hơn (panel / studio)          |
| `shop-body`            | `#243440`            | —                 | Body text trên nền sáng                |
| `shop-muted`           | `#475C66`            | —                 | Secondary text                         |
| `txt-inverse`          | `#FAF8F5`            | `#FFFFFF` (gần)   | Text trên nền tối                      |
| `txt-muted`            | `#9EA3A8`            | `#8C939A`         | Placeholder / meta                     |

### 2.2 Semantic (TS)

```ts
btnPrimaryBg: "#B69B7A";
btnPrimaryHover: "#A08768";
btnDisabledBg: "#EAE7E1";
btnDisabledText: "#A8A39C";
borderLight: "#E6E4E0";
statusError: "#A85A54";
statusSuccess: "#4A6B5C";
studioBackground: "#F6F4EF";
textMain: "#1E2328";
textBody: "#4A525A";
```

### 2.3 Surface patterns

**Light surface**

```txt
bg-ring-background
+ radial-gradient(ellipse 90% 70% at 80% 20%, accent ~7% opacity → transparent)
```

**Dark surface**

```txt
bg-ring-secondary
+ radial navy từ góc phải trên
+ radial accent rất nhẹ (~6%) góc trái dưới
text-txt-inverse
```

**Footer**

```txt
linear-gradient(180deg, #071114 → #050707)
border-top: ring-accent / 12%
```

### 2.4 Opacity conventions

- Border accent: `/12` → `/22` → `/45` → `/55` → `/70`
- Text primary: thường `/72` → `/88` → full
- Glass / frosted: `bg-white/45`–`/70` + `backdrop-blur-md|xl`
- Shadow: mềm, lớn, thấp contrast — ví dụ `rgba(10,21,25,0.08–0.18)`

---

## 3. Typography

### 3.1 Font stack (Next.js / Google Fonts)

| Role                         | Font                                | CSS variable        | Tailwind         |
| ---------------------------- | ----------------------------------- | ------------------- | ---------------- |
| **Sans (body / UI)**         | Lato 400, 700                       | `--font-lato`       | `font-sans`      |
| **Serif (display / titles)** | Cormorant Garamond 400–700 + italic | `--font-gretha`     | `font-serif`     |
| **Alt sans (legacy shop)**   | Plus Jakarta Sans 400               | `--font-articulat`  | `font-articulat` |
| **Mono**                     | Geist Mono                          | `--font-geist-mono` | `font-mono`      |

```ts
// app/layout.tsx pattern
Lato → --font-lato
Cormorant_Garamond → --font-gretha
Plus_Jakarta_Sans → --font-articulat
Geist_Mono → --font-geist-mono
```

### 3.2 Body defaults

```css
body {
  font-family: Lato / font-sans;
  font-size: 16px;
  font-weight: 300; /* light feel — dùng Lato 400 làm base visual */
  line-height: 1.7;
  letter-spacing: subtle;
  color: ring-primary;
  background: ring-background;
  -webkit-font-smoothing: antialiased;
}
h1–h6 { font-serif; tracking: -0.025em; }
```

### 3.3 Type recipes (copy nguyên)

**Eyebrow / label**

```txt
font-sans text-[9px] md:text-[10px]
uppercase tracking-[0.34em] md:tracking-[0.38em]
text-ring-accent/70
```

**Section title**

```txt
font-serif text-[clamp(2.75rem,5.5vw,4.5rem)]
font-medium leading-[1.04] tracking-[-0.03em]
```

**Title accent word**

```txt
font-normal text-ring-accent italic   /* tw.titleAccent */
```

**Body large**

```txt
font-sans text-lg font-light leading-[1.72] tracking-[0.012em]
```

**Body small**

```txt
font-sans text-sm font-light leading-relaxed
```

**Footer mark**

```txt
font-serif text-[clamp(1.15rem,1.7vw,1.35rem)]
tracking-[0.42em] uppercase text-ring-accent/68
```

**CTA text**

```txt
font-sans text-[10px] font-medium tracking-[0.32em] uppercase
```

---

## 4. Spacing, Radius, Layout

### 4.1 Radius

| Token          | Value                                       | Dùng                        |
| -------------- | ------------------------------------------- | --------------------------- |
| `--radius`     | `0.25rem` (4px)                             | Base shadcn — góc sắc, sang |
| CTA pills      | `rounded-full`                              | Nút primary / outline       |
| Cards / panels | `rounded-xl` → `rounded-[1.35rem]`–`1.5rem` | Modal, chat panel           |
| Cipher legacy  | `4px`                                       | Shop cũ                     |

### 4.2 Section rhythm

```txt
sectionPadding: px-[clamp(1.5rem,5vw,4rem)] py-[clamp(6rem,14vw,9rem)]
container: mx-auto w-full max-w-6xl
headLine accent: h-px w-[4.5rem] from-ring-accent/70 → transparent
```

### 4.3 Scrollbar

Ẩn scrollbar toàn site (`::-webkit-scrollbar { display: none }`, `scrollbar-width: none`) — cảm giác editorial sạch.

---

## 5. Components & UI Patterns

### 5.1 Primary button (glass gold)

```txt
rounded-full
border border-ring-accent/55
bg-[rgba(255,252,246,0.78)]
backdrop-blur-md
text-[10px] tracking-[0.32em] uppercase text-ring-primary/88
shadow: soft gold + inset white highlight
hover: -translate-y-0.5, border accent mạnh hơn, bg white/90
transition: all 500ms
```

### 5.2 Outline button

```txt
rounded-full border-ring-primary/18 bg-transparent
same type treatment
hover: border-accent/55 bg-white/45 -translate-y-0.5
```

### 5.3 Modal / elevated panel

```txt
bg-ring-background
border-ring-accent/20
rounded-[1.5rem]
shadow-[0_24px_80px_rgba(10,21,25,0.18)]
optional: radial gold highlight góc trên
backdrop overlay: ring-secondary/45 + blur-[3px]
```

### 5.4 Floating edge tag (AI / utility)

```txt
fixed right-0, vertically centered
narrow vertical strip (≈ w-7 / 28px)
flush mép phải, rounded-l-sm, border-r-0
bg white hoặc glass (white/40 + backdrop-blur)
text dọc: writing-mode vertical-rl + rotate-180
mũi tên mảnh ChevronLeft (stroke ~1.25)
open panel sang trái; close chậm hơn open (~700ms vs 500ms)
```

### 5.5 Iconography

- Lucide / Hugeicons — **stroke mỏng** (1.25–1.75)
- Không emoji, không icon dày bóng

---

## 6. Motion & Animation

### 6.1 CSS motion tokens

```css
--memora-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
--memora-duration-fast: 0.65s;
--memora-duration-slow: 1.8s;

/* legacy shop */
--cipher-ease: cubic-bezier(0.625, 0.05, 0, 1);
--cipher-duration-fast: 0.15s;
--cipher-duration-slow: 0.65s;
```

### 6.2 GSAP defaults

```ts
gsap.defaults({ ease: "power3.out", duration: 0.5 });

MEMORA_EASE_OUT = "power3.out";
MEMORA_EASE_EXPO = "expo.out";
MEMORA_EASE_IN = "power3.in";
MEMORA_EASE_INOUT = "power3.inOut";
MEMORA_EASE_SCROLL = "sine.inOut";

DURATION = { fast: 0.65, medium: 1.1, slow: 1.8, reveal: 2.6 };
```

### 6.3 Custom eases (luxury / hardware feel)

```ts
"ring-glide"; // panel / chat open
"ring-scale"; // scale reveals
"machined"; // precision IoT
"chassis-slot";
CustomWiggle: ("haptic", "alert-pulse");
```

### 6.4 Motion rules

1. Ưu tiên **transform + opacity** (không animate layout width/height nếu tránh được).
2. Reveal chậm, sang: `0.65s–1.8s`, ease out mạnh.
3. Hover CTA: lift nhẹ `-translate-y-0.5`, duration ~500ms.
4. Open nhanh hơn close một chút (ví dụ 500 vs 700).
5. Luôn tôn trọng `prefers-reduced-motion` → duration ~0 / skip blur.
6. Text: SplitText chars/words fade + y + optional blur nhẹ.
7. `will-change: transform, opacity` trên layer motion.

### 6.5 Smooth scroll (Lenis)

```ts
duration: 1.26;
easing: expo - ish(1.001 - Math.pow(2, -10 * t));
lerp: 0.078;
wheelMultiplier: 0.74;
syncTouch: true;
overscroll: false;
```

- Sync Lenis với GSAP ScrollTrigger via `scrollerProxy` + ticker.
- Nested scroll UI: `data-lenis-prevent` + `prevent: (node) => node.closest("[data-lenis-prevent]|[data-ai-chat-root]")`.

---

## 7. Stack gợi ý để clone

```txt
Next.js (App Router) + React 19
Tailwind CSS v4
GSAP + @gsap/react (+ ScrollTrigger, SplitText, CustomEase…)
Lenis (smooth scroll)
lucide-react / @hugeicons
shadcn/ui (radius nhỏ 0.25rem) — chỉ cho primitive
```

### Bootstrap màu nhanh (Tailwind v4 `@theme`)

```css
@theme inline {
  --font-sans: var(--font-lato), "Lato", system-ui, sans-serif;
  --font-serif: var(--font-gretha), "Cormorant Garamond", Georgia, serif;
  --font-mono: var(--font-geist-mono);

  --color-ring-primary: #1a3340;
  --color-ring-secondary: #0a1519;
  --color-ring-accent: #c9ad7a;
  --color-ring-accent-soft: #dcc9a0;
  --color-ring-background: #faf7f2;
  --color-ring-background-warm: #f2ece3;
  --color-shop-muted: #475c66;
  --color-shop-body: #243440;
  --color-txt-inverse: #faf8f5;
  --color-txt-muted: #9ea3a8;
}

:root {
  --radius: 0.25rem;
  --memora-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --memora-duration-fast: 0.65s;
  --memora-duration-slow: 1.8s;
}
```

### Shared class kit (port `lib/ui/memora-tw.ts`)

Copy nguyên object `tw` (label, sectionTitle, titleAccent, btnPrimary, btnOutline, surfaceLight, surfaceDark, footer, headLine, …).

---

## 8. Checklist “nhìn giống Memora”

- [ ] Nền cream `#FAF7F2`, chữ navy `#1A3340`, accent gold `#C9AD7A`
- [ ] Headline = Cormorant Garamond; body/UI = Lato light + wide tracking labels
- [ ] Nút pill mỏng, glass cream + border gold, tracking uppercase
- [ ] Radial accent rất nhẹ trên surface (không gradient tím)
- [ ] GSAP + Lenis, ease chậm sang (`power3.out` / `ring-glide`)
- [ ] Radius nhỏ trên UI system; pill chỉ cho CTA
- [ ] Scrollbar ẩn; shadow mềm tối navy/gold
- [ ] Không purple glow, không dashboard-first hero, không emoji

---

## 9. File map tham chiếu nhanh

| Cần                       | File                                  |
| ------------------------- | ------------------------------------- |
| Hex constants             | `lib/theme/memora-theme.ts`           |
| Class recipes             | `lib/ui/memora-tw.ts`                 |
| CSS tokens                | `app/globals.css`                     |
| Fonts                     | `app/layout.tsx`                      |
| Motion constants          | `components/landing/memora-motion.ts` |
| GSAP setup / custom eases | `lib/gsap-setup.ts`                   |
| Lenis                     | `lib/smooth-scroll.ts`                |
| Logo                      | `components/ui/memora-logo.tsx`       |

---

_Tài liệu này mô tả design system FE Memora web tại thời điểm xuất bản. Khi clone sang dự án mới: giữ token + recipe trước, rồi mới đổi nội dung thương hiệu._

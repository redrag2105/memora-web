# Memora Hero Header — Portable Export

Folder độc lập để copy sang dự án Next.js khác. Gồm hero fullscreen với video nền, intro GSAP, nav header, scroll lock, và parallax chuột.

## Cấu trúc

```
hero-header/
├── components/
│   ├── OccupiedHero.tsx      # Section hero chính
│   ├── HeroNav.tsx           # Header nav (COLLECTION | ATELIER)
│   ├── HeroBackgroundVideo.tsx
│   └── ScrollManager.tsx     # Tùy chọn — reset scroll khi load
├── hooks/
│   ├── use-occupied-hero-motion.ts
│   ├── use-memora-scroll-lock.ts
│   └── use-in-view.ts
├── lib/
│   ├── landing-scroll-config.ts
│   └── scroll-to-section.ts
├── styles/
│   └── hero-tokens.css       # Tailwind tokens + typography
├── public/
│   └── video/
│       └── hero.mp4          # Video nền hero
├── hero-config.ts            # Title, tagline, nav, video URL
└── index.ts
```

## Dependencies

```bash
npm install gsap @gsap/react lucide-react
```

- **ScrollToPlugin** (GSAP bonus): dùng trong `scroll-to-section.ts` để scroll mượt tới section. Cần [GSAP Club](https://gsap.com/pricing/) hoặc thay bằng `element.scrollIntoView({ behavior: "smooth" })` nếu không có license.

## Tích hợp (Next.js 14+ / App Router)

### 1. Copy folder

Copy toàn bộ `hero-header/` vào dự án, ví dụ:

```
your-project/
├── components/hero-header/   # hoặc lib/hero-header/
└── public/video/hero.mp4     # copy từ public/video/hero.mp4
```

### 2. Fonts (layout.tsx)

```tsx
import { Cormorant_Garamond, Lato } from "next/font/google";

const lato = Lato({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-lato",
  display: "swap",
});

const gretha = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-gretha",
  display: "swap",
});

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${lato.variable} ${gretha.variable}`}>
      <body>
        <ScrollManager />
        {children}
      </body>
    </html>
  );
}
```

### 3. CSS tokens (globals.css)

```css
@import "tailwindcss";
@import "./components/hero-header/styles/hero-tokens.css";
```

### 4. Trang landing

```tsx
import { OccupiedHero } from "@/components/hero-header";

export default function Page() {
  return (
    <main>
      <OccupiedHero />
      <section id="collection">...</section>
      <section id="atelier">...</section>
    </main>
  );
}
```

### 5. Cấu hình

Chỉnh `hero-config.ts`:

| Constant         | Mô tả                                     |
| ---------------- | ----------------------------------------- |
| `HERO_VIDEO_URL` | Đường dẫn video trong `public/`           |
| `HERO_TITLE`     | Tiêu đề lớn (animation từng chữ)          |
| `HERO_TAGLINE`   | 2 dòng tagline                            |
| `HERO_NAV_LINKS` | Nav links — `href` phải khớp `id` section |

Nếu đổi số lượng nav links, cập nhật `grid-cols-2` trong `HeroNav.tsx` cho khớp.

## Hành vi

1. **Scroll lock** — Chặn scroll cho đến khi intro animation kết thúc (event `memora:travel-complete`) hoặc sau 9.5s fallback.
2. **Title drift** — Sau intro, title thu nhỏ và drift lên góc phải header.
3. **Video** — Autoplay có âm thanh nếu browser cho phép; mute khi scroll ra khỏi hero; nút toggle góc dưới phải.
4. **Nav click** — Scroll tới section + unlock scroll (`memora:force-unlock`).

## Path alias

Các file dùng import tương đối trong folder — không phụ thuộc `@/`. Sau khi copy, có thể import qua alias dự án:

```ts
import { OccupiedHero } from "@/components/hero-header";
```

## Ghi chú

- Section hero dùng `id="section-1"`.
- Các section nav cần `id="collection"` và `id="atelier"` (hoặc chỉnh trong `hero-config.ts`).
- Tailwind 4 với `@theme` tokens — nếu dùng Tailwind 3, map tokens sang `tailwind.config` thủ công.

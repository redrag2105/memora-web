# Memora — Page Roadmap

> **Archived planning baseline (11/06/2026).** This roadmap describes the old
> five-flow model. Use [`docs/new-flows/MEMORA_MAIN_FLOWS_MASTER.md`](../new-flows/MEMORA_MAIN_FLOWS_MASTER.md)
> as the business source of truth and `/demo` as the current prototype index.

Thư mục này bổ sung cho [`docs/flows/`](../flows/) — mô tả **page nào cần làm** để cover đủ 5 micro-flows (MF-01 → MF-05).

| File                                                     | Mô tả                                                    |
| -------------------------------------------------------- | -------------------------------------------------------- |
| [`pages-to-build.md`](./pages-to-build.md)               | Danh sách đầy đủ page, route, flow, priority, trạng thái |
| [`implementation-phases.md`](./implementation-phases.md) | Gợi ý thứ tự triển khai theo phase                       |
| [`static-pages.md`](./static-pages.md)                   | Page nào code cứng / mock được **không cần API**         |

## Đã có (marketing)

- `/` — Landing
- `/about` — About
- `/shop` — Collection (thiếu filter/package)
- `/shop/[id]` — Product detail (thiếu package & base design)
- `/shop/immersive` — 3D preview

## Gap lớn nhất

1. **Ring Studio** (MF-01 base + MF-02 online + MF-03 in-store)
2. **QR Memory Page** công khai (MF-04)
3. **Checkout / delivery / final payment** (MF-04)
4. **Post-sales hub** — QR, secret, support (MF-05)
5. **Store staff** — check-in, IoT, biometric session (MF-03)

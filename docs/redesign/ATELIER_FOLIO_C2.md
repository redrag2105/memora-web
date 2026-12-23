# Atelier Folio C2 · Shopping bag

The source baseline is `2ee3ce5` on `dev`. The supplied `MEMORA_Cart_Concepts.html` defines Concept A. The implementation uses the existing navbar, MEMORA fonts, shared controls and source data.

## Implementation

| Area | Files and responsibilities |
| --- | --- |
| Shopping bag and mobile checkout | `cart-layout.tsx`, `cart-page.tsx` and `cart.module.css` hold the page, loading states and responsive composition. Both checkout actions consume the same selected count, eligible destination and accessible status. |
| Rows and actions | `cart-item-card.tsx` reuses `RingMetadata`, `CheckoutRingThumbnail` and `PriceAmount`. `cart-controls.tsx` makes item removal visible, retains Design Code sharing and duplication, and reuses destructive confirmations. |
| Disclosures | `guest-cart-transfer.tsx` reuses explicit guest claim controls. `design-code-ticket.tsx` removes the collapsed form from layout and focus while retaining form state. |
| Shared pricing and documents | `cart-bill-items.ts`, `checkout-summary.tsx`, `folio.tsx`, `folio-dialogs.tsx`, `folio.module.css` and `folio-document.ts` add the Cart presentation to the existing bill and item adapter. Cart emphasizes the merchandise estimate and bounds the thumbnail strip to four images. The expanded bill uses the same items and totals. |

Selected IDs determine the estimate and bill. Missing item prices are represented as unavailable. A known estimate and the development Lunar discount stay visible when a separate condition blocks checkout. Item prices are shown before the basket discount. Delivery remains pending until checkout and the preview deposit excludes delivery. The production pricing policy and the AF2 Checkout presentation retain their existing ownership.

The mobile bar sits above the bottom safe area and the layout reserves space for it. Input focus and an open modal temporarily hide it. The design reference includes simulated discount prices and an Undo demo. The app follows the authorized pricing helpers and existing irreversible removal confirmation for both scopes.

## Browser evidence

Edge rendered the reference and app independently. Cart used synthetic, distinct drafts with configured catalog renders and long Vietnamese product names. The viewport matrix covered 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768, 768 × 1024, 430 × 932, 390 × 844, 375 × 812, 360 × 800 and 320 × 700. The Cart cases covered 0, 1, 2, 3, 6, 10, 24 and 25 items. The 25-item fixture preserved the full selection and bill, showed the request capacity message and disabled Checkout.

| Requested capture | Evidence |
| --- | --- |
| Concept A | [Desktop reference](../../coverage/atelier-folio-c2/reference-1440.png) · [Mobile reference](../../coverage/atelier-folio-c2/reference-390.png) |
| Six rings and ten rings | [1920, six](../../coverage/atelier-folio-c2/cart-1920.png) · [1440, ten](../../coverage/atelier-folio-c2/cart-1440.png) |
| Short desktop | [1280 × 720](../../coverage/atelier-folio-c2/cart-1280.png) |
| Mobile Cart and persistent action | [390 Cart](../../coverage/atelier-folio-c2/cart-390.png) · [390 floating checkout bar](../../coverage/atelier-folio-c2/floating-390.png) |
| 320 px edge case, six rings and large VND amount | [320 Cart](../../coverage/atelier-folio-c2/cart-320.png) · [320 expanded bill](../../coverage/atelier-folio-c2/bill-320.png) |
| Full bill with ten items | [1440 bill](../../coverage/atelier-folio-c2/bill-1440.png) |
| Expanded guest transfer | [Account Cart at 390](../../coverage/atelier-folio-c2/guest-transfer-expanded-390.png) |
| Removal confirmation | [Item confirmation](../../coverage/atelier-folio-c2/remove-1440.png) |
| Empty state | [Empty bag at 430](../../coverage/atelier-folio-c2/empty-430.png) |

The Cart checks covered mixed selection, deselect, delayed estimates, known discounts on a blocked estimate, removing the blocked item from selection, an exact Checkout handoff and return, complete bill contents, focus restoration and no horizontal overflow. The account fixture verified partial guest transfer, selection retention and confirmed item and bulk removal. The mobile check used browser input focus to exercise the keyboard guard. Physical device keyboard and safe-area behavior remain unverified. Design Code opening and closing were exercised, while live code redemption remained outside the fixture.

Focused ESLint passed. `npm test` passed 707 of 707 tests in both the shared checkout and the isolated C2 worktree. The existing shared tests and a C2 assertion cover Cart row ordering, the Lunar discount and deposit and the unavailable merchandise amount. The browser fixtures do not create real orders or payments. [Viewport matrix](../../coverage/atelier-folio-c2/viewport-matrix.log) · [Account browser log](../../coverage/atelier-folio-c2/account-final.log) · [Isolated test log](../../coverage/atelier-folio-c2/test-isolated.log)

TypeScript and `npm run build -- --webpack` passed in a detached worktree at `2ee3ce5`. All 14 C2 source and test files matched the shared worktree byte for byte. The standalone production server passed the 1440 × 900 and 390 × 844 Cart fixtures with the development Lunar campaign hidden. The desktop fixture opened the real Studio edit route with a synthetic draft and used Back to cart to verify that all ten selections were retained. The fixture exercised navigation without submitting a configuration update. The shared worktree build compiled and then stopped during TypeScript checking at an independently modified Studio comparison in `original-design-workspace.tsx:887`. [Isolated build](../../coverage/atelier-folio-c2/build-isolated.log) · [Production browser log](../../coverage/atelier-folio-c2/production-edit-return.log) · [Shared build log](../../coverage/atelier-folio-c2/build.log)

## Readiness

C2 provides the visual Cart foundation for the later integration phase. C3 has not started. Live multi-item ordering still depends on verified Gateway, Commerce and downstream capacity. The 24-draft transport bound, feature gate, signed reviews, owner checks and pair-specific Studio and source rules remain in place. The C2 edits are uncommitted in `dev` at `2ee3ce5`.

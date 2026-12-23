# Atelier Folio AF2 refinement

The refinement starts from `79e70de` on `dev`. The implementation lives in the local worktree. Buy Now, Cart and Studio continue to enter the same `/checkout` flow.

## Implementation

| Phase | Changes | Reused components and contracts |
| --- | --- | --- |
| AF2-R.1 · Details and receipt | Centered the masthead, aligned the step indicator with the transaction heading, refined contact and receiving fields, and added recovery for unsupported or unavailable preview delivery. Short workspaces disclose the item list while keeping totals and the full bill action available. | `CheckoutFrame`, `CheckoutProgress`, `CheckoutPhoneCode`, `FolioBill`, `FolioBillItems`, `FolioBillTotals`, `PriceAmount`, and the shared local delivery estimate. |
| AF2-R.2 · Review | Grouped contact and receiving information, promoted the first deposit in the payment schedule, and placed the explanation beside the desktop CTA. On mobile the action stays full width and retains the existing keyboard handling. | `CheckoutReviewDetails`, `PriceAmount`, the existing footer, form submission, verification and PayOS handoff. |
| AF2-R.3 · Complete | Framed the confirmation beside verified product imagery where available, arranged paired rings evenly, grouped the receipt details and shortened the attempt-keyed reveal. | `CheckoutComplete`, `CheckoutRingThumbnail`, `FolioBillDialog`, and the existing payment and issued receipt checks. |

With an unknown delivery fee, the two bills show net merchandise excluding delivery and retain the first-deposit estimate. The estimated order total and remaining balance appear after a fee is available. The preview keeps the Lunar discount at 5% and P1 at 50% of net merchandise. Full delivery charges are added to the preview balance after that deposit. Checkout quotes, placement rules, and real payment authority stay with the existing commerce flow.

## Visual comparison

Before captures are from AF2.3. After captures use the same application and synthetic preview journey. The two same-template rings differ in material and size. The product names and contact fixture exercise stacked Vietnamese accents.

[Desktop comparison](../../coverage/atelier-folio-refinement/comparison-1440.png) · [Mobile comparison](../../coverage/atelier-folio-refinement/comparison-390.png)

| Surface | Before | After |
| --- | --- | --- |
| Details · 1440 | [AF2.3](../../coverage/atelier-folio-af23/details-1440.png) | [Refinement](../../coverage/atelier-folio-refinement/details-1440.png) |
| Review · 1440 | [AF2.3](../../coverage/atelier-folio-af23/review-1440.png) | [Refinement](../../coverage/atelier-folio-refinement/review-1440.png) |
| Complete · 1440 | [AF2.3](../../coverage/atelier-folio-af23/complete-1440.png) | [Refinement](../../coverage/atelier-folio-refinement/complete-1440.png) |
| Complete · 390 | [AF2.3](../../coverage/atelier-folio-af23/complete-390.png) | [Refinement](../../coverage/atelier-folio-refinement/complete-390.png) |
| Expanded bill · 390 | [AF2.3](../../coverage/atelier-folio-af23/bill-390.png) | [Refinement](../../coverage/atelier-folio-refinement/bill-390.png) |

## Verification

- Edge ran the real checkout in development mode at 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768, 390 × 844, 360 × 800 and 320 × 700. The two-ring fixture checked compact and expanded estimate totals, Phone OTP, Edit, keyboard dismissal and focus restoration, and a single simulation under double activation. The 1440 px pass also confirmed unsupported and unavailable fee recovery. A separate 1440 px fixture passed with one piece. [Browser log](../../coverage/atelier-folio-refinement/preview-browser-final.log)
- The initial mobile check found a mismatch between the keyboard state attribute and its CSS selector. The corrected footer returns to normal document flow while the simulated visual viewport is shortened and resumes its fixed position afterward. Native iOS and Android keyboards were outside the browser fixture.
- The delivery fixture covered pickup, pending selection, free and paid delivery, and out-of-area and unpriced addresses. During recovery the first deposit retained the same value and Review stayed on Details until a supported fee was available.
- The isolated component preview exercised a three-piece bill at 1440, 390 and 320 px. The production two-piece selection limit remains in place. Browser checks covered document, ordinary confirmation, destructive confirmation, operational and acknowledgement dialogs, plus the existing customer and luminous appearances. The operational dialog stayed open on Escape while pending. Each dialog passed the viewport, focus trap, dismissal, restoration and scroll-lock checks. Captures include the inline notices and the success, information, warning, error and loading toast fixtures. [Dialog captures](../../coverage/atelier-folio-refinement/dialogs/)
- The standalone production build passed the one-ring journey at all eight sizes and a two-ring journey at 1440 px. The fixtures covered 75.000.000 ₫, guest email verification including wrong and expired codes, a third-ring selection redirect, an out-of-stock gate, one placement and one PayOS initiation, pending status, a temporary payment-status failure, matching confirmation, an issued invoice summary, matching, missing and mismatched receipts, and Order Detail with browser Back and Forward. Bill views triggered zero quote, placement or payment writes. Mobile styling was checked with the browser's forced autofill state and a simulated reduced visual viewport. [Standalone browser log](../../coverage/atelier-folio-refinement/production-final.log) · [Issued receipt fixture](../../coverage/atelier-folio-refinement/production/issued-receipt-1440.png)
- The final presentation pass applied the same serif amount style to the production reviewed total as to the preview total. The development component fixture verified the same value and typeface in compact and expanded bills at 1440 and 390 px. The rebuilt standalone app passed the same typography checks in the one-ring journey at 390 and 1440 px and the two-ring journey at 1440 px. [Development typography check](../../coverage/atelier-folio-refinement/development-typography.log) · [Standalone typography check](../../coverage/atelier-folio-refinement/production-typography.log)
- Focused ESLint passed. `npm test` passed 696 tests in the shared checkout and 695 in the isolated checkout containing the final Folio changes. The shared checkout count includes a concurrent Studio test. The isolated `next typegen` and `tsc --noEmit --incremental false` passed. An earlier shared TypeScript run encountered unresolved names in the concurrently edited Studio workbench. [Shared test log](../../coverage/atelier-folio-refinement/test.log) · [Isolated test log](../../coverage/atelier-folio-refinement/test-isolated-final.log) · [Isolated TypeScript log](../../coverage/atelier-folio-refinement/typescript-isolated-final.log)
- The documented `npm run build -- --webpack` succeeded in the shared checkout, including TypeScript, 107 static-generation entries and the repository postbuild step. The cross-drive isolated Webpack attempt failed to resolve the linked dependencies, so the standalone browser checks used the build produced on the repository drive. [Build log](../../coverage/atelier-folio-refinement/build-final.log)

## Checkout layout follow-up

The checkout layout follow-up puts name and email on the first desktop row, with phone and verification on the next row. On narrow screens the fields stack in the same order. The step indicator distributes its markers evenly. The compact bill centers the logo and strengthens the paper outline and separators. Checkout buttons share a pill radius while retaining their existing primary, secondary and link treatments.

Edge verified the field alignment, equal step spacing, bill styling, button radius, and preview checkout with OTP at 1440, 390 and 320 px. Focused ESLint and TypeScript passed. [Desktop](../../coverage/atelier-folio-checkout-polish/details-1440.png) · [Mobile OTP](../../coverage/atelier-folio-checkout-polish/otp-390.png) · [Browser log](../../coverage/atelier-folio-checkout-polish/browser.log)

## Files

- Checkout presentation and behavior in `components/cart/cart-place-order.tsx`, `checkout-complete.tsx`, `checkout-phone-verification.tsx`, `checkout-review-details.tsx` and `checkout.module.css`.
- Shared bill rendering and styling in `components/ui/folio.tsx`, `folio-dialogs.tsx` and `folio.module.css`.
- Presentation rows in `lib/ui/folio-document.ts` and targeted assertions in `lib/checkout-preview-pricing.test.mjs`.
- Handoff in `docs/CURRENT_STATE.md` and this report. QA evidence lives under the ignored `coverage/atelier-folio-refinement/` directory.

The diff adds no runtime packages, inline styles, or new routes. Configured rendering continues to use the owned catalog descriptor. Where the guest order response supplies no compatible descriptor, Complete shows the piece names. Catalog thumbnails can visibly soften at larger display sizes.

## Backend and rollout

The browser runs used synthetic Gateway responses, including order placement, payment and document responses. The Phone OTP flow ran through the development-only handler. Live Gateway address eligibility and shipping prices, PayOS and webhook reconciliation, receipt and invoice issuance, and guest/account ownership across deployed endpoints still require backend acceptance. Production rollout remains open.

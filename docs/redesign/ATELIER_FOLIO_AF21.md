# Atelier Folio V3 · AF2.1 pricing and receipt

## Source audit and implementation

The audit started on `dev` at `6863fb8`. The Preset Product Detail purchase ticket used the existing serif face at weight 500 with lining and tabular numerals. The checkout draft used the 30% order-policy helper in `lib/catalog/cart-checkout-quote.ts`, while the checkout sidebar separately displayed a proposed Lunar discount and a second deposit figure. The development payment simulation used the regular checkout estimate and a second calculation. The selected-address lookup already returned an optional road distance with the verified delivery response. The order-facing checkout proof did not contain a delivery fee or a shipping rate.

AF2.1 uses the accepted ring quote lines for preview merchandise prices. The existing Lunar utility applies the 5% preview discount once to the eligible aggregate. The preview deposit rounds half a đồng up from 50% of discounted merchandise. The shipping charge is applied in full to the estimated total and unpaid balance. The compact receipt, full bill and development completion use the same preview pricing model. The existing checkout gate requires an eligible, current estimate and the development Phone OTP flag before the simulated pricing can be shown. The real placement command, PayOS attempt and authoritative payment callback retain their existing amount sources and policy.

The preview treats merchandise on the current eligible development quote as campaign-eligible. The production payload has no eligibility field for this offer. The preview fee adapter reads the validated address response's road distance. It applies a mock rate table of 0 Vietnamese đồng through 5 km, 35,000 through 12 km and 60,000 through 20 km. Unavailable distances and addresses outside those preview bands use separate display states. These bands are development fixtures. The server still owns road coverage and delivery-address verification. The existing lookup aborts superseded requests. Address distance is retained only in the local checkout draft alongside the current address proof. It is excluded from the order command.

The single receipt contains a merchandise subtotal, one applicable Lunar discount, delivery, the estimated total, first deposit and estimated unpaid balance. A pending delivery amount is never displayed as free. The old Lunar accordion and its separate total were removed from checkout. The receipt uses the existing Folio row renderer, portal and focus lifecycle, and the shared PriceAmount adopts the Preset purchase ticket's typography for display and deposit amounts. Production invoice and payment views continue to display their supplied amounts.

Checkout now opts into the existing body clipping behavior used for routes with sticky content. The former body overflow setting created a scroll container around the sticky footer and receipt. A viewport dock replaces the sticky action on single-column layouts so the button can remain visible when the summary precedes the form. Details retain a footer-sized scroll reserve. The width and step alignment from V2 remain.

## Browser verification

The real Next development checkout passed the synthetic preview flow at 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 390 × 844 and 360 × 800 in Edge with reduced motion. The test uses two distinct configurations of the same ring template. It verifies no horizontal overflow, visible first action, a single discount line, matching bill total, Escape and trigger focus restoration, and zero real placement or payment writes.

At 1440 and 390 px, simulated pickup totals ₫7,125,000, after a ₫375,000 discount from ₫7,500,000 of merchandise. A mock 9 km delivery costs ₫35,000. It changes the estimated total to ₫7,160,000 and the unpaid balance to ₫3,597,500. The deposit remains ₫3,562,500. A mock 3 km address shows free delivery separately from the pending state. Both runs verified local Phone OTP and displayed the same simulated amount and balance at Complete. [Browser results](../../coverage/atelier-folio-af21/preview-results.json)

[Desktop details](../../coverage/atelier-folio-af21/details-1920.png) · [Short laptop details](../../coverage/atelier-folio-af21/details-1280.png) · [360 px details](../../coverage/atelier-folio-af21/details-360.png) · [Mobile full bill](../../coverage/atelier-folio-af21/bill-390.png) · [Preview completion](../../coverage/atelier-folio-af21/complete-1440.png)

The production-mode catalog fixture verified Product Detail Buy Now for both a guest and a signed-in account, and guest Cart Continue to checkout. Each showed the unified Folio bill. The only write was the intercepted cart insert in each case. [Entry results](../../coverage/atelier-folio-af21/entry-results.json)

The final production-mode checkout fixture passed Details, Review, Deposit and Complete at 1920, 1440, 1366, 1280, 1024, 390, 360 and 320 px. Each run recorded exactly one intercepted placement and one intercepted payment attempt, and displayed the fixture's existing 30% deposit with the preview rate and discount absent. It checked the centered progress group, the 1440 px desktop shell, mobile receipt expansion, full-bill keyboard interaction and the visible action. [Production browser log](../../coverage/atelier-folio-af21/production-browser-final.log) · [360 px production viewport](../../coverage/atelier-folio-af21/production/viewport-360.png)

Focused ESLint passed. The repository suite passed 693 tests and the focused pricing check passed nine. Webpack compiled, checked TypeScript, generated 107 pages and packaged standalone output. [Test log](../../coverage/atelier-folio-af21/test.log) · [Focused pricing tests](../../coverage/atelier-folio-af21/pricing-tests-final.log) · [Production build](../../coverage/atelier-folio-af21/build-final.log)

## Files

- Pricing and tests · `lib/catalog/checkout-preview-pricing.ts`, `lib/catalog/cart-checkout-quote.ts`, `lib/ui/folio-document.ts`, `lib/checkout-preview-pricing.test.mjs`
- Checkout · `components/cart/cart-place-order.tsx`, `checkout-details-draft.ts`, `checkout-frame.tsx`, `checkout-page.tsx`, `checkout-summary.tsx`, `checkout-complete.tsx`, `checkout.module.css`, `app/globals.css`
- Shared UI · `components/ui/price-amount.tsx`, `price-amount.module.css`, `folio.tsx`, `folio.module.css`, `folio-dialogs.tsx`
- Existing consumers · `components/collection/product/product-detail-page.tsx`, `preset-product.module.css`, `components/account/order-delivery-address.tsx`, `order-pay-os-payment.tsx`, `components/account/orders/order-document-frame.tsx`

## Backend dependencies

The first-release deposit policy, real Lunar eligibility and discount, shipping rates, phone-only production tracking and notifications, and any change to the payable amount require authoritative backend contracts. The current order checkout retains the existing 30% estimator. Missing production fees and amounts remain subject to the existing quote and payment responses.

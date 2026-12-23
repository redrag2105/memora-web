# Atelier Folio V3 · AF2.3 Sealed by MEMORA

## Confirmation

Complete switches to a single editorial composition with the Memora logo, an attempt-keyed check stroke, one heading, the order reference and the recorded deposit. A verified remaining balance appears when an issued owned invoice provides it. Checkout progress and the form receipt sidebar leave the screen at this stage. The production deposit screen retains its payment panel until the existing PayOS status path returns a matching confirmed attempt.

One or two purchased pieces use the configured thumbnail component when the authorized record exposes its preview descriptor. The guest order-detail response can supply names and piece numbers only. In that case the confirmation keeps the names and count. Development completion keeps its demo reference, first deposit and balance from the AF2.1 preview snapshot. Its document action opens a preview breakdown and its next shopping link goes to Collection.

The production receipt action is available after the existing account or guest document endpoint returns an issued receipt for the owned order and confirmed transaction. Client presentation checks the amount and VND currency. The guest variant also checks the returned order and transaction IDs. The account variant checks the recorded reference and P1 stage through the existing scoped endpoint. The issued document dialog reuses the shared paper, logo, focus restoration and financial rows. If the receipt is unavailable, View order remains available. Fingerprint, SoundWave and other eligible orders see conditional next steps based on the ring data already exposed to the customer.

The completion sequence uses a short opacity/translation transition and a 760 ms combined check-stroke sequence. It preserves the existing per-attempt replay guard and reduced-motion preference.

## Files

`components/cart/checkout-frame.tsx`, `checkout-complete.tsx`, `checkout-deposit.tsx`, `checkout-page.tsx`, `checkout-summary.tsx`, `cart-place-order.tsx` and `checkout.module.css` supply the completion layout, reusable catalog previews and the bound receipt read. `components/ui/folio-dialogs.tsx` and `lib/ui/folio-document.ts` extend the shared document presentation. `lib/catalog/checkout-deposit-receipt.ts` validates the existing response shapes, with focused coverage in `lib/checkout-deposit-receipt.test.mjs`.

## Verification

Edge passed the preview flow at 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 390 × 844 and 360 × 800 with reduced motion. The 1440 and 390 px fixtures displayed two catalog photos matched to the selected template and metals. A rapid double click produced one successful local simulation. The completion retained the preview deposit and balance, and the preview bill returned focus on Escape. [Preview results](../../coverage/atelier-folio-af23/preview-results.json) · [Desktop](../../coverage/atelier-folio-af23/complete-1440.png) · [Mobile](../../coverage/atelier-folio-af23/complete-390.png)

The production-mode browser fixture passed eight viewport sizes across Details, Review, Deposit and Complete. It recorded one intercepted placement and payment attempt per run, showed completion only after the matching status, and kept the payment confirmation after reload without replaying it. An issued receipt appeared at 1440 px. An otherwise valid-looking receipt with a mismatched amount was withheld at 390 px. Missing receipts preserved the order action. [Production result](../../coverage/atelier-folio-af23/production-browser.log) · [Issued receipt](../../coverage/atelier-folio-af23/production/issued-receipt-1440.png)

Focused ESLint and 695 repository tests passed. The test suite includes two receipt-binding tests and four preview-pricing tests. [ESLint log](../../coverage/atelier-folio-af23/eslint.log) · [Repository tests](../../coverage/atelier-folio-af23/test.log)

## Remaining dependencies

Real issuance, official first-release deposit terms, shipping policy, catalog thumbnail coverage and production provider behavior require authorized backend acceptance. The receipt lookup uses existing scoped GET endpoints. It leaves order placement, receipt issuance and the payment provider contract unchanged. The current ring response does not expose an authorized Text fulfillment instruction or a configured guest photo.

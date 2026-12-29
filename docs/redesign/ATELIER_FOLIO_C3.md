# Atelier Folio C3 · Signature Receipt Edition

Web baseline `b1e7e4d` on `dev`. C3 removes customer-controlled source sharing and refines the C2 Cart and Folio bills. Combined checkout beyond the capacity of the inspected Gateway and Commerce remains blocked.

## Implementation

- Checkout removed the source-choice fieldset, radio controls, React state, prop, client validation and command field. The exact reviewed draft packages determine whether the BFF sends the legacy `SEPARATE` field. A caller-supplied mode fails command validation. The placement receipt must match the mode actually sent and contain every signed draft ID with its own package.
- Cart, account and guest review, and placement use the same order-service capability check. The applied limit in the legacy service is independent of personalization. The 24-ID URL, review and request bounds keep their original roles. Cart shows every selected item and retains valid selections on returning from Studio. Selections beyond the URL bound use same-tab storage scoped to the current cart for edit-return only. Cart shows an explicit recovery message if checkout capacity or that return is unavailable.
- Review uses the existing Folio rows for material, size, gemstone, engraving and the next per-ring step. Fingerprint indicates walk-in capture after deposit and subsequent web adjustment of scale and rotation only. SoundWave shows the final recording already locked in Studio. Never prompt for SW again after deposit. A single notice explains the remaining work. The existing privacy and first-deposit acknowledgements still require explicit customer action. Text remains an MF01 target pending the current catalog and order write contracts.
- The Cart uses larger rendered thumbnails on spacious screens and the existing selected treatment and motion tokens. The summary sticks below the reserved 64 px navbar on taller desktop viewports and scrolls in the page on shorter screens. The shared mobile Checkout action displays its disabled reason in place. Modal and keyboard interaction suppress the dock, and ordinary bottom toasts sit above its reserved space.
- `FolioBill`, `FolioPaper`, `FolioBillDialog`, `PriceAmount`, `CheckoutSummary`, the existing Cart hooks and the existing Checkout frame still own presentation and interaction. The order review and placement routes retain ownership, revisions, quote expiry, inventory and idempotent submission checks. The phone preview, payment and downstream source writers use their established routes.

## Backend contract

Read-only source audit used the local backend `main` at `c781bd87` and its `origin/dev` reference at `b0df136a`. This establishes the inspected source behavior. Deployed Gateway and authorized staging acceptance remain open.

| Boundary | Checked source and supported behavior |
| --- | --- |
| DESIG-005 · `POST /api/v1/cart/validate-checkout` | Gateway `apps/api-gateway/src/modules/design/cart/dto/validate-checkout.request.dto.ts:12` enforces `ArrayMaxSize(2)`. Commerce `apps/commerce-service/src/modules/design/cart/application/validate-checkout.use-case.ts:52` also rejects a larger selection. |
| `POST /api/v1/orders` | Gateway `apps/api-gateway/src/modules/ordering/checkout-orders/dto/create-order.request.dto.ts:117,129` caps both selected IDs and expected revisions at two. Commerce `apps/commerce-service/src/modules/ordering/ordering-core/application/create-order.use-case.ts:66–67` repeats the guard. The RPC uses repeated IDs and revisions. The Commerce transaction at `prisma-ordering-orders.delegate.ts:484` converts only selected draft IDs at their exact reviewed revisions. |
| Legacy matching pair | Commerce `create-order.use-case.ts:204–220` requires `sourcePlanMode` for two identical non-NONE packages. The BFF sends `SEPARATE` for that case and expects the same mode in the receipt. A single ring or mixed pair uses the existing `N/A` receipt mode. |
| After deposit | Commerce creates distinct order items. Operations checks exact ring scope for consent, capture and upload. Its legacy two-ring consent scope is available only for a recorded `SHARED` order. Existing historical reads and Design Code, Digital Memory and WebAR authorization are retained. Independent assignment on newly authorized multi-ring orders needs downstream acceptance. |

`MEMORA_MULTI_RING_CHECKOUT` remains off for the inspected backend and the production fixture. Cart displays the capability message while preserving prices and full-bill access. The feature requires revised Gateway and Commerce validators, exact item and source binding in the receipt, preservation of unselected Cart drafts, and verified consumers in Operations and other clients. Orders larger than the existing URL transport additionally need an authorized bounded checkout session or equivalent contract.

## Checkout pricing

The development Lunar rate applies to eligible catalog merchandise, including the existing Fingerprint and SoundWave packages. Cart and Checkout share the same pricing helper. It rounds 5% once on the eligible basket, subtracts it from merchandise, then rounds half of discounted merchandise to whole VND for the estimated first deposit. The delivery fee contributes to the estimated order total and remaining balance. Existing simulation eligibility continues to require a final-quote estimate. Preview values do not enter signed totals, placement or PayOS.

The two-ring fixture used 7.200.000 ₫ merchandise and a 360.000 ₫ preview discount. Pickup produced 6.840.000 ₫ total and 3.420.000 ₫ estimated deposit and balance. The independent delivery fixture verifies that 35.000 ₫ increases the total and balance by 35.000 ₫ with the deposit held constant. Production bills consume checked quote lines and the existing terms. The inspected contract supplies zero delivery charge in checkout quotes and no applied Lunar amount. Production continues to use the current 30% deposit estimate where supported and the authoritative payment snapshot for the amount actually due.

## Verification

Real Edge browser tests used intercepted synthetic data. No external order or payment was created. The Cart viewport matrix covered 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768, 430 × 932, 390 × 844, 375 × 812, 360 × 800 and 320 × 700. It verified empty and mixed selections, slow and changed prices, six and ten rings, the 24 and 25 ring boundaries, full-bill item and total parity, edit-return, modal focus and mobile wrapping. The account fixture covered partial guest transfer and confirmed item and bulk removal.

Checkout fixtures covered matching Fingerprint and SoundWave pairs, All-NONE guest checkout, account access for personalized guest designs, and the service gate for three personalized or mixed rings. Tests exercised acknowledged terms, the preview OTP, post-deposit row metadata, pickup and a 9 km delivery estimate. Route tests verify exact receipt mapping, replay of the same request, rejection of an incorrect receipt mode and legacy source compatibility. Text engraving and live independent source acquisition remain outside the verified contract.

The 25-ring fixture entered the real Studio edit route and returned with every selection restored and checkout still disabled. Desktop scroll verified the sticky summary below the navbar. The 390 px fixture verified that a bottom Sonner toast and the dock can coexist. [Cart matrix](../../coverage/atelier-folio-c3/cart-browser.log) · [25-ring edit return](../../coverage/atelier-folio-c3/edit-return-25.log) · [Sticky and toast](../../coverage/atelier-folio-c3/cart-sticky-toast.log) · [Account Cart](../../coverage/atelier-folio-c3/transfer-browser.log)

Focused ESLint, TypeScript and all 711 tests passed. `npm test` used Node 22.17 with its type-stripping flag. `npm run build -- --webpack` passed on the detached worktree snapshot, which also included the independently modified Studio files present when the snapshot was taken. The standalone build passed desktop and mobile Cart and the six Checkout fixtures. It exercised guest email verification, kept the preview promotion out of the production bill and reduced a rapid double click to one intercepted placement attempt. [ESLint](../../coverage/atelier-folio-c3/eslint.log) · [Test run](../../coverage/atelier-folio-c3/test-verified.log) · [Webpack build](../../coverage/atelier-folio-c3/build-verified.log) · [Production browser](../../coverage/atelier-folio-c3/production-browser.log)

| Evidence | Captures |
| --- | --- |
| Desktop Cart | [1920 × 1080](../../coverage/atelier-folio-c3/cart-1920.png) · [1440 × 900](../../coverage/atelier-folio-c3/cart-1440.png) · [1280 × 720](../../coverage/atelier-folio-c3/cart-1280.png) |
| Mobile Cart and full bill | [390 px Cart](../../coverage/atelier-folio-c3/cart-390.png) · [320 px Cart](../../coverage/atelier-folio-c3/cart-320.png) · [24-ring Cart](../../coverage/atelier-folio-c3/cart-375.png) · [10-ring bill](../../coverage/atelier-folio-c3/bill-1440.png) |
| Checkout Review | [Fingerprint · desktop](../../coverage/atelier-folio-c3/review-fingerprint-1440.png) · [SoundWave · mobile](../../coverage/atelier-folio-c3/review-soundwave-390.png) · [SoundWave full bill](../../coverage/atelier-folio-c3/review-bill-soundwave-390.png) · [Guest preview complete](../../coverage/atelier-folio-c3/complete-preview-320.png) |
| Standalone production | [Fingerprint · desktop](../../coverage/atelier-folio-c3/production/review-fingerprint-1440.png) · [Guest delivery · 320 px](../../coverage/atelier-folio-c3/production/review-guest-320.png) |
| Account Cart | [Partial guest transfer](../../coverage/atelier-folio-c3/guest-transfer-expanded-390.png) |

## Remaining risks for C4

C3 frontend and BFF compatibility can be reviewed in the uncommitted worktree on `dev` at `b1e7e4d`. End-to-end multi-ring ordering and production rollout are open. Verify the authorized backend revisions and downstream consumers for more than two items, strict per-ring source and consent scope, Text support, live campaign and payable deposit terms, inventory and protection of unselected drafts. Exercise exact receipt, idempotent recovery and payment reconciliation on authorized staging before enabling the capability. Browser viewport emulation does not verify a physical device keyboard or safe-area inset.

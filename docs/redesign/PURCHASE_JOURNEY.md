# Purchase journey and backend alignment

The latest pushed `dev` baseline was `448ca88b76f1dc8b8653f5bda65a6781630c2b15`. The product page continues the Luminous Collections layout. For the separation between setting, stone and size, see the [Brilliant Earth configurator](https://www.brilliantearth.com/engagement-rings/gemstone/).

## Implemented with existing contracts

| Surface | Mapping and behavior |
| --- | --- |
| Preset detail | Published Catalog variant, size, gemstone and package selection. The same configuration powers the details section, estimate and draft. Engraving fees come from successful estimates. The breadcrumb, gallery and rail share one desktop sticky column. |
| Digital Memory | The existing `memoryEnabled` cart field is opt-in for `FINGERPRINT` and `SOUNDWAVE`. Selecting `NONE` clears it. It participates in receipt reuse, so a previously saved draft cannot be reused after a change to the entitlement. The discovery panel reuses the Memory Kit and `/video/webar-demo.mp4`. Guest-visible examples are sample artwork. The protected editor and post-deposit, per-ring access continue through the existing Order Detail links. |
| Checkout | Existing quote, availability, guest and recipient checks. The summary distinguishes a cart estimate from the payable deposit provided in Order Detail. The method-specific forms and no-initial-booking flow continue through the existing checkout. |
| Deposit feedback | The existing PayOS confirmation state only appears after the response matches the locally initiated attempt ID, amount and stage. The first-deposit receipt state uses `DEPOSIT_P1` and a reduced-motion-aware celebration. Refreshing the order without an active attempt does not restart that animation. |
| Receiving | Existing booking uses server-provided dates and the appointment snapshot. `lib/delivery-appointment.ts` maps `booking.dates`, `expectedAppointmentId` and `snapshot` plus the confirmed appointment and payment deadline. The server continues to determine booking eligibility and confirmation. |

## Backend decisions and gaps

The field names in the proposed column are design suggestions. The frontend does not request undocumented endpoints or parse these proposals as live fields.

| Capability | Observed source and screens affected | Proposed server representation | Impact |
| --- | --- | --- | --- |
| 50% proposal across P1/P2/P3 | `create-order.use-case.ts`, `ordering-state.ts` and the quote delegate still implement legacy 30% paths. Official payment comes from the current Order Detail payment review and receipt. | Resolve payment plan version with server-calculated stage amount, currency, balance, quote revision and due date across order creation, invoicing and payment. | Blocks enabling 50%. No client recalculation or stage migration. |
| Production and receiving estimate | Published estimate returns price breakdown. Existing appointment dates describe eligible booking, rather than a pre-purchase estimate. Affects Product Detail, Checkout and Order Detail. | Offer a read-only estimate keyed to validated configuration and fulfillment, with production and receiving windows, condition such as engraving approval, and calculation timestamp. | Blocks exact date display. Product Detail can show the conditional next step today. |
| QC-only gate, E+2 and time windows | Brief calls QC-only scheduling a proposed change. Delivery currently supports date booking and separately assigned windows. Store rules and delivery availability are not interchangeable. | Return eligibility and reason, ready timestamp, earliest date and reservable windows only where supported. Continue binding reservations to the authoritative appointment snapshot and payment deadline. | Blocks changing the eligibility gate and selectable time windows. Existing booking remains available under its server rules. |
| Custom geometry and quotation | `/design/custom/[productId]` displays the validated preset reference. The audited backend has no verified custom geometry or quote creation path. | Authenticated custom design record with source template and independent versions, feasibility review and signed quote acceptance. | Blocks AI design submission and payment for custom work. |
| Six-month warranty and free lifetime cleaning | Backend claim policy still uses `addMonthsHcmc(handover, 12)`. Historical paid polishing entitlements remain authoritative. | Return eligible ring coverage, version/effective date, service scope and entitlement terms per ring. | Blocks advertising the new terms as active and changing claims or services. |

Live authenticated purchase, PayOS and booking were not exercised. The local account endpoint returns HTTP 503. Existing retry, ownership, quote and appointment safeguards were retained.

## Verification and files

The browser run used the published preset and isolated estimate and cart responses. It checked 320, 375, 390, 768, 1024, 1280, 1440 and 1920 px. The breadcrumb held at 86 px at three desktop scroll positions. The test closed the Memory panel with Escape, switched to `NONE` and confirmed that this cleared the option, and checked that rapid Add to bag clicks produced one request with `memoryEnabled: true`. [Browser result](../../coverage/preset-product-v2/purchase-journey.json) · [Desktop](../../coverage/preset-product-v2/1440-purchase-journey.png) · [Mobile drawer](../../coverage/preset-product-v2/390-memory-drawer.png)

This pass changed `product-detail-page.tsx`, `product-detail-notes.tsx` and `preset-product.module.css` under `components/collection/product/`, `studio-benefit-preview.tsx` and `studio-benefit-preview.module.css` under `components/shop/designer/`, `app/(marketing)/design/custom/[productId]/page.tsx`, `components/cart/checkout-summary.tsx`, `components/account/order-pay-os-payment.tsx`, `components/account/payment-confirmed.module.css` and this document. Order Detail still uses its existing editor and booking presentation. Redesigning those surfaces and verifying authenticated PayOS from start to finish remain outstanding.

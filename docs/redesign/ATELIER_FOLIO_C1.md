# Atelier Folio C1 · Cart and multi-item order foundation

The brief audited `79e70de`. Implementation started from clean web `dev` at `c85f696`. The changes are in the local worktree. Concept A visual redesign belongs to C2.

## Selection, transport and ownership

- Cart selects by draft UUID and keeps distinct configurations as distinct pieces. Eligible Cart drafts participate in Select all. Individually removable drafts can be managed separately. If a selected draft cannot check out, Cart keeps it selected and explains the eligibility or stock issue before proceeding.
- The same list drives counts, estimates, the shared Folio bill, Checkout and the route back from editing. Checkout verifies exact ownership and revisions after reading the current Cart. Duplicate, invalid and missing IDs cannot become a smaller order. Existing Studio handoff remains limited to that workspace’s two drafts.
- Cart and Checkout carry a bounded list of up to 24 UUIDs. The 1536-character authentication allowance is restricted to validated Cart-related routes and their existing recovery wrappers. Legacy one- and two-ring UUID links still work. An opaque reference would add shared state and a new lifecycle. The bounded link fits the existing Google state cookie and needs no new reference store. The list does not confer ownership or establish an estimate.
- Account review accepts up to 8192 bytes. Guest review accepts up to 200,000 bytes for per-draft configuration snapshots and keeps the 20,000-byte limit for other mutations. The signed review payload is capped at 8192 encoded characters. Order placement accepts up to 16,384 bytes. The same review signature, actor, revision, expiry, request ID and price checks apply.
- The existing explicit transfer confirmation is collapsed by default. The authoritative response determines which rings move and which remain. Ordinary transfer preserves the existing account selection. Explicit Checkout resume still requires the exact requested drafts. Bulk removal keeps the revocation warning, confirmed selection, partial outcome and existing safe retry behavior.

## Pricing and shared surfaces

Cart uses `useCartPrices`, the existing price formatter and the same Folio item adapter, document rows and receipt dialog as Checkout. The compact bill shows at most two piece previews and counts the full selection. The expanded bill renders the complete list from the same snapshot. Pending checks retain the available estimates with status feedback. Checkout must obtain a current authoritative quote before submission.

The ten-ring Lunar fixture shows 24.000.000 ₫ merchandise, a single 1.200.000 ₫ discount, 22.800.000 ₫ net merchandise and 11.400.000 ₫ preview deposit. Cart shows the delivery fee as pending. Adding a 35.000 ₫ delivery fee in the Checkout fixture yields a 22.835.000 ₫ order estimate and 11.435.000 ₫ balance. The runtime 30% deposit calculation remains authoritative.

## Backend and consumer findings

| Area | C1 status |
| --- | --- |
| Web Cart, Checkout review, price recovery and placement | Schemas support bounded multi-ring selections. Placement sends one command with all revisions and requires the receipt to account for every requested UUID and personalization package. |
| Gateway review and placement | Local backend checkout `c781bd87` still has two-item validators in `validate-checkout.request.dto.ts` and `create-order.request.dto.ts`. Commerce also rejects larger lists in `validate-checkout.use-case.ts` and `create-order.use-case.ts`. |
| Web Order Detail and guest tracking | General order snapshot, item numbering, ring readback and quote-line display schemas accept larger collections. Protected personalization, consent, source processing, technical placement and lock contracts retain their current bounds. |
| Source assignment and final confirmation | C1 preserves the existing two-ring SHARED/SEPARATE rule. A larger selection containing personalization is blocked with a source-capability message. Further work requires explicitly authorized source groups per ring and compatible consent and final confirmation contracts. |
| Production, invoices and handover | Backend production authorization and sales document repositories still check the pair limit. Pickup and delivery DTOs need verification along with Manager/Portal, Jeweler, Customer Mobile and Shipper consumers. Verify field cardinality, identity, sequencing and reconciliation before enabling the capability. |

`MEMORA_MULTI_RING_CHECKOUT` is off by default. With the current backend, the server returns a capability message for larger reviews and refuses the corresponding placement. Enable the flag only in a controlled environment with a compatible Gateway and Commerce deployment. Tests used synthetic gateway contracts.

## Files and verification

- `components/cart` and `app/(marketing)/cart` own selection, transfer, local pricing and shared bill composition. Checkout and the existing Studio editor use the validated Cart return link to restore the selection.
- `lib/catalog/order-selection.ts`, `lib/account-destination.ts`, Cart schemas and the matching API handlers own the request bounds and authorization-preserving handoff.
- `server/cart-claim.ts` and `server/cart` own review, placement and capability enforcement. The order read schemas generalize collection display independently of these writes.
- Edge fixtures at 1440, 390 and 320 px used 10 distinct draft IDs and covered mixed selection, deselect all, compact and expanded bills, focus restoration, the exact Checkout request and the capability response. A compatible synthetic quote at 1440 px reached Review and Complete with all 10 rings and the same Lunar deposit. A double activation produced one simulation request and zero order writes. The Cart now renders a stable initial shell when Studio has already warmed the client cache, and the rerun reported no hydration errors. [Desktop Cart](../../coverage/atelier-folio-c1/cart-1440.png) · [390 px full bill](../../coverage/atelier-folio-c1/bill-390.png) · [Checkout Review](../../coverage/atelier-folio-c1/checkout-review-1440.png) · [Checkout Complete](../../coverage/atelier-folio-c1/checkout-complete-1440.png) · [Browser log](../../coverage/atelier-folio-c1/browser-verified.log)
- The 390 px account fixture showed the unavailable-selection notice when one requested ring was absent. The transfer stayed collapsed until expanded, the account selection survived a partial move, and a double activation sent one claim. [Transfer screenshot](../../coverage/atelier-folio-c1/guest-transfer-collapsed-390.png) · [Browser log](../../coverage/atelier-folio-c1/transfer.log)
- Focused ESLint passed. `npm test` passed 700 of 700 tests in the isolated C1 worktree. The suite covers exact handoff up to the transport bound, stale/tampered reviews, receipt rejection when a requested draft is missing, stable request ID on retry, three simultaneously repriced drafts, and the existing guest claim and removal contracts. [Focused lint log](../../coverage/atelier-folio-c1/eslint-final.log) · [Isolated tests](../../coverage/atelier-folio-c1/test-isolated.log)
- The shared checkout run passed 699 of 700 tests. The failure is the independently edited Original Studio V1 draft round-trip, which drops `previewText`. Shared Webpack compilation passed and the Next.js production check halted on a separate type error for the concurrently edited Studio `recordingLater` prop. [Shared tests](../../coverage/atelier-folio-c1/test-resumed.log) · [Shared build](../../coverage/atelier-folio-c1/build-final.log)
- In the isolated worktree, `tsc --noEmit --incremental false` passed and `npm run build -- --webpack` completed all 107 pages and repository postbuild. Edge then passed the production-mode Cart and capability-gated Checkout at 1440, 390 and 320 px using synthetic responses. The fixture reports expected failed resource messages for routes it aborts and a 422 for the guarded review. [Isolated build](../../coverage/atelier-folio-c1/build-isolated.log) · [Standalone browser log](../../coverage/atelier-folio-c1/browser-production.log)

## Go/No-Go

**C2 · Go for visual work after approval.** The Cart can present and retain dynamic selections and reuse the Folio financial presentation.

**Production multi-item ordering · No-Go.** Gateway and Commerce validation, payment and invoice reconciliation, production and handover consumers, and supported personalization source grouping need contract and integration verification.

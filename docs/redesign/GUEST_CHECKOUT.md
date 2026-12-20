# Preset Buy Now and Guest Checkout

> **Existing runtime and legacy evidence.** The [MF01 business contract](../mf01/BUSINESS_CONTRACT.md) governs targets for new-policy orders. This report documents the current email-verified guest flow, 30% estimate and locally isolated phone preview. Production phone proof, optional email and 50% terms require the [M6 release gates](../mf01/API_CONTRACT_GAPS.md).

## Checkout contact, verification and receiving

Phase 2 retains the Bright Porcelain shell and uses the Gateway, IAM, and Commerce contracts checked at backend revision `b0df136a`. The web component collects the recipient for this order. Profile and registration stay outside the guest form.

| Contract | Web implementation |
| --- | --- |
| Recipient | `checkoutRecipient` trims an international name, rejects control characters, strips permitted telephone separators while retaining any supplied country prefix, and normalizes email through `checkoutEmail`. Contact errors appear at the associated input. |
| Guest verification | `POST /api/guest/orders/verify` validates the signed checkout ticket on request and confirms the six-digit OTP against the HttpOnly challenge. Checkout requests receive only `expiresAt` and `resendAt` alongside `ok`. The IAM cooldown is 60 seconds. Guest access for checkout binds to the guest cart token and the normalized email. A replacement quote for the same binding can reuse verification. A changed email or an expired guest session requires recovery. |
| Receiving | `PICKUP` and `DELIVERY` are explicit. Delivery uses the existing guest cart or authenticated lookup, then requires the address and signed proof returned by the coverage review. Pickup sends only recipient and pickup data. The earliest delivery day is two calendar days from the delivery invitation email in Ho Chi Minh City, subject to the Operations schedule and cutoff. |
| Placement | The signed ticket binds the order request ID, actor, draft revisions and reviewed total. The client replays the same complete command after an uncertain result. A renewed ticket is used only after normal review or explicit price acceptance. After reload, a status marker directs recovery to Orders without persisting the signed command. |
| Personalization and payment | Verified guests can place No engraving orders. Fingerprint and SoundWave use the account flow with existing versioned acknowledgements. For an eligible guest order, a verified placement receipt opens the first-deposit step. |

The initial checkout contract has no authoritative readiness date or pickup address. Order Detail owns scheduling. Live email delivery, VietMap coverage and PayOS settlement require authorized services and test identities.

## Current personalization access

The 2026-12-17 product direction retains guest ordering for No engraving with cart-bound email verification. Fingerprint, SoundWave and Design Yours require sign-in. New personalized guest writes are rejected, and existing guest drafts stay eligible for recovery and review. The earlier proposal for personalized guest order placement below is historical. [Review and regression evidence](QA_REPORT.md#product-detail-and-checkout-review--2026-12-17)

## Local recovery and purchase review · 2026-12-17

The checkout was re-audited on `dev` at `50150e0` against Gateway/Commerce/Operations `c781bd87`. In the unconfigured local web process, the cookieless account session returned `200 signed-out`, guest session creation returned `404`, and the guest cart returned `404 disabled`. The working directory had no `.env` or Account settings in the process environment. Neither guest request reached Gateway. A request carrying an account cookie can also receive `503` when the shared configuration is absent. An expired authenticated session still requires recovery as that account.

Local setup now follows the ignored `.env` procedure in [FE test setup](../FE_TEST_SETUP.md). It uses the documented Gateway, the exact browser origin and a new local cookie-signing key. Keep the signing key consistent within each deployment. Once loaded, a wrong Origin received `403`, and Cart without a guest cookie received `401 guest-expired`. The actual Gateway issued a guest session from a cookieless request. The BFF set a scoped HttpOnly cookie, returned `200` on the next request and kept the same cookie. The session BFF calls the public Gateway identity route independently of account authentication. Gateway still needs IAM and its anonymous session store. Its optional trusted-ingress header signature is separate from the web cookie-signing key. A `502` after the origin check indicates a failed or unrecognized Gateway response, except for the rate-limit response mapped to `429`. [Redacted local session verification](../../coverage/checkout-recovery/local-session.txt)

| Stage | Web endpoints | Gateway or business contract |
| --- | --- | --- |
| Configure and save | `POST /api/catalog/estimate`; `GET /api/account/session?verify=1`; `POST /api/account/refresh` when required; `POST /api/guest/session`; `POST /api/guest/cart` or `POST /api/account/cart/items` | Catalog reprices the exact selection. Gateway creates a guest session at `POST /identities/guest/sessions`. The BFF seals the token in a scoped HttpOnly cookie. Read and write routes retain their existing scoping. |
| Review | `GET` and `POST /api/{guest,account}/cart`; `/api/catalog/cart-images` for the published preview and gemstone labels | Cart uses `/cart/validate-checkout` to revalidate the selected rows. Checkout signs a short-lived review with the exact actor, revision and quote. The order summary uses authoritative breakdown lines when available. A current all-NONE quote can display a 30% first-deposit estimate and its estimated balance. |
| Verify and place | `POST /api/guest/orders/verify`; `POST /api/{guest,account}/orders/checkout` | Guest email verification binds to the anonymous cart and contact. `/orders` receives the existing stable request ID and performs the order write. FP/SW guest drafts remain viewable, but the backend requires an authenticated customer for placement. |
| Payment and access | `GET /api/{guest,account}/orders`; `GET` and `POST /api/{guest,account}/orders/payment` | Checkout opens the placed order using its authoritative 201 receipt. Payment reads the official amount and confirms the exact order, transaction, stage and amount through Gateway. Returning from PayOS can check the remembered attempt in the same tab, using the existing authorized BFF read. The browser marker supplies neither authentication nor payment evidence. |
| Receiving | Checkout address lookup and the existing guest/account delivery-appointment and store-pickup status flows | Checkout records collection or delivery and validates a delivery address. It has no authoritative ready-date or public pickup-address payload. Order Detail owns release, appointment dates and pickup instructions. Operations uses Ho Chi Minh City calendar days, the E+2 lower bound from the readiness notification, operating days, capacity and cutoff. Logistics assigns the delivery window. |

The backend and checked-in decisions support 30% P1 for all-NONE. Checkout presents this as an estimate and uses the official PayOS amount after placement. The current backend does not publish 50% payment terms or guest FP/SW placement. The separate Portal checkout was unavailable locally, so business verification used the checked-out Gateway, Commerce and Operations source and [project decisions](../DECISIONS.md).

## Previous baseline

Audited on `dev` at `7611093ee242de0c0b678b1e17eafedd147672c6` and compared with Commerce/Gateway at `c781bd87d51e702e1af482d6898b491a74f9bacb`.

| Stage | Current behavior |
| --- | --- |
| Session before Buy Now | `GET /api/account/session?verify=1` returns `200 signed-out` when the request has no MEMORA account cookies. A request carrying account cookies still needs the Account service. An expired or rejected session requires reauthentication. A service outage leaves the actor unresolved and prevents the cart write. |
| Save and review | Existing actor-scoped cart APIs save the exact draft. The PDP sends the selected variant, size, package, Memory flag, and each quoted gemstone option with its certificate and price version when applicable. Commerce validates the selected cart rows again. Checkout uses the shared configured thumbnail and an authoritative itemized quote when available. |
| `NONE` order | A signed guest checkout ticket binds the exact drafts, revisions and amount to the guest cart. Email verification must be bound to the same cart and recipient before order placement. Placement still uses the ticket's request ID for retries. Recover existing guest orders through verified guest email access. |
| FP/SW guest review | Guests can reach Checkout and review the saved configuration, including Digital Memory. The review response identifies `guest-personalization` and omits the order ticket. The UI shows the limitation and allows return to the configured product. Account checkout remains available. |
| FP/SW guest order | Commerce `POST /orders` rejects the verified guest actor with `403` in [`CreateOrderUseCase`](../../../memora-backend/apps/commerce-service/src/modules/ordering/ordering-core/application/create-order.use-case.ts#L158). Both web order creation gates remain in place. Guest order readback also rejects orders containing FP/SW in `lib/guest-orders.ts`. |
| Payment | The checkout quote does not contain a payable amount or remaining balance. Order Detail uses the official payable amount, stage and deadline. The inspected backend still calculates 30% P1 and resolves later stages under the current P1/P2/P3 rules. A confirmed PayOS response must match the current attempt, amount and stage. The first deposit animation runs once per verified attempt in the current browser tab. |
| Receiving | The public product data and checkout quote have no receiving estimate or pickup address. Checkout collects the mode and validates delivery addresses. Order Detail uses the existing booking and pickup status services after the server declares the order eligible. |

## Backend contract needed for the approved business rule

1. Accept a verified guest on `POST /orders` for eligible `NONE`, `FINGERPRINT` and `SOUNDWAVE` drafts, including mixed orders. Validate that the guest access scope, verified email, active cart, draft revisions, stock, exact certified stone and price version, and confirmed total match. Accept the current versioned pre-P1 notice and evidence and the valid shared/separate source choice where applicable. Persist the guest ownership and each ring's `memoryEnabled` entitlement. Return an idempotent receipt and a typed conflict when any reviewed input has changed.
2. Apply the same verified principal to guest order recovery, quote, payment, invoice and receipt endpoints. Return the authorized post-deposit capabilities per order and ring revision. Provide confirmed in-store Fingerprint instructions and booking eligibility, and allow short-lived SoundWave upload, confirmation and status operations bound to that exact paid ring and its consent record. Add scoped, revocable Memory workspace access for the entitled ring with read/edit rights enforced on the server. Existing web personalization and Memory workspace APIs require an account session.
3. Publish the 50% deposit and post-QC balance as authoritative payment terms in the checkout quote and order readback. Align PayOS creation, confirmation, invoices and receipts with the same schedule and define how existing orders retain their original terms.
4. Return available production and receiving windows for the selected fulfillment mode, including the confirmed pickup location where applicable. Include eligible booking status and backend-calculated operating dates and the E+2 delivery rule. For personalized rings, reflect the dependency on source collection and engraving approval in the estimate.

## Runtime and verification

`MEMORA_ACCOUNT_API_BASE_URL` and `MEMORA_ACCOUNT_SESSION_SECRET` are also required for secure guest commerce. Production deployments require `MEMORA_ACCOUNT_ORIGIN`. The origin must match the checkout site. The local server returned `200` for the no-cookie session check, `503` with an account cookie, and `404 disabled` for the guest cart. Live checkout requires those settings pointed to an authorized commerce environment. The local browser fixtures intercept purchases, email challenges and payment writes. No live order or bank transfer was created.

The Edge fixtures covered direct guest Buy Now, Add to bag then Buy Now with one saved draft, both personalized guest previews, signed-in cart ownership and an account outage with zero cart writes. The plain guest flow kept contact and fulfillment through an expired review and updated quote. It verified email before order placement and accepted payment confirmation only when the server fixture returned the matching transaction, amount and stage. The domain suite covers ticket binding, idempotent placement and verified order recovery.

[Redacted request and response evidence](../../coverage/guest-checkout/requests-redacted.json) · [Desktop checkout](../../coverage/guest-checkout/guest-desktop.png) · [Mobile checkout](../../coverage/guest-checkout/guest-mobile.png) · [Fingerprint review](../../coverage/guest-checkout/guest-fingerprint.png) · [SoundWave review](../../coverage/guest-checkout/guest-soundwave.png) · [Verified payment fixture](../../coverage/guest-checkout/guest-deposit-confirmed.png)
## Bright Porcelain checkout foundation

### Source mapping before implementation

Reviewed web `origin/dev` at `065de4a9` and the worktree containing the preceding Product Detail refinements. Reviewed Gateway and Commerce on backend `origin/dev` at `b0df136a`. The backend checkout Swagger and Commerce `create-order.use-case.ts` and `prisma-ordering-orders.delegate.ts` establish the 30% All-NONE first deposit. Server `nextPayment` supplies amount and deadline after placement. Operations owns release and appointment dates. The named HTML preview was unavailable in the workspace and attachments. The written brief supplies the visual specification.

| Feature | Classification | Current source |
| --- | --- | --- |
| Eligible purchase and guest/account separation | Already implemented correctly | `product-detail-page.tsx`, `studio-cart-add.ts`, `checkout-page.tsx`, `use-guest-cart.ts`, `use-account-cart.ts`, guest session and cart BFFs |
| Exact cart quote, price drift and order ownership | Already implemented correctly | `cart-order.ts`, `cart-checkout-quote.ts`, `cart-place-order.tsx`, account and guest checkout handlers, `server/cart/checkout-review.ts`, Gateway checkout DTOs |
| Contact, receiving and cart-scoped email verification | UI refinement | `cart-place-order.tsx`, guest verify BFF, existing delivery address review, `docs/DECISIONS.md` |
| Focused brand header, progress, price hierarchy and responsive summary | UI refinement | `checkout-frame.tsx`, `checkout-summary.tsx`, `use-checkout-motion.ts`, existing Order Detail and first-deposit receipt |
| Edit ring, resume contact/receiving and preserve the original draft | Functional correction | `preset-checkout-return.ts` restores configuration. Cart Design GET/PATCH provides revision checks and a confirmed update receipt. Checkout can request a fresh quote after the update. |
| Initial quote with zero delivery line | UI refinement | Checked-in checkout quote contract accepts zero on initial review. Display the quoted value with its scope. |
| Firm ready date and booking availability during checkout | Missing backend contract | Order Detail owns Operations eligibility, pickup instructions and appointments after readiness. |
| Booking redesign and new payment rules | Outside this phase | Existing receiving and PayOS handlers own these steps. |

### Implemented foundation

| Area | Changed files and behavior |
| --- | --- |
| Checkout shell, progress and summary | `app/(marketing)/checkout/page.tsx`, `components/cart/checkout-frame.tsx`, `checkout.module.css`, `checkout-progress.tsx`, `checkout-summary.tsx`, `cart-checkout-quote.tsx` and `use-checkout-motion.ts` provide the Luminous header, responsive summary, exact saved configuration, current quote lines, 30% estimate and remaining balance. A zero delivery line is labelled as part of the current quote. |
| Contact, receiving and repricing | `components/cart/cart-place-order.tsx`, `checkout-page.tsx`, `checkout-details-draft.ts` and `components/account/order-delivery-address.tsx` keep contact and receiving choices in page-navigation memory for the same cart and drafts. Address proof must still be within its validity window and pass the server check. An edit returns to a fresh quote and guest verification. |
| Edit ring | `lib/catalog/preset-checkout-return.ts`, `components/collection/product/product-detail-page.tsx` and `use-preset-checkout-edit.ts` open the owned draft in the preset configurator, load its current revision and check the update receipt. The cart editor uses the existing signed-in or guest scope and exact certified selection fields. Drafts with care plans can be edited in Studio. |
| First deposit and confirmation | `components/cart/checkout-deposit.tsx`, `components/account/order-pay-os-payment.tsx`, `server/account/order-payment.ts`, `lib/order-payment.ts` and `lib/pay-os-resume.ts` use the verified All-NONE guest order, official payable amount and deadline. The focused shell receives PayOS returns for new guest P1 attempts. Matching order, transaction, stage and amount gate Confirmation. `lib/order-payment.test.mjs` checks that account payments and guest P3 cannot request this return path. |

Verification and screenshots are in the [checkout milestone QA](QA_REPORT.md#bright-porcelain-guest-checkout--2026-12-17).
## Golden Thread checkout

Details validates contact, verified guest identity or the development phone challenge, receiving information, exact selection and required acknowledgements. Review & Pay keeps a validated draft open for focused edits and uses the existing checkout ticket for a single placement command. The server still revalidates prices and availability. A changed commercial price requires acceptance before retry; an uncertain placement keeps the same signed command and fails closed after a context change.

An authorized guest or account customer can continue an `AWAITING_P1` order in Review & Pay. The PayOS component obtains the order-specific amount, quote snapshot and deadline, and initializes or resumes that payment after the customer opens payment. Return links go through the same session-scoped order and payment APIs. Complete needs a confirmed first-deposit transaction that matches the recorded order, attempt, stage and amount. Once issued, the invoice supplies the balance. The demo does not create an order, transaction, receipt, notification or inventory change. Its reference is bound to a development checkout challenge, with repeat simulation returning the same reference. The in-memory demo result returns to Details on browser reload.

| Dependency | Existing contract | Remaining integration |
| --- | --- | --- |
| Optional email and guest identity | Deployed `CreateOrderBodyDto` requires `recipientEmail`. Commerce stores it in a nullable column. Guest checkout and recovery currently use verified email and cart-scoped guest ownership. | Production blocker for email-free ordering. Publish omission semantics, update notification destinations, and support recovery without an email or an artificial email identity. Development demonstrates the optional field. |
| SMS verification | Gateway exposes guest email challenge request and confirmation. No checkout SMS route is published. | Production blocker for SMS. Issue and verify an expiring, rate-limited challenge bound to actor, checkout, and phone. Order submission and guest recovery must independently enforce that binding. |
| Order and payment sequence | The signed checkout creates one order before initializing a PayOS first-deposit transaction. The returned stage, current quote, amount and matching charge authorize payment and completion. | The UI has a review before placement. The existing authorized payment screen opens the QR in a separate action within Review & Pay. A combined place-and-open API would need atomic idempotency and recovery across writes. |
| Promotion and deposit | The priced selection and checkout Gateway responses expose estimates and price components without applied promotion. PayOS supplies the actual payable stage and amount. | Publish campaign eligibility, revision, discount and authorized deposit data for payment and receipt surfaces. The Lunar 5% display is a labelled development preview. |
| Pickup contact | Operations can configure the store address and phone for delivery routing. No customer pickup-details read is published. | Configure the official contact fields in the web runtime or expose a customer-facing pickup location. Only configured data is displayed. |

Set `MEMORA_CHECKOUT_SMS_PREVIEW=0` in the local environment to disable the test OTP and payment simulation. The route is disabled under the production runtime. Live PayOS settlement and live SMS receipt require authorized providers and customer test data. [Gateway OpenAPI](https://api.memora.style/api/docs-json)

# Memora Customer Web

For current implementation, open [CURRENT_STATE](docs/CURRENT_STATE.md). The [Portal main flows](../bioring-web-portal/docs/new-flow/) define product rules. [DECISIONS](docs/DECISIONS.md) records customer-web implementation decisions.

This Next.js app provides the live Memora catalog and optional Account workflows. Local development also includes a browser-local preview of checkout and ordering.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:5175/demo](http://localhost:5175/demo) for the prototype
control room.

## Production deployment

For deployment, place the ignored `.env` beside `compose.yaml`, using [.env.example](.env.example) as its template. Set `IMAGE_TAG` to the reviewed image in your registry. For Account, set `MEMORA_ACCOUNT_ORIGIN` to the real browser-facing HTTPS origin. Use the target environment's private session key. For deployments without Compose, inject the same settings at runtime from the platform's secret store.

```bash
docker compose --env-file .env config --quiet
docker compose --env-file .env up -d
```

Use disposable test accounts on the loopback Next dev server. Copy `.env.example` to `.env` for local settings. Use deployment-specific values on the deployment host. Next.js gives host runtime variables priority over dotenv files. Compose uses its explicit environment list and the image excludes dotenv files. Use `npm run build` when packaging standalone output. Its post-build step removes dotenv copies that Next can otherwise include.

Set `MEMORA_PRODUCTION=true` on hosted production services. The Docker image and Compose already set it. Set `MEMORA_PUBLIC_API_BASE_URL` to the deployed HTTPS v1 base and `IMAGE_TAG` to the reviewed image tag when using Compose. The service defaults to a loopback listener on the host. Keep that default for a same-host HTTPS reverse proxy, or configure a dedicated ingress network or private bind address. `GET /api/health` reports process health without checking third-party services.

Production serves the live Ring Catalog. To enable Account, set the API base, canonical HTTPS web origin and a unique session secret for this deployment. Guest Cart and Consultation are independently enabled by their flags. Old Studio, checkout and browser-local order links lead to the live Catalog, Account Orders or Guest Cart when available. Account and Cart remain independently usable while order creation and payment are integrated.

Startup validation reports setting names. Session encryption secrets belong in server-only runtime variables that are shared by replicas of the same deployment. Generate different secrets for staging, production and Portal. A rotation invalidates existing sessions. Keep passwords, reset links, bearer tokens and presigned uploads out of deployment logs, URLs shared for support and client-visible `NEXT_PUBLIC_*` variables. Redact the password-reset query at the reverse proxy as well.

### Connect the standalone account on staging

The Account page uses the v1 Memora API for email registration, OTP verification, email/password sign-in, profile reads and edits, password changes and session revocation. To enable it, set these **server-only** variables in the web app environment.

| Variable | Value |
| --- | --- |
| `MEMORA_ACCOUNT_API_BASE_URL` | Staging Memora API base ending in `/api/v1`. Use HTTPS for remote APIs. |
| `MEMORA_ACCOUNT_SESSION_SECRET` | 32 random bytes encoded as 64 hexadecimal characters. Use the same value on every web instance in the environment. |
| `MEMORA_ACCOUNT_ORIGIN` | Canonical public web origin with scheme and port, without a path. Required in production mode when Account is configured. Set it on staging when a proxy terminates HTTPS or changes the internal host. |
| `MEMORA_ACCOUNT_FINAL_QUOTE_CONFIRMATION` | Enables confirmation of an eligible current Final Quote from Account Orders. Defaults to `false`. |
| `MEMORA_ACCOUNT_PAYMENT_STATUS_STREAM` | Enables a bounded payment status update while an eligible pending PayOS payment is open in Account Orders. Defaults to `false`. |
| `MEMORA_ACCOUNT_FP_PLACEMENT_CHECK` | Enables a Fingerprint placement check for an eligible current ring version in the signed-in Studio. Defaults to `false`. |

Generate a secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Store it in the environment's secret configuration. Do not commit it.

Open `/profile` to sign in and view Account. The session is held in an encrypted HttpOnly cookie scoped to `/api/account`. `/order-status` opens the configured Orders view. `/cart` uses the guest Cart API when enabled and checkout creation is still a local development flow. Verify OTP delivery, sign-in, refresh and logout with staging accounts. [BE review guide](../bioring-web-portal/docs/implementation/WEB_REVIEW.md)

Use a staging account with both a local password and Google sign-in to test **Disconnect Google sign-in**. Confirm with its current password, verify the account now reports password sign-in, and check that the active session and the password still work.

In **Account → Orders**, a ready invoice or receipt has a PDF download action. Use a staging order with issued documents and verify both downloads, a document still being generated, and an access attempt using a different account.

Use an owned order with version history on two rings to test **View version history** and an All-NONE pickup order to test **View store handover status**. Account Orders uses the server's customer authorization. Check with a second account and compare the **Next payment** panel against `nextPayment` for a seeded order.

In Account Orders, test **View order activity** with recorded timestamps and **View quote details** with published prices for two rings. Test **View engraving limits** on the current Fingerprint version with an accepted consent and a ready source. Also verify a replaced source, stale quote and denied account on staging.

Set `MEMORA_ACCOUNT_FINAL_QUOTE_CONFIRMATION=true` on staging. Open **View quote details** for a signed-in test account with an All-NONE order and a current issued Final Quote without an explicit expiry. Verify the price lines, current ring versions and fulfillment details, then confirm. Exercise a superseded quote, another account, and an interrupted response after BE records the confirmation. Read the stored confirmation and the Order status after interruption. The UI displays pending Production Authorization until BE reports the next state.

Set `MEMORA_ACCOUNT_PAYMENT_STATUS_STREAM=true` on staging and open an existing pending PayOS payment in **Account → Orders**. Verify that its matching provider notification triggers a fresh payment read, a second account lacks access, and **Refresh payment status** still works when the stream ends or misses a notification. The read supplies the displayed payment state.

Set `MEMORA_ACCOUNT_FP_PLACEMENT_CHECK=true` on staging to open **Check Fingerprint placement** from the current ring version in **Account → Orders**. Use a synthetic ready Fingerprint with active consent, an editable version and a supported template. Verify a valid check, an out-of-bounds check, a consent change and an artwork change within the same source. The check evaluates physical placement values in mm and degrees.

The sign-in screen also links to **Forgot password**. Set the BE email action base to the staging customer web origin. The email link lands on `/reset-password`, then opens the form at `/account/reset-password`. Configure ingress log redaction for the arrival token. In Account, verify phone set and clear separately from guest checkout contact. Use a seeded sale-pickup claim and test account to verify **Claims**, including a published service quote and another account's denied access.

From a signed-in account, **My Memories** shows owned cards, active text notes, PIN controls and access grants. The owner can send a seven-day invitation from an active card or revoke an existing grant. This uses the standard Account configuration. The recipient follows `/memory/redeem`, enters an OTP sent to the invited address, then opens text notes using the Memory PIN when required.

For staging, point the BE notification web base at this Customer Web origin and redact query strings on the `/memory/redeem` ingress route. Verify delivery to a test mailbox, repeat access in the same browser, and blocked access after revocation. This browser keeps the last verified grant for up to 30 days from acceptance. Each note view lasts at most 15 minutes. For a lost redemption receipt or a cleared browser, the owner can revoke the prior grant and send a new invitation.

**My Memories** supports PIN setup and change for the owner's active, unlocked card. An owner who forgot the PIN can request a code on their verified email and reset the PIN, including for a locked card. Use a provisioned test card and inbox to verify both the reset and lock state.

**My Memories → Saved notes** reads active text for the owner of an active card. A PIN-protected card requires the current PIN. An empty, active PIN-free card can save its first note and edit it during the same view. Test an empty card, a card with existing media, a PIN-protected card and a second account without access.

Set `MEMORA_ACCOUNT_AI_CONSULTATION=true` alongside the Account settings to enable **Account → Consultation** on staging. With `MEMORA_GUEST_CONSULTATION=true` as well, a signed-in customer can review and move this browser’s guest conversations to the account. Test with a signed-in user, a second account and a staging API with LightRAG enabled. The move preserves the guest session used by Cart.

With the same Account API base, session secret and origin settings, enable `MEMORA_GUEST_CART=true` to use the BE guest cart in the original `/cart` screen. The former `/collection/guest-cart` entry redirects to `/cart`. On the live Ring Catalog use the BAR ring with No personalization and no stones. Test resizing, removing, copying, and checking current prices for one or two designs. Local checkout and QR sync remain on `/cart` in development with the API cart flag off. Guest checkout and Cart Migration are tracked in the BE handoff.

`MEMORA_GUEST_CONSULTATION=true` enables Guest Consultation in the Catalog. It shares the encrypted HttpOnly guest session used by the API cart. Use a separate browser profile to check isolation. A fresh guest session starts with an empty cart and conversation history.

`MEMORA_GUEST_ORDERS=true` enables **View guest orders** on `/order-status`. Use the email from a seeded guest All-NONE order to request an OTP, verify it and open the order and a published quote. The guest-order session is scoped to `/api/guest/orders`. Test a different guest identity, an expired or rejected code, an order without a quote and **End guest access** in two tabs. The switch defaults to `false`.

`MEMORA_GUEST_ORDER_INVOICE=true` adds **View invoice summary** and downloads of issued invoice PDFs to an eligible All-NONE guest order. Use an issued invoice and an unissued test order to verify ownership, the document contents and the absence state. The switch defaults to `false`.

`MEMORA_GUEST_ORDER_PAYMENTS=true` adds **View payment activity**, receipt summaries and downloads of issued receipt PDFs for guest All-NONE orders. Test a pending full payment, refresh the same attempt after settlement and verify that the guest who owns the order can download its receipt. The switch defaults to `false`.

Set `MEMORA_GUEST_FINAL_QUOTE_CONFIRMATION=true` alongside guest orders on staging. Verify email in a fresh guest session, then open a current issued All-NONE Final Quote without an explicit expiry. Review the terms and confirm. Include a changed quote, an interrupted response and a confirmed order that is still waiting for Production Authorization. Use isolated staging orders because confirmation can authorize production. The switch defaults to `false`.

Set `MEMORA_ACCOUNT_CLAIM_QUOTE_ACCEPTANCE=true` alongside the Account settings to enable service quote acceptance in **Account → Claims** on staging. Use an owned sale-pickup maintenance claim in `DECISION_PENDING` with a current `ISSUED` VND quote, complete line items and a consistent total. Verify its expiry, replacement by a new version, and the state after reload if the response is lost. The submitted action confirms the quote and leaves payment as a separate step.

To verify the single-ring SoundWave upload in **Account → Orders**, set `MEMORA_ACCOUNT_SOUNDWAVE_UPLOAD=true` and `MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN` to the exact presigned storage origin. Use a staging SoundWave order with one ring, a successful P1 payment and an accepted consent for that ring. Verify with synthetic audio and a storage origin that allows browser PUT requests from staging. The upload is a file of 3 to 30 seconds and at most 10 MiB. The customer selects a 3-second segment.

The staging test must also cover retry in the same tab, URL expiration, and a second device trying to start an upload. The BE contract can replace a PENDING upload for the same consent. Leave the flag off until BE confirms cross-device behavior.

### Enable catalog price estimates on staging

Set `MEMORA_PUBLIC_PRICE_ESTIMATES=true` in the web server environment and set `MEMORA_PUBLIC_API_BASE_URL` to the v1 API for the price dataset you want to verify. Open **Collection → Ring catalog → View specifications** and estimate a ring with no stones. The server validates the selected template, variant, target size and package, then asks pricing for the VND breakdown. This estimate covers the ring blank, personalization and resizing. It does not add a ring to the cart or hold stock.

Leave `MEMORA_PUBLIC_PRICE_ESTIMATES` unset until the pricing dataset is approved for the target environment.

On staging, also set `MEMORA_PUBLIC_STANDARD_STONE_ESTIMATES=true` to try the verified lab-grown diamond option on **Bar Ring**, White Gold 18K, size 12, No personalization. The estimate includes the stone's own price line. The supported option appears only when the catalog and exact configuration still match.

## Implemented prototype boundary

- Local deterministic catalog and product detail pages.
- Studio selection with one or two Ring Items, including different collections.
- No personalization, Fingerprint or SoundWave per Ring Item.
- Independent cookie cart items, multi-select QR export/import, and browser-local Studio resume.
- Browser-local checkout with name, phone, and email. Shared/separate Source Plan is chosen at checkout for two rings with the same package. The live MF01 identity gate will be added when checkout is integrated.
- Provisional quote, simulated 30% deposit, and package-aware collection for personalized rings.
- All-NONE guest checkout without a deposit, final quote confirmation, Final QC, full settlement, date booking and QR handover.
- Deterministic guided-selling chat with no network request.
- Mock lifecycle orders: `MEMORA-DEMO`, `MEMORA-LOCKED`, and `MEMORA-HANDOVER`.

### Try an All-NONE order

Choose **No personalization** on every ring in the Studio. Continue to checkout from the Studio or cart, enter guest contact details, and choose Store pickup or Home delivery. Use **Local workflow preview** on the placed order to issue a sample quote, then confirm it as the customer. Use the preview again to start sample production and record Final QC.

- For pickup, choose today in the Ho Chi Minh City calendar, then simulate online payment or use the local preview to record Store cash. The same preview can record handover on the booked day after the QR is available.
- For home delivery, simulate the full online payment, then book a date and optionally choose another date. The earliest date is two calendar days after the sample Final QC notice.

Atelier, cash and handover preview controls are available in development. This journey uses browser-local records. Sharing the order with Portal requires the shared service for identity, order and quote versions, production and QC events, payments, capacity and recipient proof.

## Data boundaries

- Catalog fixtures: `lib/prototype/catalog.ts`
- Design Draft domain and persistence: `lib/prototype/design-draft.ts`
- Mock order lookup: `lib/orders/lookup.ts`
- Guest contact validation/prefill: `lib/prototype/guest-contact.ts`
- Cart and QR handoff: `lib/prototype/cart.ts`, `lib/prototype/cart-sync.ts`
- Mock guided-selling responses: `lib/ai/chat-api.ts`

The async catalog and Draft functions are retained as repository-like
boundaries so real API adapters can replace the mock implementations later.

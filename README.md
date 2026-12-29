# Memora Customer Web

**Engraving requirements · 30 December 2026.** See [MF01 and MF02](../mainflows/LATEST/README.md) for the first-release policy. For Preset and Custom, Studio warns before adding SoundWave and locks the first successful attachment, including on draft resume. Verify Text and lock its content, font and placement when the Catalog price is confirmed or the Custom request is sent. Only Custom needs Jeweler feasibility review, a Manager quote and customer acceptance before checkout. Every order requires a verified deposit of 50% of the net product total, rounded up once per order to whole đồng and excluding delivery. No second quote, intermediate payment or Manager engraving approval follows it. Only rings with Fingerprint require customer action after deposit. Staff and the customer select the final sample in store with consent. The customer can keep or adjust only scale and rotation at the locked anchor, then submit the real derivative once per ring. Other eligible rings can proceed independently. Manager assigns work and performs Final QC. Earlier integration instructions below describe the legacy runtime.

For current implementation, open [CURRENT_STATE](docs/CURRENT_STATE.md). The [Portal main flows](../memora-portal/docs/new-flow/) define product rules. [DECISIONS](docs/DECISIONS.md) records customer-web implementation decisions.

Customer Web uses the Memora API through the Collection, Studio, Cart, Account and Orders pages in every environment.

## Run locally

```bash
npm install
npm run dev
```

Configure the Gateway and web origin in .env using [.env.example](.env.example). Open [Collection](http://localhost:5176/collection), [Cart](http://localhost:5176/cart) or [My Memora](http://localhost:5176/profile).

For internal FE testing, see [Customer Web test setup](docs/FE_TEST_SETUP.md) to generate a local environment and choose a Gateway for each flow.

### Google sign-in

Open **My Memora** at the address in `MEMORA_ACCOUNT_ORIGIN`. Point `MEMORA_ACCOUNT_API_BASE_URL` at the Gateway for that environment. Sign-in returns to the original supported page, including checkout with the selected draft IDs, when the flow began from a sign-in requirement.

Guest checkout uses the same server-side Gateway, origin and cookie key settings. A public catalog can load before these settings are present, but the guest session and cart routes stay disabled. Use the [local checkout setup](docs/FE_TEST_SETUP.md) to configure them without changing source or committing secrets.

The Google callback stays at `https://api.memora.style/api/v1/auth/google/callback`. Next starts and exchanges the attempt using the Gateway's shared PKCE endpoints `/auth/google/mobile/start` and `/auth/google/mobile/exchange`. The browser opens the returned Gateway authorization URL. The Gateway sends the one-time code to `/api/account/google/callback/{attemptId}` on the web origin. Next exchanges it, establishes the HttpOnly session and restores the intended page. Live acceptance requires the exact web callback base in the running Gateway allowlist. [Google sign-in handoff](docs/BE_GOOGLE_SIGN_IN_HANDOFF.md)

For local Google testing, run `npm run dev`, keep `MEMORA_ACCOUNT_ORIGIN=http://localhost:5176` and open that exact address. The Gateway temporarily allows `http://localhost:5176/api/account/google/callback`. When BE removes the test allowance, Google sign-in must use a deployed HTTPS origin with an approved callback. The production build serves both the start and callback routes.

## Production deployment

For deployment, place the ignored `.env` beside `compose.yaml`, using [.env.example](.env.example) as its template. Set `IMAGE_TAG` to the reviewed image in your registry. For Account, set `MEMORA_ACCOUNT_ORIGIN` to the real browser-facing HTTPS origin. Use the target environment's private session key. For deployments without Compose, inject the same settings at runtime from the platform's secret store.

```bash
docker compose --env-file .env config --quiet
docker compose --env-file .env up -d
```

Use disposable test accounts on the loopback Next dev server. Copy `.env.example` to `.env` for local settings. Use deployment-specific values on the deployment host. Next.js gives host runtime variables priority over dotenv files. Compose uses its explicit environment list and the image excludes dotenv files. Use `npm run build` when packaging standalone output. Its post-build step removes dotenv copies that Next can otherwise include.

The hosted Node.js runtime enforces HTTPS settings when it starts. Next.js and the container use the standard production runtime. Set `MEMORA_PUBLIC_API_BASE_URL` to the deployed HTTPS v1 base and `IMAGE_TAG` to the reviewed image tag when using Compose. The service defaults to a loopback listener on the host. Keep that default for a same-host HTTPS reverse proxy, or configure a dedicated ingress network or private bind address. `GET /api/health` reports process health without checking third-party services.

Configure the Account API base, canonical HTTPS web origin and a unique session secret for Account and Guest services. Catalog, Studio, Cart, order placement, and Orders use their main storefront URLs. Previously shared catalog and order links redirect to those pages.

Startup validation reports setting names. Session encryption secrets belong in server-only runtime variables that are shared by replicas of the same deployment. Generate different secrets for staging, production and Portal. A rotation invalidates existing sessions. Keep passwords, reset links, bearer tokens and presigned uploads out of deployment logs, URLs shared for support and client-visible `NEXT_PUBLIC_*` variables. Redact the password-reset query at the reverse proxy as well.

### Connect Account and Guest services

The Account page uses the v1 Memora API for email registration, OTP verification, email/password and Google sign-in, profile reads and edits, password changes and session revocation. To enable it, set these **server-only** variables in the web app environment.

| Variable | Value |
| --- | --- |
| `MEMORA_ACCOUNT_API_BASE_URL` | Gateway base ending in `/api/v1` for Account, Cart and Orders. Use the same value as `MEMORA_PUBLIC_API_BASE_URL` when one Gateway serves both protected and public routes. |
| `MEMORA_ACCOUNT_SESSION_SECRET` | Customer Web's own key for sealing Account and guest cookies and signing short-lived checkout proofs. Generate 32 random bytes encoded as 64 hex characters. Share the key across replicas of the same web deployment. |
| `MEMORA_ACCOUNT_ORIGIN` | Public Customer Web address, including scheme and port when applicable, without a path. The web compares browser Origin headers with this setting and builds the Google callback from it. Use the browser-facing HTTPS origin when deploying behind a reverse proxy. |
| `MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN` | HTTPS origin from the signed `uploadUrl` returned by BE when a SoundWave upload starts. The web verifies that origin before forwarding the URL. Storage must allow browser PUT requests from the Customer Web origin. |

Generate a secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Store it in the environment's secret configuration. Do not commit it.

Open `/profile` to sign in and view Account. The session is held in an encrypted HttpOnly cookie scoped to `/api/account`. `/order-status` opens the configured Orders view. `/cart` uses the Guest or signed-in Account Cart and Orders APIs. Verify OTP delivery, sign-in, refresh and logout with staging accounts. [BE review guide](../memora-portal/docs/implementation/WEB_REVIEW.md)

Use a staging account with both a local password and Google sign-in to test **Disconnect Google sign-in**. Confirm with its current password, verify the account now reports password sign-in, and check that the active session and the password still work.

In **Account → Orders**, a ready invoice or receipt has a PDF download action. Use a staging order with issued documents and verify both downloads, a document still being generated, and an access attempt using a different account.

Use an owned order with version history on two rings to test **View version history** and an All-NONE pickup order to test **View store handover status**. Account Orders uses the server's customer authorization. Check with a second account and compare the **Next payment** panel against `nextPayment` for a seeded order.

In Account Orders, test **View order activity** with recorded timestamps and **View quote details** with published prices for two rings. Test **View engraving limits** on the current Fingerprint version with an accepted consent and a ready source. Also verify a replaced source, stale quote and denied account on staging.

On staging, open **View quote details** for a signed-in test account with an All-NONE order and a current issued Final Quote without an explicit expiry. Verify the price lines, current ring versions and fulfillment details, then confirm. Exercise a superseded quote, another account, and an interrupted response after BE records the confirmation. Read the stored confirmation and the Order status after interruption. The UI displays pending Production Authorization until BE reports the next state.

On staging, open an existing pending PayOS payment in **Account → Orders**. Verify that its matching provider notification triggers a fresh payment read, a second account lacks access, and **Refresh payment status** still works when the stream ends or misses a notification. The read supplies the displayed payment state.

On staging, open **Check Fingerprint placement** from the current ring version in **Account → Orders**. Use a synthetic ready Fingerprint with active consent, an editable version and a supported template. Verify a valid check, an out-of-bounds check, a consent change and an artwork change within the same source. The check evaluates physical placement values in mm and degrees.

The sign-in screen also links to **Forgot password**. Set the BE email action base to the staging customer web origin. The email link lands on `/reset-password`, then opens the form at `/account/reset-password`. Configure ingress log redaction for the arrival token. In Account, verify phone set and clear separately from guest checkout contact. Use a seeded sale-pickup claim and test account to verify **Claims**, including a published service quote and another account's denied access.

From a signed-in account, **My Memories** shows owned cards, active text notes, PIN controls and access grants. The owner can send a seven-day invitation from an active card or revoke an existing grant. This uses the standard Account configuration. The recipient follows `/memory/redeem`, enters an OTP sent to the invited address, then opens text notes using the Memory PIN when required.

For staging, point the BE notification web base at this Customer Web origin and redact query strings on the `/memory/redeem` ingress route. Verify delivery to a test mailbox, repeat access in the same browser, and blocked access after revocation. This browser keeps the last verified grant for up to 30 days from acceptance. Each note view lasts at most 15 minutes. For a lost redemption receipt or a cleared browser, the owner can revoke the prior grant and send a new invitation.

**My Memories** supports PIN setup and change for the owner's active, unlocked card. An owner who forgot the PIN can request a code on their verified email and reset the PIN, including for a locked card. Use a provisioned test card and inbox to verify both the reset and lock state.

**My Memories → Saved notes** reads active text for the owner of an active card. A PIN-protected card requires the current PIN. An empty, active PIN-free card can save its first note and edit it during the same view. Test an empty card, a card with existing media, a PIN-protected card and a second account without access.

In **Account → Consultation**, a signed-in customer can review and move this browser’s guest conversations to the account. Test with a signed-in user, a second account and a staging API with LightRAG enabled. The move preserves the guest session used by Cart.

With the Account API base, session secret and origin configured, guests use the API cart at `/cart`. The former `/collection/guest-cart` entry redirects there. In Ring Studio, estimate one or two rings and save each as a separate item. For size editing and copying, use the supported BAR selection with No personalization and no stones. Verify guest email before placing an All-NONE order.

For FP/SW checkout, sign in, review the selected rings in Cart and acknowledge the notice and first-deposit terms. For two rings with the same package, choose whether they share one fingerprint or recording. Orders uses the Provisional Quote to start P1. The web resolves the Gateway's current policy identifiers against the approved text in `lib/personalization-policy-content.ts`.

Guest Consultation opens from the storefront's consultation button. It shares the encrypted HttpOnly guest session used by the API cart. Use a separate browser profile to check isolation. A fresh guest session starts with an empty cart and conversation history.

Use **View guest orders** on `/order-status` with the email from a seeded All-NONE order. Request and verify an OTP, then open the order. The guest-order session is scoped to `/api/guest/orders`. Test a different guest identity, an expired or rejected code, an order without a quote and **End guest access** in two tabs.

Eligible All-NONE guest orders show **View invoice summary** and downloads of issued invoice PDFs. Use an issued invoice and an unissued test order to verify ownership, document contents and the absence state.

Guest All-NONE orders show PayOS for eligible stages, payment activity and issued receipts. Test a pending payment, refresh the same attempt after settlement and verify that the guest who owns the order can download its receipt.

On staging, verify email in a fresh guest session, then open a current issued All-NONE Final Quote without an explicit expiry. Review the terms and confirm. Include a changed quote, an interrupted response and a confirmed order that is still waiting for Production Authorization. Use isolated staging orders because confirmation can authorize production.

In **Claims**, signed-in customers and verified guests can accept or decline the first issued quote for an eligible paid-maintenance claim. Check the exact quote, line items and terms before responding. The server verifies the recorded disposition. Payment is a separate step.

To verify the single-ring SoundWave upload in **Account → Orders**, set `MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN` to the exact presigned storage origin. Use a staging SoundWave order with one ring, a successful P1 payment and an accepted consent for that ring. Verify with synthetic audio and a storage origin that allows browser PUT requests from staging. The upload is a file of 3 to 30 seconds and at most 10 MiB. The customer selects a 3-second segment.

The staging test must also cover retry in the same tab, URL expiration, and a second device trying to start an upload. The BE contract can replace a PENDING upload for the same consent.

### Verify catalog price estimates

Set `MEMORA_PUBLIC_API_BASE_URL` to the v1 API for the price dataset you want to verify. Open **Collection → View pieces → Design this piece → All Set** and check the price. The server validates the selected template, variant, size and package against the configured Gateway and returns the current VND breakdown. Add to Cart rechecks the selected configuration and price. Inventory holds belong to order creation.

On staging, try the verified lab-grown diamond option on **Bar Ring**, White Gold 18K, size 12, No personalization. The estimate includes the stone's own price line. The supported option appears only when the catalog and exact configuration still match.

### Policy content required for Fingerprint and SoundWave

The Gateway policy endpoint publishes the active notice and consent version identifiers.
The [policy content registry](lib/personalization-policy-content.ts) contains the approved `v1` notice and separate Fingerprint and SoundWave consent text.
The web requires the current privacy and deposit terms before creating a personalized order.
A separate consent is required after verified P1 and before collecting or uploading a source.

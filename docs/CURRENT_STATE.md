# Memora web handoff

- Verified local QA screenshots in `coverage/`, including Cart, Orders Gallery, Studio, Profile and Personalization Atelier. Git ignores `coverage/`. The check is complete and has no blockers.
- Report 6 P01 ran on `HungND` at `aa83dfa`. The separate Playwright harness captured and verified five PNGs from the running website, completing three figures. Six figures require an approved QA Gateway, authorized owner records or a separate recipient verification session. The external ZIP includes a 15-row manifest and targeted rerun instructions. The capture's Yellow Gold 18K Bar, size 12, NONE estimate was 7,200 VND on both the BFF and Gateway, compared with 7,200,000 VND in the 09/12 audit below.

Updated 2026-12-10. Scope `bioring-web`. Use [Portal main flows](../../bioring-web-portal/docs/new-flow/) for the product baseline and `DECISIONS.md` for customer web context. The [BE review guide](../../bioring-web-portal/docs/implementation/WEB_REVIEW.md) lists route coverage and environment settings.

- Phase 03.3B applies PBR relief on the authored engraving surface. Strict audit and WebGL exercised five GLBs and 18 official samples. All 527 tests and the production build passed. Chromium verified retained Sapphire, delayed style changes and two-ring isolation. Physical GPU and manufacturing checks remain open. [A/B report](STUDIO_ENGRAVING_REALISM_REPORT.md)

## Personalization Atelier · Phase 07A

- Audio Studio handles file upload, microphone recording, three-second preview and processing. SoundWave and Fingerprint have ring/version-specific editors, validated saves and a return to Ring Folio review. Fingerprint capture remains store-only.
- The Atelier uses signed saved artwork verified against the current placement. Try on ring needs the BE candidate endpoint. Production 3D needs an immutable ring model and surface mapping. Live protected mutations and physical capture need acceptance. [Phase 07A report](PHASE_07A_PERSONALIZATION_ATELIER_REPORT.md) · [BE handoff](BE_PERSONALIZATION_ATELIER_HANDOFF.md)

## Studio save and recovery · Phase 03.3

- Phase 03.4 manual Save stays in Studio and advances the baseline and revision from Cart read-back. Cart, Checkout and eligible design previews use verified variants and gemstone options. Scoped lint, TypeScript, 533 tests, Webpack, strict asset audit and controlled Chromium QA passed. BE atomic revisions and persistent thumbnails remain open. [Phase 03.4 report](STUDIO_SAVE_THUMBNAIL_AND_UX_REPORT.md) · [BE handoff](BE_DESIGN_THUMBNAIL_HANDOFF.md)
- Studio saves device drafts and confirmed Cart designs through separate actions. The owner-scoped workspace preserves partial configuration, ring order, style, and progress. The leave dialog protects edits and replays the intended destination.
- Exact Cart receipts clear the corresponding unsaved ring. Partial or uncertain writes keep the outstanding workspace. Draft updates still depend on the BFF revision checks. BE atomic revision comparison and authenticated production acceptance remain open. [Studio save report](STUDIO_SAVE_AND_RECOVERY_REPORT.md)
- Phase 03.3A keeps ring management visible in New Design and scopes Edit to its Cart draft. Snapshot-based dirty state enables local recovery while gemstone or quote verification blocks the Cart write. SoundWave style and sample retries are separate. Scoped lint, TypeScript, 530 tests, Webpack build and desktop/mobile Chromium checks passed. [Regression report and screenshots](STUDIO_SAVE_REGRESSION_REPORT.md)
- The Phase 05A.1 follow-up refines recovery actions and keeps Memory detail mutations disabled during authorization revalidation while preserving editable inputs.

## Customer collections · Phase 05A.1

- Orders and My Memories distinguish confirmed empty, filtered, identity, guest sync, access and transient failure states. Orders, My Memories and Claims share a list shell, route skeletons and the account utility footer.
- Scoped lint, TypeScript, all 519 tests and the production Webpack build passed. Chromium covered 320–1920 px, delayed retry, guest-sync return and Profile regression. [Phase report and screenshots](CUSTOMER_EMPTY_STATES_REPORT.md)
- Live Gateway returned `401 UNAUTHORIZED` on the three unauthenticated probes. The affected account and IAM deployment require authenticated BE verification. [BE handoff](BE_CUSTOMER_IDENTITY_HANDOFF.md)

## Atelier Account Workspace · Phase 05A

- Signed-in `/profile` uses the approved desktop sidebar and mobile account overview. Personal details default to read-only. One save updates changed name and phone fields and publishes the existing session event for Navbar.
- Same-account refresh preserves the draft and detects overlapping changes. Account identity changes reset protected data. Security uses existing operations and confirmations. A pending guest sync notice opens the existing review.
- The shared workspace skeleton covers route and session loading. See the Phase 05A report for screenshots, verification and live acceptance. [Profile handoff](PROFILE_ATELIER_REFINEMENT_REPORT.md)
- Scoped ESLint, TypeScript, all 512 tests and the production Webpack build passed. Chromium covered ten viewport widths and controlled session, profile, security and navigation scenarios. Live protected account writes still require an issued test account.

## Editorial integration · `99d8e71`

- Integrated KhanhnhuPham's CTA, Studio Review, gemstone and engraving previews, remove-ring dialog and WebAR demo. A saved ring kept in Studio resolves Same collection through published template membership. [Studio QA](RING_STUDIO_REFINEMENT_REPORT.md) · [Gemstone QA](GEMSTONE_3D_REFINEMENT_REPORT.md) · [CTA QA](CONTEXTUAL_ACTION_SYSTEM_REPORT.md)
- Combined the Orders refresh and quote safeguards with D-1 delivery notices, guest-order sync and storefront navigation. Guest Claims returns after an authorized read. Fingerprint returns to the correct Ring Folio after any required discard confirmation. [Orders QA](ORDER_STABILITY_REPORT.md)
- The integrated tree passed 508 tests, TypeScript, affected-file ESLint and a production Webpack build. Edge verified the new Product Details CTA and navbar overlay at 1440 and 390 px, and confirmed that a saved ring retains its Same collection option after removing the original ring at 390 px using controlled Cart and Catalog responses.
- Local Next on `http://localhost:5176` returned `303` with its PKCE cookie against the live Gateway. The Gateway reached Google and kept its own HTTPS OAuth callback. The local exchange and exact Checkout return passed with a controlled response. Completing the Google consent screen with a real customer account remains open.

## Customer session and navigation

- Profile, Cart and the storefront navigation can show the current account from an encrypted HttpOnly cookie scoped to `/api/account`. The profile is bound to the same Gateway and access token. Sign-in, email confirmation, Google sign-in, token renewal and verified profile changes update it. Existing sessions populate the cookie when a page first needs the profile.
- Customer resource calls still go to Gateway with the current bearer. A rejected read can renew the session in the background and retry once. Concurrent requests share recovery, and a permission denial stays on the affected view. Account settings and Studio actions that depend on a current account still verify it before changing data.
- Guest sessions, guest checkout and personalized checkout keep their existing entry points and authorization rules.
- Registration shares the same validation between the form and the Next route. Field errors focus the input before submission, and the form displays the Gateway password rules. Edge at 390 px verified invalid email, mismatched passwords and valid submission to OTP with a controlled response. TypeScript, affected-file ESLint and all 508 tests passed.
- Production Webpack build, affected-file lint and all 493 tests passed. Edge with an isolated HTTPS Gateway observed zero `GET /me` calls while opening Profile, Cart and Orders after sign-in. The browser run also checked an existing session without a profile cookie, Orders recovery after a rejected bearer, Cart denial without renewal, logout and the guest session state. Google sign-in is covered by the Gateway PKCE contract tests.

## Shared Memory WebAR

- `/memory/invitation` can open a SoundWave camera scanner from an authorized Memory view. The same-origin route verifies the live Access Grant and PIN, checks the signed target PNG against its worker manifest, and sends a private raster. Camera frames are matched in a local Web Worker with OpenCV and are never uploaded.
- WebAR starts on demand. Missing targets, denied camera access and recognition failures let recipients return to the shared content and any audio the Memory owner made available. Production acceptance needs a card with a published worker 1.1.0 target and a physical SoundWave ring on mobile.
- Production Webpack build, affected-file lint, and 11 focused tests passed. Edge exercised delayed setup, denied permission, successful matching with a simulated camera, camera shutdown, and the Fingerprint variant. OpenCV loads in the worker when the scanner starts.

## Gateway follow-up 10/12/2026 · main bc72cb4c

- Signed-in and verified-guest order details explain a recorded switch from delivery to Store pickup. The account order activity uses the recorded timestamp from `GET /orders/{orderId}/timeline`.
- Signed-in and verified-guest order details handle the holiday rejection on `PUT /orders/{orderId}/pickup-appointment` and let customers refresh the available dates.
- TypeScript, affected-file ESLint and all 490 Customer Web tests passed.

## Gateway release 10/12/2026 · main fcaeb2c

- Customer Checkout sends the reviewed `expectedTotal` for All-NONE, FP/SW and mixed orders. On price drift the web checks the exact drafts again and requires a new confirmation. A stale saved estimate is updated through Edit Design. Guest cart writes and transfers handle the new conflicts and coordinate the transfer across tabs. For pre-Lock cancellation, the selected eligible refund account is sent to Gateway.
- My Memora previews pending guest orders by page and syncs only after explicit confirmation. Checkout and cart conflicts link back to this flow, which uses `GET /identities/me` and `GET/POST` on the BE guest orders and sync routes. Existing guest OTP access remains available.
- Orders opens the current D-1 delivery window through the notification link. It sends the reviewed appointment and notice IDs, rereads on conflict and covers the first free rebooking and second-decline switch to Store pickup.
- The signed-in navbar connects the notification inbox and SSE, including unread count, cursor pagination and read/unread/remove actions. The Memory recipient view uses the saved template colors and reports AR readiness independently of the content.
- Both Next servers sign IP for request-bound Gateway calls when `TRUSTED_CLIENT_IP_SECRET` and the verified Cloudflare ingress header are present. Keep the key server-side and prevent direct public ingress. Shared public catalog cache fills have no per-customer IP context.
- Verification for this release covers all 489 unit and contract tests, TypeScript, affected-file ESLint and a production Webpack build. Edge against an isolated Gateway covered the notification badge while the inbox was closed, the D-1 link, mark read and the empty Unread filter. Live protected orders and PayOS acceptance remain open.
## Studio and shared actions

- Studio Review uses matched Commerce estimates for current rings and authoritative receipts for saved rings. Single-ring price appears in the footer. Two rings show individual estimates and the combined total. [Studio handoff](RING_STUDIO_REFINEMENT_REPORT.md)
- Studio uses the official SoundWave and Fingerprint CDN examples and the exact authored GLB placement. Preview style stays on its configured ring outside estimates, Cart and Design Code. Chromium checked all seven styles on Bar and Signet Classic, Sapphire retention and NONE cleanup. [SoundWave](../coverage/phase03/official-oscilloscope-1440.png) · [Fingerprint](../coverage/phase03/official-heart-1440.png)
- Storefront gemstone positions use the published GLB metadata and Catalog diameter constraints. Standard and Certified previews and draft restoration were checked across five published GLBs. [Gemstone handoff](GEMSTONE_3D_REFINEMENT_REPORT.md)
- Shared customer actions use the 6px radius token, scoped pending feedback and the customer hierarchy. [Button handoff](BUTTON_SYSTEM_REFINEMENT_REPORT.md)

## Storefront navigation

StorefrontLink starts Next navigation and shows the destination skeleton during the request. Home retains its current page with a progress line. The two Browse Rings buttons open Collection once their 1.15-second cover fills the screen. Reduced motion makes them navigate immediately. Shared skeletons use the silver palette. Edge checked delayed Cart and Collection routes, keyboard navigation and mobile Home. [Immediate UI feedback](../AGENTS.md#immediate-ui-feedback)

## Editorial integration · `1177b72`

- Studio, Cart, Checkout and Orders use the published templates, exact gemstone slot identities and owner-scoped records. Cart checkout accepts exactly one or two eligible drafts. Ring Folio keeps certified stones when editing a compatible standard slot. MF03 permits a capacity hold while P3 is due and requires final payment before dispatch. [Studio report](EDITORIAL_STUDIO_REPORT.md) · [Orders report](EDITORIAL_ORDERS_REPORT.md) · [Ring Folio report](EDITORIAL_ATELIER_REPORT.md)

## Storefront navbar

Product Details and Collection extend behind the overlay navbar. Utility pages keep their reserved spacing. The reversible OrchidPal-inspired expansion was checked with keyboard, interrupted transitions, account changes, mobile widths and reduced motion. Profile initials use the existing session events.

## Consultation chat

The launcher and standalone Consultation share Account/Guest APIs and retain drafts and messages when switching views. First send opens the conversation on demand. After an uncertain send, refresh the active conversation before retry. Chromium checked the 320 px layout, first send, history, recovery and standalone navigation. Live LightRAG acceptance remains open.

## BE review response `84235d6`

- Orders → Edit ring draft, MF02. In a personalized ring's current `DRAFT`, the customer can replace an existing standard stone with a compatible option for its variant and slot. `PATCH /orders/{orderId}/items/{ringItemId}/versions/current` sends the expected version and revision, preserves certified stones, and verifies readback. A version content conflict offers to reload the same draft and requires the customer to review the new inputs before saving again.
- Account and guest Claims, MF04. `GET /claims/{claimId}/payments` checks the latest attempt for the current accepted quote. It resumes a valid PayOS link or allows a fresh review before retry. The settled balance remains readable after the claim advances, with no payment command available. A 503 during creation prompts the customer to check status later. The web sends no automatic payment retry.
- Provider code `101` still needs a read-only check on an isolated test merchant and test order code. PayOS uses its live API for merchant testing. [PayOS test environment](https://payos.vn/docs/moi-truong-test/)

The earlier production build and Chromium fixture checked 503 recovery, resuming a payment link without a duplicate POST, and replacing a stone in a required slot at 390 px. The follow-up passed all 453 Customer Web tests, TypeScript and affected-file lint, including the concurrent stone edit and settled-payment read for both audiences.

## Delivery, multi-slot gemstones and Memory playback

- Orders can hold a delivery date while the final P3 balance is outstanding. The expiry comes from the Gateway. For an order with no saved pin in the handover response, the web uses its stored address to find a unique exact match in the ward and checks coverage before offering dates.
- Customers with an eligible free rebooking can select a new date from Order Status. Before writing, the server verifies the appointment, resolved address, rebooking identity and fee against the review. A changed fee requires a fresh review.
- Ring Studio supports independent standard or certified gemstones for each compatible position, including required positions. Pricing and cart verify the slot and stone in the Gateway response. Edit Design restores the saved selections.
- Memory owners and verified recipients can open audio and video players. Each playback request rechecks access, supports bounded byte ranges and streams through a private same-origin endpoint.

Production build, affected-file lint and all 458 tests passed. Chromium fixtures covered the date hold and free rebooking in Order Status, two independent selections in Studio at 390 px, and starting and closing audio in a shared Memory. Route tests verified authorized audio ranges and the exact invitation scope for video. Live acceptance still needs eligible orders, catalog assignments and authorized media.

## Memory Templates · 2026-12-10

- My Memories reads active Memory templates and changes or clears the style for an owned editable card using MT-07–08 from BE dev 6622444. The account route confirms the card owner and exact selected template. Content is unchanged. The picker is hidden when the published Gateway does not recognize the list route.
- Fourteen focused Memory tests, lint and TypeScript passed. Chromium verified delayed template loading and applying or clearing a template. Pending authenticated acceptance after the BE deployment. The current cross-web API issues are in the [combined handoff](../../bioring-web-portal/docs/implementation/BE_HANDOFF_OPEN_2026-12-10.md).

## Customer release integrations · 2026-12-10

- Orders and verified guest Order Status show the Gateway's customer-facing production wait and payment confirmation where supplied. Eligible post-Lock cancellations can select a masked refund account when the order was paid from multiple accounts. FP/SW orders with verified P1 can request cancellation before Lock when no payer selection is needed. The pre-lock Gateway persistence of a selected refund payment is still missing.
- The deployed source fixes the omitted/false `memoryEnabled` distinction for `ORDER-008/009`. The designer already sends `false` explicitly when Digital Memory is off and verifies the saved draft. The Memory invitation page offers the Memora app deep link and continues to support web verification through the email and PIN steps.
- The deployed Gateway count is 356 across clients. The three new Memory sharing operations and two delivery/notification operations in the public delta target mobile flows. Memory Template operations added in `origin/dev@6622444` are pending deployment against this snapshot. [Portal release check](../../bioring-web-portal/docs/implementation/STATUS.md#released-gateway-integrations--2026-12-10)
- Focused tests, TypeScript and lint pass. Authenticated acceptance with eligible refunds, email delivery and an installed app remains open.

## Customer release audit · 2026-12-09

- MF02 describes a Manager exception after V2 failure. The current Gateway allows further Manager-requested revisions and the customer UI follows that contract. Live protected workflows and approved WebAR targets still need staging acceptance. [Release response](../../bioring-web-portal/docs/implementation/BE_HANDOFF_OPEN_F1FFB81_2026-12-09_RESPONSE.md)
- The Google OAuth start route was checked against the Gateway. Completing consent and exchanging an authorization code still needs an issued account. [Google sign-in handoff](BE_GOOGLE_SIGN_IN_HANDOFF.md)

## Prior integrations

The Gallery, Cart, Design Code Ticket and storefront navigation landed in `1bc3e49`, `2145f6a`, `d299e75` and `bb3727b`. Design Code keeps its signed review separate from 3D availability and resolves the exact variant. [FE test setup](FE_TEST_SETUP.md)

## Cart and Orders Gallery

- Account and Guest Cart share rows, summary, skeleton and error layouts. Pending estimates retain the saved prices, while quote errors are scoped to each selected draft. An ordinary refresh keeps eligible picks and session changes clear them. The signed checkout review binds exactly one or two eligible drafts. The selected count may be higher for bulk removal.
- The Studio cart writer checks draft ID, revision and exact variant. It retains compatible gemstone slots, certificates, package, Memory choice and care plan. Changes in size or configuration are repriced. Checkout and secure writes use current reads.
- `/order-status` shares cards, mobile controls, pagination and filters across Account and verified Guest. Both BFFs use owner-scoped ORDER-002. Cards contain summary attributes and a null total is Awaiting quote. Normal pages read 12 orders. Ready refers to handover, and unknown lifecycle states remain unclassified.
- The BFF limits complete-history search and filtering to 10 pages and a 12-second deadline. It checks duplicates and pagination consistency. Successful authorized snapshots expire after two minutes. Manual retry and owner revalidation bypass them. Date ranges use the Ho Chi Minh City calendar. Amounts sort within the same currency and null amounts sort last.
- Gallery history preserves status, date, sort, page, search, card focus and scroll. Ring, quote, payment and receipt have scoped selections. Protected browsers still need Account and Guest test records against the target Gateway.

## Catalog, Studio and personalization

- Catalog membership comes from the live collections and configuration endpoints. Aurelia and Roseraie each returned five shapes. Nocturne has no published pieces and the Lavender chapter lacks a confirmed mapping. Product Detail and Studio share the exact template and material. The former catalog URL redirects to the current collection or identified piece.
- At the public audit of 09/12, all Aurelia configurations had empty assigned gemstone options and `POLISHING_3Y` returned 404 for Bar Yellow Gold 18K NONE. The Bar estimate was 7,200,000 VND for sizes 12 and 13 with zero resize fee. Published slot options and care-plan price remain Product data dependencies.
- Studio keeps the last estimate during a different review, debounces inputs, and reuses exact recent prices. Public catalog descriptors use a 90-second cache. Certified inventory and checkout use current reads. Studio presents the Digital Memory and WebAR examples before purchase. The recipient scanner uses the published ring target in Shared Memory.
- ORDER-008/009 retain exact version ID, revision, size range, locked certificates, size and Memory. The public Swagger once advertised `versionId` and `versionNumber` while live payloads used `id` and `versionNo`. The Gemstone draft write implementation and linked BE review are the current references for concurrent edits. [Customer BE review](../../bioring-web-portal/docs/implementation/BE_REVIEW_OPEN_7054628_2026-12-09.md#customer-web)
- When a new revision is confirmed, the current design changes and the previous/dismissed versions remain visible in history. The one customer revision is counted after a valid submission. Manager-requested updates do not consume it. PERSO-016 stores the exact placement. The SVG preview binds its hash, and PERSO-018/019 bind the subsequent design review. Fingerprint artwork uses published frames and PERSO-037/038/039. [Engraving review](../../bioring-web-portal/docs/implementation/BE_REVIEW_SERVICE_QUOTES_FINGERPRINT.md)
- SoundWave upload checks Payment 1, current versions and active consent for the exact ring scope. One shared recording and separate recordings are supported for orders with two SoundWave rings. The published storage URL needs an approved origin and working browser CORS.
- Remaining protected operations should be verified with synthetic engraving inputs and eligible test orders. Earlier controlled Gateway responses covered consent changes, exact preview hashes, draft restoration, checkout stock changes and store QR replacement.

## Identity, checkout and receiving

- Checkout runs standalone at `/checkout` and uses the signed review for exactly the selected Cart or Studio drafts. Back returns a direct Studio purchase to the saved draft or restores the chosen rings in Cart. Selection and permitted destinations are retained through account login and guest-cart transfer. Guest order linking remains a separate action.
- Per MF01, placing an order with Fingerprint or SoundWave needs a signed-in customer. An All-NONE guest needs verified email. FP/SW checkout presents the approved `v1` pre-P1 privacy notice and deposit acknowledgement. Two rings with the same package require a shared/separate source decision. Cart distinguishes serviceability, throttling, invalid or expired codes, stale review and uncertain writes. [Contract audit](../../bioring-web-portal/docs/implementation/API_CONTRACT_AUDIT.md)
- Password, registration OTP, recovery, Google PKCE and retry retain the allowed destination. The Gateway runs the browser callback and the web serves the approved frontend origin. [OAuth settings](../README.md#google-sign-in)
- Owner-scoped Store pickup recovery uses OTP, the exact appointment/session and a read-back of the QR replacement. Home delivery has its own recovery. Date hold before P3, eligible free rebooking and D-1 response use existing appointment and read-back checks. D-3 is an email reminder. [BE release response](../../bioring-web-portal/docs/implementation/BE_HANDOFF_OPEN_2026-12-09_RESPONSE.md)
- Protected acceptance still needs real test sessions, payment and refund eligibility, notification delivery and compatible catalog data. The deployed versions and latest open issues are summarized above.

## Remaining cross-feature verification

- Use the [BE handoff](../../bioring-web-portal/docs/implementation/BE_HANDOFF.md) and [contract audit](../../bioring-web-portal/docs/implementation/API_CONTRACT_AUDIT.md) for staging acceptance. Verify Google sign-in, account edits and session revocation, guest OTP, PayOS and current protected order reads with issued test records.
- Broader pricing needs published variant and slot compatibility. Draft variant changes need upstream support. Verify the active Lifetime Polishing price for public templates.
- Confirm the D-1 receiving reply binding. The read exposes the last sent interval and the write checks the expected appointment ID. The contract has no expected notice ID for a revised interval on the same appointment.
- Customer Store pickup OTP reissue remains pending. The current transaction checks the expected session ID and may race a just-verified session. Home delivery uses its separate recovery transaction.
- Studio writes need the authoritative current ring version and stale-write handling. SoundWave requires the approved storage origin and CORS. Preview artwork and dynamic ETA are deferred.
- Verify Claim and Memory records with authorized test accounts and Consultation with the deployed LightRAG provider.

## Verification

- Orders Gallery domain and BFF tests passed under Node 22.17 with `NODE_OPTIONS=--experimental-strip-types` (440 tests). Browser and build results are recorded below.

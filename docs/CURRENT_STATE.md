# Memora web handoff

Updated 2026-12-10. Scope `bioring-web`. Use [Portal main flows](../../bioring-web-portal/docs/new-flow/) for the product baseline and `DECISIONS.md` for customer web context. The [BE review guide](../../bioring-web-portal/docs/implementation/WEB_REVIEW.md) lists route coverage and environment settings.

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
## Studio Review · Phase 03A

- One ring displays its estimated price in the footer. Two rings display current or saved estimates beside their ring numbers and a combined total in the footer. Each breakdown opens independently and shows the base ring, positive fees and included benefits. The breakdown uses the matching Commerce estimate. Saved rings use their receipts.
- Scoped ESLint, TypeScript and 489 automated tests passed. Chromium checked one- and two-ring Review, independent disclosures, contextual Edit and no horizontal overflow at 320, 390 and 430 px. A delayed 503 showed Updating estimate, then Price unavailable with checkout disabled, and Retry restored the quote. A controlled Cart receipt confirmed the saved price appears only in the footer for a single ring. [Two-ring Review](../coverage/phase03-review/two-rings-1440.png)

## Studio engraving samples

- The package endpoints supply the default and available codes. Published Studio loads one official CDN SVG at a time through the same-origin sample endpoint. SoundWave has Classic, Hairline and Continuous wave. Fingerprint has Natural, Circle, Heart and Rounded square. All seven published CDN files returned HTTP 200. The Fingerprint files contain traced artwork, while the list endpoint includes frame outlines.
- The existing Canvas applies a removable texture to the exact authored GLB surface, using the asset's UV placement. Preview style belongs to the configured ring and stays outside the estimate, Cart and Design Code. These are public samples for the Studio preview.
- Checked the engraving surface on all five published GLBs. Chromium on the production build displayed all seven styles on Bar and Signet Classic using the live Catalog and CDN. Changing styles kept the Sapphire visible and sent no additional estimate or GLB requests. NONE cleared the overlay. The desktop and 320/390 px layouts fit their viewports. Scoped ESLint, TypeScript, 491 tests and the production Webpack build passed. [SoundWave](../coverage/phase03/official-oscilloscope-1440.png) · [Fingerprint](../coverage/phase03/official-heart-1440.png)

## Gemstone preview · Phase 02

- Bypass and Signet 001 publish an original-only seat. Signet Classic publishes `2.4-3.5`. The former renderer skipped those three seats. Studio now fits the exact mesh using the published fixed diameter, range or discrete sizes, with slot-level diagnostics and model retry. Commerce selection and price use the Catalog contract. The model API retains `gemstoneAnchors` and publishes metadata state separately.
- GLTFLoader checked seven slots across five CDN binaries. Chromium with live Gateway and CDN showed Standard and Certified previews, two Bar slots, and independent selections when switching between Bar and Bypass. A controlled Edit Design draft restored both slots. Claim Payment Account/Guest uses a primary PayOS action and stable pending feedback with controlled replies.
- Scoped ESLint, TypeScript, all 487 tests and the production Webpack build passed. Live financial writes and production fit remain open. [Phase 02 handoff](GEMSTONE_3D_REFINEMENT_REPORT.md)

## Button system · Phase 01

- Button and buttonVariants source the 6px `--radius-action` token, customer hierarchy, responsive sizes and stable pending presentation. Studio selections and the storefront's purpose-built shapes retain their own semantics and motion.
- Scoped ESLint, TypeScript, all 484 tests and the production Webpack build passed. Chromium verified delayed Login, Studio picker, Account/Guest Checkout, cart removal and PayOS review with controlled replies. Studio UI used dev because the production sandbox blocked the Catalog request. Gateway writes and live PayOS still need acceptance. [Button handoff](BUTTON_SYSTEM_REFINEMENT_REPORT.md)

## Storefront navigation

The [Immediate UI feedback rule](../AGENTS.md#immediate-ui-feedback) applies to every interaction in the customer web.

Storefront links start the Next navigation immediately. The shared frame renders the destination skeleton while the router waits for its first response, including cold development compilation, and hands off to the destination's own loading state or ready content. Home retains the current page with a progress line until it opens.

Both animated Browse Rings buttons use the original 1.15-second exponential expansion and blend from ivory into Aurelia cream. When the cover fills the screen, the router opens Collection. The fade starts after Collection or its skeleton is in the DOM. With reduced motion, these buttons navigate immediately.

Edge checks with held route responses covered Cart, the Browse Rings cover into Collection, and keyboard navigation to Home at mobile width.

Storefront route, panel, list and chat skeletons use the shared silver palette and a soft white shimmer. The inverse tone is used on dark surfaces. Cart thumbnails use the skeleton tint while loading.

## Editorial integration · `1177b72`

- Adopted KhanhnhuPham's editorial Studio, Cart, Checkout, and Orders Journal, including Ring Folio, guest verification, quote review and PayOS. The navbar keeps the reversible OrchidPal motion. Dedicated loaders follow the destination layouts. [Studio report](EDITORIAL_STUDIO_REPORT.md) · [Orders report](EDITORIAL_ORDERS_REPORT.md) · [Ring Folio report](EDITORIAL_ATELIER_REPORT.md)
- Studio and Cart use one list of gemstone selections keyed by position. Published variant-slot mappings distinguish unavailable metadata from confirmed empty choices. Required positions must be filled before estimation. The 3D preview keeps the published GLB anchors. Edit Design restores the same selections and the Cart write checks the quote, option, certificate and version for each position.
- Cart permits bulk selection/removal. Checkout accepts exactly one or two eligible drafts. A reviewed guest-cart transfer retains the selected drafts that moved and any selected Account rings still present.
- Ring Folio can update an existing standard stone on a permitted order draft without changing a certified stone, and recovers a stale revision with a fresh read. MF03 allows holding capacity at `READY_FOR_HANDOVER` after all rings pass QC while P3 is still due. Final payment remains required for dispatch.
- Verified the staged integration with 480 tests, scoped ESLint and a production Webpack build. Edge verified both Browse Rings covers, direct navigation and reduced motion, a delayed Cart response with bulk selection and exact two-ring checkout, and the Studio gemstone step at 390 px. Rapid scripted reloads intermittently logged React hydration warning 418 on Home or Cart. Fresh loads of Home, Cart and Order Status returned 200 without browser errors. Live protected orders and PayOS still need acceptance.
- `HungND` is at `1177b72` with the reconciled changes staged. Original staged backup `c41b49c`.

## Storefront navbar

Collection detail, Product Details, Shared Design and Sizing now extend their page surfaces behind the fixed navbar. Product Details aligns the model panel with the top of the viewport and keeps the details controls below the header. Utility pages keep their content inset on the same background surface. The catalog skeleton follows the same layout. Edge verified Product Details at 1536 and 390 px and checked the Collection, Sizing, Shared Design and Cart surfaces. TypeScript, scoped ESLint and 14 focused navigation and Google tests passed.

The storefront navbar adapts OrchidPal's reversible GSAP sequence for widening, expanding downward and staggering the links. Width and corner radius share the same easing when scrolling between full-width and compact. Menu corners follow the width on desktop and the height when the compact navbar already takes the available width. The fixed-size menu content avoids relayout as the frame expands, and the featured card uses a static glow without backdrop blur. Guests see Sign in. Signed-in customers can open Profile from their avatar, which updates with the existing account session events. The production build passed. Chromium checked interrupted transitions, account changes, keyboard and route navigation, short mobile menus and reduced motion. Focused lint and all 458 tests passed.

The menu opening curves now match OrchidPal's rendered dimensions, including the apparent delay from the reference's 500 ms CSS transition. At 1366 × 900 from compact, OrchidPal reached half of the horizontal travel at 339 ms and 98% at 549 ms. Memora reached those points at 335 ms and 541 ms. Chromium also checked interruption and reduced motion after the timing adjustment.

## Consultation chat

The storefront launcher reuses the original right-edge tab and cream chat layout from before `272ca19`. The dock and `/consultation` share the guest and account APIs for opening, resuming and sending in conversations. A first question opens a conversation on demand. After an uncertain send, refresh that conversation before sending again. The production build and 458 tests passed. Chromium fixtures covered first send, history, recovery, account access and the 320 px layout. Live LightRAG acceptance remains open.

Guest and account views now mount on first use and retain their drafts and messages while the chat is open. The initial loader stays in place through access and history checks. The submitted question stays visible while the reply is pending. Session changes and guest transfers still invalidate the affected view. The landing hero's two actions reveal from their horizontal centers as the tagline appears, and desktop navbar actions are grouped more tightly. Chromium checked geometry, reduced motion, tab request counts and standalone Back navigation.

The conversation loader uses the same silver palette as the other storefront skeletons.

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

- Public Swagger now publishes 351 Gateway operations across clients. Reviewed `origin/dev@f0f8896` and `origin/main@d489e4e`, which have the same application source. Add Customer Orders refund-destination selection where required, update FP/SW pre-lock cancellation, and present the revised delivery date and hold rules using the Gateway's dates and expiry. PayOS payout creation is still disabled according to BE. [Release response](../../bioring-web-portal/docs/implementation/BE_HANDOFF_OPEN_F1FFB81_2026-12-09_RESPONSE.md)
- In the previous public catalog check, all five Aurelia templates returned no compatible gemstone option groups. The Bar / Yellow Gold 18K / NONE estimate returned 7,200,000 VND without the plan and 404 with `maintenancePlan: POLISHING_3Y`. Commerce returns 404 when the plan has no effective price version.
- IAM now provisions a primary identity at sign-in for eligible Customers. For self-registered verified accounts, it can attach a prior guest identity with the same verified email. MF01 AF01/BR07/BR31 keeps guest Orders independent without an explicit linking step. Confirm that rule before removing the existing guest recovery UI. Refreshing an existing session does not provision an identity. The new dev plan also confirms that `ORDER-009` can lose `memoryEnabled: false` across the current gRPC contract and schedules the fix in M3.
- Gateway now temporarily accepts the existing HTTP callback at `localhost:5176`. The production HTTPS callback continues to use the same Next routes. Google account acceptance requires a live consent and code exchange. [Google sign-in handoff](BE_GOOGLE_SIGN_IN_HANDOFF.md)
- Source review found two unresolved checkout guards. `POST /orders` checks the reviewed draft timestamps but binds `expectedTotal` only for the All-NONE Final Quote path. A current catalog price change can create a personalized order at a different provisional total before the web notices. `POST /cart/claim-guest` receives the guest session but no reviewed cart or revision to bind the move.
- `POST /orders/{orderId}/delivery-appointment/window-response` binds the appointment ID but no D-1 notice or version. The web checks the interval around the write, so a changed interval on the same appointment can still result in a saved reply. The Store pickup reissue transaction now protects a verified session. The `ORDER-009` gemstone revision fix and `GET /claims/{claimId}/payments` were integrated in the batch above.
- Portal MF02 still specifies a Manager exception when V2 fails. BE's 09/12 reply and the current contract allow further Manager-requested revisions. The customer UI follows that contract. Confirm which rule applies. The optional controlled SoundWave WebAR target and approved audio fallback also need alignment.
- Authenticated checkout, OTP delivery, PayOS sandbox code `101`, SoundWave upload, protected Memory and Consultation still require acceptance with appropriate records and configuration.
- Dev and production use the same canonical storefront. An import-graph check from App Router pages, layouts and route handlers found no dependency on the legacy prototype cart, orders, or ring designer. The old demo, catalog and guest-cart URLs redirect into the canonical pages. Twelve focused deployment/Google tests passed. Live checks used only public catalog reads, pricing estimates and the Google start redirect.

## Prior integrations

- The Gallery, shared cart layout, Design Code Ticket and shared storefront navigation landed in `1bc3e49`, `2145f6a`, `d299e75` and `bb3727b`. The pre-merge backups are `c8ea71f` and `9c861200`. The merge preserved the variant-specific Cart price and stock checks, ring-version and gemstone identity, guest recovery, and Checkout and OAuth return destinations.
- The storefront reserves header space and keeps the normal footer for short pages. Home, About and Collection picker retain overlay navigation. Studio, Checkout, Fingerprint placement, credential recovery and Memory invitation have focused navigation. The customer pages and their legacy redirects share one runtime in all environments.
- Cart’s Design Code Ticket uses separate hit targets for its disclosure and Info popover. The ticket releases the sticky summary while open. Preview and import validate the existing signed review and resolve material from the exact variant. Public preview links preserve access and expiration separately from 3D availability. [FE test setup](FE_TEST_SETUP.md)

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

# Memora web handoff

Updated 2026-12-11. Scope `memora-web`. Use [Portal main flows](../../memora-portal/docs/new-flow/) for the product baseline and `DECISIONS.md` for customer web context. The [BE review guide](../../memora-portal/docs/implementation/WEB_REVIEW.md) lists route coverage and environment settings.

## Production deployment

- Pushes to `main` run [CI](../.github/workflows/ci.yml). GitHub builds and publishes the image to GHCR with the commit SHA. The self-hosted Mini PC runner pulls and verifies the published digest. It starts the image with the production environment in a one-off container and checks `/api/health` before replacing the running service.
- The runner reads the root-owned `/opt/memora/secrets/web.env` using the existing sudoers rule. Production requires both HTTPS Gateway bases, the public HTTPS web origin, and the 64-character hexadecimal session secret. Preserve the existing session secret across deploys.
- The web binds to `127.0.0.1:3100` on the Mini PC. Cloudflare Tunnel reaches `http://memora-web:3000` on the shared `memora-network`. The `www` hostname redirects to the apex. Portal uses its own runner, environment file, and port 3200.

## WebAR · Memory Lens

- Shared Memory opens a responsive scanner after readiness. View memory stops camera and worker, conceals the previous content, and reads the authorized view again before revealing the existing poster. The browser worker initializes OpenCV without dynamic-import namespace assimilation.
- Scoped lint, TypeScript, 563 domain tests, Webpack and controlled Chromium QA passed. The real OpenCV worker matched a synthetic target through a simulated camera. Physical-ring and live protected Gateway acceptance remain open. [Memory Lens report and screenshots](MEMORY_LENS_REPORT.md)
- Phase 01 compacts the scanner for landscape feeds on portrait devices, separates camera permission from preparation, and rechecks access through the existing Memory read. Owner and recipient posters use signed processed signature artwork through private BFF reads. Recipient notes and photos already represented on the poster have accessible equivalents. The recipient sees a single status while reopening Memory. Scoped lint, TypeScript, 564 domain tests, Webpack build and controlled Edge QA passed. The 24-image ZIP uses test data and a simulated camera. Authenticated Gateway and physical-ring acceptance remain open. [Phase 01 report and screenshots](MEMORY_EXPERIENCE_PHASE_01_REPORT.md)

## Digital Memory Kit · Gateway `a06fcfb0`

- The Memory editor uses a larger poster on a dark stage. Sample shows the intact artwork and Your poster shows the editable version. The large template sample fits between the dialog header and footer without scrolling. The gallery scrolls separately. Luminance masks clip rotated photos to their authored frames. Photo upload validates the format from file contents and applies the 8 MiB limit per photo.
- The editor opens the saved poster directly from Ring Design and My Memories. For a pending card opened without an order, the BFF checks the exact ring against a bounded owner order lookup and verifies P1. Order entry points link back to the same order, including after save. Private photo data stays in the mounted view across ordinary focus changes and is released at proof expiry or unmount. The editor renews expired proof in place and retains the draft.
- MF01 allows poster editing after confirmed P1 on eligible FP/SW rings with Memory enabled. BE exposes optional signature artwork once the physical engraving is production-locked. The renderer uses the Kit fallback when processed artwork is unavailable or disabled.
- The gallery displays the Gateway's active, supported template versions under Available and the remaining complete Kit layouts under Preview only. The Kit has 14 complete layouts with local thumbnails. Always with Me still lacks source artwork. The current BE handoff lists six active and eight additional complete previews.
- The template dialog scrolls independently and opens a large sample with its original text and photos. Returning restores the gallery scroll and focus. A template change carries edits for shared text and photo slots, including crop, and warns before leaving out edits that do not fit the new layout. The next explicit poster save uses the new layout's revision. Saved content for older layouts stays available.
- The shared editor and recipient renderer now use the Kit's Vietnamese-capable fonts by field. Một chút nắng thương uses Nunito Bold. Letters of a Lifetime uses Great Vibes for its title as the open substitute for Anastasia Script. The distributed font files include the corresponding license files.
- Edge verified the gallery, poster scroll stability, rendered Vietnamese fonts, text fit, photo crop, saves and the custom dialogs at 1440, 390 and 320 px. These checks used controlled owner responses. TypeScript, scoped ESLint and the eight Memory contract tests passed.
- The font audit matched 36 rendered fields across all 14 complete posters to the Kit font manifest in Edge at 1440 and 390 px. All 22 bundled faces cover the checked Vietnamese letters. Barlow Condensed, Lora and Playfair Display use a fallback for the đồng sign.
- Ring Design links to the exact Memory card and order. Pending cards open the gallery and editor after the owner’s order, ring and confirmed P1 have been checked. Activated cards can also be edited from My Memories. Poster edits stay outside the physical V2 quota. The v1 Kit provides 14 layouts, with Gateway activation controlling the selectable set. The `always-with-me` template still needs its original source layers. Switching templates preserves stored contents.
- The poster editor and recipient view share the authored geometry, PNG masks and layer order. Owner edits save changed fields and crops against the contents revision. PIN and private photo access stay in force. The local font archive includes 14 original families and the OFL-licensed Cardo VN adaptation. All six Cardo VN TTF and OTF files cover 135 checked Vietnamese characters, including the currency sign. Edge opened all three TTF styles. Artwork distribution rights are still pending.
- The shared renderer uses locally hosted OFL fonts for the Maison des Souvenirs title (Barlow Condensed Regular) and To My Dearest title (Great Vibes Regular). The WOFF2 files cover all 146 Vietnamese letter forms and their combining marks. Barlow Condensed uses the storefront fallback for the đồng symbol. Edge confirmed both typefaces render the original titles and Vietnamese samples within the template boxes at 390px and 1440px. Scoped ESLint, TypeScript and the three Memory Kit tests passed. [Google Fonts sources](https://github.com/google/fonts/tree/main/ofl/greatvibes) · [Barlow Condensed source](https://github.com/google/fonts/tree/main/ofl/barlowcondensed)
- The Kit's suggested OFL substitutes are now loaded locally. Sobre Mí uses Patrick Hand for its title. Maison des Souvenirs uses Lora Regular for the recipient name, and Eternal Vow uses Lora Italic for its title. The poster normalizes rendered text to NFC. Edge verified the original sample text and Vietnamese input in all three fields at 390px and 1440px. [Patrick Hand source](https://github.com/google/fonts/tree/main/ofl/patrickhand) · [Lora source](https://github.com/googlefonts/Lora-Cyrillic/tree/2d53b449b60e185b39f671b44fded83e0910ad30)
- The template contract reads and writes `signatureVisible` separately from the pinned template version. Check v2 field limits before activating a new version because Experience Service looks up the current template definition on writes.
- Deployed Swagger and Gateway readiness were checked. All 555 tests passed. The owner tests cover P1, exact ring scope, revision conflicts, NFC limits, original photo bytes and preserved history. Edge with controlled responses verified that an unpaid card hides editing and that a paid ring opens its own Memory editor. Earlier checks covered the two-photo save and recipient photo access. Authenticated production use still needs a customer test account. [BE contract](TEMPLATE.md)

## Report 6 visual QA

- Local QA screenshots for Cart, Orders Gallery, Studio, Profile and Personalization Atelier were checked in the Git-ignored `coverage/` directory.
- At `aa83dfa`, the Playwright harness produced five verified PNGs covering three P01 figures. Six figures still need an approved QA Gateway, authorized owner records or a separate recipient verification session. The external ZIP contains a 15-row manifest and rerun instructions. The capture recorded 7,200 VND for the size 12, Yellow Gold 18K Bar with no personalization on both the BFF and Gateway. The 09/12 audit recorded 7,200,000 VND for that configuration.

## Studio merge · 2026-12-11

- `HungND` includes the four Studio commits through `aa83dfa`. The working tree combines owner-scoped recovery, the Save lifecycle, configured thumbnails, PBR engraving relief, the Gateway anchor and published asset path, and cached ring picking. Order Details keeps consent, payment and support behavior while linking to Audio Studio.
- Audio Studio uploads the complete audio. Engraving uses an inline style selector and a light waveform track for scrubbing and looping the fixed three-second cut. Validate runs after release. Try renders the official artwork for the current design. Order Details reads the current personalized versions to show review or confirmation progress within `DESIGN_IN_PROGRESS`, with one entry to Ring Folio and its ring switcher.
- TypeScript, scoped ESLint and 552 Node tests passed on the merged worktree. The final placement eligibility adjustment also passed the focused placement and upload test batch. Edge used a synthetic WAV and controlled responses to verify navigation from Order Details, full playback and byte-for-byte upload, then the processing handoff, local selection, validation, Try and advisory AR.

## Customer checkout and order refinements

- The My Orders journal and order details use the same current ring review rules for partial submission, team review, requested changes, customer confirmation, and confirmed design. The journal loads a separate batch for visible signed-in orders in the design phase. Guest lists and complete-history search keep their existing reads.
- Storefront controls share pointer cursors and section links smooth-scroll with reduced-motion support. Checkout reserves its inline validation area and clearly highlights missing acknowledgements. Ring switching preserves the folio shell, uses the known ring name and loads only the selected ring data.
- The sticky Order Summary shows price breakdowns using the current quote or invoice when available. Order Support uses a distinct destructive button for cancellation. Consent opens in a wider dialog with a separate close control, remembers each scope's acknowledgement while open, and shows the saved consent section expanded.
- The PayOS poll recovers an expired account access session before retrying a read. It uses the exact PayOS attempt and verified payment status to show confirmation. Rounded VietQR modules retain the full quiet zone. Edge covered checkout layout stability, delayed ring switching, consent, account recovery and settlement with controlled responses. OpenCV decoded the styled ACB QR to the original payload. The reported live session failure and a real bank transfer remain unverified.

## Consent and SoundWave after P1

- Order Details reads verified consent coverage for the current rings. Pending consent opens in a dialog. Accepting refreshes Order Details and reveals the authorized upload cards directly. Declining in the dialog leaves consent ungranted. The Gateway currently exposes accept and revoke operations.
- The Customer Web uses `https://storage.memora.style` to verify signed SoundWave upload URLs. This is the current public Operations storage origin. Browser PUT authorization still uses the Gateway-issued signed URL and storage CORS.
- After consent, Order Details opens SoundWave in the shared Ring Studio layout. Recording, Processing and Engraving use the same progress ruler and 3D stage. The right panel takes file uploads or microphone recordings, offers full playback, then opens the three-second engraving controls automatically when the source is ready. The viewer reads the owned ring version and its catalog template, material and stones. During selection it shows an approximate engraving from the recording, then uses the signed SVG for the saved placement. Ring Folio handles review and submission.
- The engraving style controls sit above the trim timeline. Hairline draws disconnected bars, Classic adds a center line, and Continuous wave draws a zigzag. The highlighted three-second window and the approximate 3D engraving use the same geometry from the decoded recording. Sliding the window updates locally. The debounce still validates the final selection before Try on ring requests the signed preview.
- Upload preserves the original file bytes and uses the audio container's content type. Status reads recover from temporary failures and stop when audio is ready or processing fails. Customer Web also rechecks claim payments, delivery recipient updates, redelivery payments, pickup and production authorization in their own views. Explicit retry remains available when a read cannot be recovered automatically.
- A page reload leaves focus in its default position. The PayOS frame uses Memora colors and keeps the VietQR quiet zone clear.
- Edge checked desktop and 390 px layouts, microphone input, ID3-tagged MP3 upload, corrupt audio rejection, byte-for-byte upload, automatic processing, recovery from a temporary engraving error and both preview types on the published Bar GLB. Order and private-media responses in this check were controlled fixtures. Scoped ESLint, TypeScript and 558 tests passed. The protected order and private worker output still need authenticated acceptance.

## Checkout, order details and 3D loading

- Ring Studio uses its real header, timeline, viewer controls and configuration shell while the catalog loads. Studio, Product Details and Shared Design use the same decorative silver ring placeholder during model loads.
- Checkout opens the address field as soon as Home delivery is chosen. VietMap suggestions use a debounced keyboard-accessible dropdown with independent scrolling. Selection checks coverage and accepts the signed address in one step. The compact footer includes sizing, tracking, contact and privacy links.
- The original Order Summary sits in a sticky desktop column. Quote, payment, document and activity rows are visible directly. Order activity fetches near the viewport. Existing cancellation and refund eligibility still governs actions.
- The PayOS card shows VietQR, the bank mark, copyable account details and transfer memo from the checked QR. The transfer dialog includes the amount, expiry and recipient when the QR supplies it. Commerce receives `accountName` from PayOS, while the Gateway response omits that field. The hosted PayOS page remains available to verify missing details.
- Focused lint, TypeScript, all 524 tests and the Webpack production build passed. Edge verified matching Studio timeline geometry with a delayed route, a delayed Product Details model with reduced motion, address selection at desktop and mobile widths, a sticky summary, automatic activity and the transfer dialog with controlled responses. An authenticated PayOS transaction is still pending.

## Order Details, PayOS and ring controls

- Wheel zoom in the shared 3D viewer damps the camera toward a bounded target, responds to direction changes and stops rendering after it settles. Pinch continues to follow the fingers directly. Edge verified multiple camera frames, reversal, reset, pointer cursors on the interactive timeline and direct zoom with reduced motion.

- Product Details, Studio and the shared viewer use pointer-relative rotation around the ring. The grabbed edge follows the drag, wheel and pinch still zoom, and resting frames render on demand. The navbar reveals its central links after the morph leaves clearance from the brand and action buttons.
- Order Details now includes the current payment card. Waiting orders keep the receiving method in the summary and show physical handover controls only at the receiving or completed stage. Guest tracking links and guest claim links are shown in the relevant list or access recovery. Order record disclosures animate open and closed, and order activity loads on expansion.
- PayOS returns a hosted URL and QR payload. Next validates the pending attempt, amount, currency and transfer QR checksum before rendering the code. It checks the order service for settlement, with a hosted PayOS link available when an inline code cannot be shown. Legacy payment task URLs use the inline card. The real payment settlement flow still needs an authenticated transaction.
- Scoped ESLint, TypeScript, all 523 tests and the Webpack production build passed. Edge verified inline QR, hosted fallback, status refresh and animated order activity with controlled responses. The production build also passed a real Bar Ring edge drag, zoom and navbar clearance check.

## Storefront motion and loading

- The landing hero's inset frame shows a still from the ring video before fading in playback. Video errors keep the still visible, and the frame is visible with reduced motion. Edge verified a delayed media request, playback recovery, navigation to Collection and Back, and the poster with a failed video request on mobile.
- The shared route cover and loading regions crossfade into ready content. Collection Detail shares its hero with the loading shell and streams the design count and carousel separately. The hero keeps its art during loading and skips its second entrance on the handoff. Product Details uses the collection tone and silk treatment during loading. The Collection slider uses a button-shaped placeholder until Explore is available.
- Fresh route navigation resets scroll with Lenis or native scrolling. Explicit anchors and browser Back keep their own scroll behavior. The two landing Browse Rings transitions and Home's progress line still use their existing behavior.
- Memora AI expands in the same dialog. The footer curve is shallower, Cart's bulk removal label stays on one line, Design Code hides its lower separator while closed, and Browse collections sits closer to the gallery heading and carousel.
- Scoped ESLint, TypeScript and the Webpack production build passed. Edge verified the delayed Collection shell, the hero handoff, Cart crossfade and scroll reset, Back restoration, in-place chat expansion, stable footer, and the 390 px layout with reduced motion and pending bulk removal.

## Storefront loading, Studio and checkout

- Product Details and Studio share the material and lighting pipeline. The 3D viewer supports free rotation and wheel or pinch zoom. Studio highlights unavailable gemstones and renders engraving with the ring’s lighting and metallic reflections.
- Studio and Cart reuse a session-scoped in-memory Cart read for up to 45 seconds. The Navbar prefetches for signed-in customers, and Studio warms the guest cart before its picker opens. Session and cart changes invalidate the read. Checkout still uses a current cart and price review. Collection picker rows use collection and template IDs together. Gateway publishes the same Bypass template in Aurelia and Roseraie with distinct variants.
- Fixed storefront controls and headings stay visible during route loading. Orders reuses recently viewed status pages while the gallery is open. Continue designing restores the current in-tab Studio visit. Cart reserves the Design Code disclosure space. The Ring 2 picker scrolls independently of the page.
- Checkout separates known rejection, expired review, missing customer identity and uncertain submission. Orders explains the missing identity and links to Profile. The affected new password account still needs an authenticated verification with IAM. [BE evidence](BE_CUSTOMER_IDENTITY_HANDOFF.md)
- Focused ESLint, TypeScript, all 521 unit tests and the Webpack production build passed. Edge verified Cart and Catalog picker cache, single-row progress, wheel scrolling, stable footer, Studio return, static Orders and Checkout controls, order status page cache, and checkout recovery with controlled responses. Product Details rendered the real catalog model and responded to wheel zoom and vertical drag.
- Phase 03.3B applies PBR relief on the authored engraving surface. Strict audit and WebGL exercised five GLBs and 18 official samples. All 527 tests and the production build passed. Chromium verified retained Sapphire, delayed style changes and two-ring isolation. Physical GPU and manufacturing checks remain open. [A/B report](STUDIO_ENGRAVING_REALISM_REPORT.md)

## Personalization Atelier · Phase 07A

- Audio Studio handles full audio upload, microphone recording and processing. SoundWave and Fingerprint have ring/version-specific editors, validated saves and a return to Ring Folio review. Fingerprint capture remains store-only.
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

The launcher and standalone Consultation share Account/Guest APIs and retain drafts and messages when switching views. First send opens the conversation on demand. After an uncertain send, refresh the active conversation before retry.

The chat renders links, suggested rings, estimated prices, and expandable sources from the Gateway response. It offers quick replies for occasion or budget clarification, and the product launcher can pass the viewed template. Studio checks the suggested variant against the published options for that ring. Recommendation cards and actions survive history refreshes in the open workspace. A full reload can restore sources through the history API.

Edge exercised rich replies, chat history, and delayed responses at 390 px and 1440 px with controlled data. The live Gateway returned a sign-in action, a sourced warranty answer, and two catalog recommendations. A suggested ring opened in Studio. See [Consultation QA](ai/CONSULTATION_QA.md).

Storefront sans-serif uses local Regular and Bold WOFF2 files derived from [Lato 2.015](https://github.com/google/fonts/tree/main/ofl/lato). Both include the previous web glyphs and Vietnamese letters, combining accents, and `₫`. The chat composer keeps its round send button the same size in empty and filled states and aligns it with the bottom inset for multiline input. UI changes use the browser checks in [AGENTS.md](../AGENTS.md).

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
- Fourteen focused Memory tests, lint and TypeScript passed. Chromium verified delayed template loading and applying or clearing a template. Pending authenticated acceptance after the BE deployment. The current cross-web API issues are in the [combined handoff](../../memora-portal/docs/implementation/BE_HANDOFF_OPEN_2026-12-10.md).

## Customer release integrations · 2026-12-10

- Orders and verified guest Order Status show the Gateway's customer-facing production wait and payment confirmation where supplied. Eligible post-Lock cancellations can select a masked refund account when the order was paid from multiple accounts. FP/SW orders with verified P1 can request cancellation before Lock when no payer selection is needed. The pre-lock Gateway persistence of a selected refund payment is still missing.
- The deployed source fixes the omitted/false `memoryEnabled` distinction for `ORDER-008/009`. The designer already sends `false` explicitly when Digital Memory is off and verifies the saved draft. The Memory invitation page offers the Memora app deep link and continues to support web verification through the email and PIN steps.
- The deployed Gateway count is 356 across clients. The three new Memory sharing operations and two delivery/notification operations in the public delta target mobile flows. Memory Template operations added in `origin/dev@6622444` are pending deployment against this snapshot. [Portal release check](../../memora-portal/docs/implementation/STATUS.md#released-gateway-integrations--2026-12-10)
- Focused tests, TypeScript and lint pass. Authenticated acceptance with eligible refunds, email delivery and an installed app remains open.

## Customer release audit · 2026-12-09

- MF02 describes a Manager exception after V2 failure. The current Gateway allows further Manager-requested revisions and the customer UI follows that contract. Live protected workflows and approved WebAR targets still need staging acceptance. [Release response](../../memora-portal/docs/implementation/BE_HANDOFF_OPEN_F1FFB81_2026-12-09_RESPONSE.md)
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
- Studio chooses the engraving mesh from `GET /catalog/templates/{id}/3d-assets` using the exact GLB node name. It accepts plane, unrolled arc and cylinder anchors, uses the mesh UV and authored placement, and leaves the base ring visible without an engraving warning for `NONE`. Gemstone anchors keep their independent slot mapping. The CDN allowlist accepts Manager-published GLBs under the requested template's own `templates/{id}/models/` path.
- All five published GLBs bound to their Gateway engraving anchors. Edge rendered the official SoundWave sample on Bypass and the Fingerprint sample on Signet. The Manager upload path was verified with a contract fixture. No cylinder is published in the current assortment.
- ORDER-008/009 retain exact version ID, revision, size range, locked certificates, size and Memory. The public Swagger once advertised `versionId` and `versionNumber` while live payloads used `id` and `versionNo`. The Gemstone draft write implementation and linked BE review are the current references for concurrent edits. [Customer BE review](../../memora-portal/docs/implementation/BE_REVIEW_OPEN_7054628_2026-12-09.md#customer-web)
- When a new revision is confirmed, the current design changes and the previous/dismissed versions remain visible in history. The one customer revision is counted after a valid submission. Manager-requested updates do not consume it. PERSO-016 stores the exact placement. The SVG preview binds its hash, and PERSO-018/019 bind the subsequent design review. Fingerprint artwork uses published frames and PERSO-037/038/039. [Engraving review](../../memora-portal/docs/implementation/BE_REVIEW_SERVICE_QUOTES_FINGERPRINT.md)
- SoundWave upload checks Payment 1, current versions and active consent for the exact ring scope. One shared recording and separate recordings are supported for orders with two SoundWave rings. The published storage URL needs an approved origin and working browser CORS.
- Remaining protected operations should be verified with synthetic engraving inputs and eligible test orders. Earlier controlled Gateway responses covered consent changes, exact preview hashes, draft restoration, checkout stock changes and store QR replacement.

## Identity, checkout and receiving

- Checkout runs standalone at `/checkout` and uses the signed review for exactly the selected Cart or Studio drafts. Back returns a direct Studio purchase to the saved draft or restores the chosen rings in Cart. Selection and permitted destinations are retained through account login and guest-cart transfer. Guest order linking remains a separate action.
- Per MF01, placing an order with Fingerprint or SoundWave needs a signed-in customer. An All-NONE guest needs verified email. FP/SW checkout presents the approved `v1` pre-P1 privacy notice and deposit acknowledgement. Two rings with the same package require a shared/separate source decision. Cart distinguishes serviceability, throttling, invalid or expired codes, stale review and uncertain writes. [Contract audit](../../memora-portal/docs/implementation/API_CONTRACT_AUDIT.md)
- Password, registration OTP, recovery, Google PKCE and retry retain the allowed destination. The Gateway runs the browser callback and the web serves the approved frontend origin. [OAuth settings](../README.md#google-sign-in)
- Owner-scoped Store pickup recovery uses OTP, the exact appointment/session and a read-back of the QR replacement. Home delivery has its own recovery. Date hold before P3, eligible free rebooking and D-1 response use existing appointment and read-back checks. D-3 is an email reminder. [BE release response](../../memora-portal/docs/implementation/BE_HANDOFF_OPEN_2026-12-09_RESPONSE.md)
- Protected acceptance still needs real test sessions, payment and refund eligibility, notification delivery and compatible catalog data. The deployed versions and latest open issues are summarized above.

## Remaining cross-feature verification

### SoundWave and Memory design handoff · 2026-12-10

- Audio Studio plays and uploads the full recording. The Gateway still requires an initial three-second processing position, so the web supplies `segmentStartMs=0`. The per-ring SoundWave editor opens from processing status and Ring Folio. The dedicated Digital Memory editor still needs a route with ring and card context.
- The SoundWave editor can decode the full `rawAudioUrl` once and label its local three-second preview as approximate. Validate after drag ends (300–500 ms). Only Try writes placement with `expectedVersionId`, then reads the current version, signed SVG and hash. Approval binds that hash before submit; a changed segment or style requires a new Try. Weak AR verdicts are advisory. The BE enforces 20 renders per version. The same saved pair or the source's default segment **and** style reuse artwork. The BE cleans up prior trial assets. A limit error leaves the saved trial available for approval.
- The BE note points to `constraints.defaultPlacement`. At `c7ae0e13`, the source populates it only for Fingerprint. Use the authored SoundWave geometry in `packages.SOUNDWAVE.fixed` from the anchor's GLB for approximate preview, or confirm an explicit SoundWave placement response with BE. Use the whole-recording URL for the timeline. The segment URL represents only three seconds. Shared Memory already keeps authorized content and media available while AR is unavailable.
- Studio offers free Digital Memory and WebAR for FP and SW. The Gateway persists one `memoryEnabled` choice for the combined experience. A separate choice for either benefit needs its own persisted field.

- Use the [BE handoff](../../memora-portal/docs/implementation/BE_HANDOFF.md) and [contract audit](../../memora-portal/docs/implementation/API_CONTRACT_AUDIT.md) for staging acceptance. Verify Google sign-in, account edits and session revocation, guest OTP, PayOS and current protected order reads with issued test records.
- Broader pricing needs published variant and slot compatibility. Draft variant changes need upstream support. Verify the active Lifetime Polishing price for public templates.
- Confirm the D-1 receiving reply binding. The read exposes the last sent interval and the write checks the expected appointment ID. The contract has no expected notice ID for a revised interval on the same appointment.
- Customer Store pickup OTP reissue remains pending. The current transaction checks the expected session ID and may race a just-verified session. Home delivery uses its separate recovery transaction.
- Studio writes need the authoritative current ring version and stale-write handling. SoundWave requires the approved storage origin and CORS. Preview artwork and dynamic ETA are deferred.
- Verify Claim and Memory records with authorized test accounts and Consultation with the deployed LightRAG provider.

## Verification

- Orders Gallery domain and BFF tests passed under Node 22.17 with `NODE_OPTIONS=--experimental-strip-types` (440 tests). Browser and build results are recorded below.

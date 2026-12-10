# Memora · Phase 05A.1 customer collections

The Phase 03.3 follow-up gives Guest Sync the ivory action and gives identity recovery a return to My Memora. Memory detail keeps its form inputs and read-only context during a transient refresh failure, with mutation controls disabled until a verified refresh. Access revocation still removes the protected content. [Follow-up report](STUDIO_SAVE_AND_RECOVERY_REPORT.md)

## Identity and runtime

The reported Orders message came from the reviewed FE branch for Commerce HTTP 400 plus `primary: null`. Memory’s BFF returned a generic HTTP 502 for most Gateway failures, which hid the same kind of access diagnosis. In the reviewed BE, Google can issue a session even when primary provisioning fails or is deferred for Guest Order Sync. Token refresh does not invoke that provisioning step.

On 10 December 2026 at 16:29 ICT, the live Gateway returned HTTP 401 with code `UNAUTHORIZED` for unauthenticated GET requests to `/api/v1/identities/me`, `/api/v1/orders` and `/api/v1/memory/cards`. Public readiness returned HTTP 200 and IAM `up`. The affected customer’s primary, role, email verification, sync status, authenticated list responses and production IAM revision remain unverified. See the [BE handoff](BE_CUSTOMER_IDENTITY_HANDOFF.md).

| Gateway or BFF result | Customer handling |
| --- | --- |
| Valid unfiltered page 1 with an empty collection | Editorial story and Collection CTA |
| Valid filtered response with no matches | Compact empty result, with filters and recovery action still available |
| Valid out-of-range page | Orders normalizes to the last valid page. My Memories offers a return to page 1. |
| 409 with the exact `GUEST_ORDER_SYNC_REQUIRED` marker | Existing guest-order review and explicit sync, with a validated return destination |
| Exact missing-actor 400 and IAM `primary: null` | Pending sync opens review. A confirmed `NONE` opens account setup recovery. |
| 401 after recovery, 403, or 404 | Sign-in or access state. A denied detail keeps its protected unavailable response. |
| Network, upstream, or invalid success response | Typed failure with a retry where useful. Existing authorized results can stay visible on a transient refresh failure. |

## Design and interaction

- Orders, My Memories and Claims share a 1180 px list shell, responsive gutters, a My Memora breadcrumb and consistent serif headings. Direct Memory and Claim details use narrower workspaces. My Memories is the page and navigation name. Memory Card is the business object.
- True empty states use warm ivory, a left-aligned story and a small contextual line illustration on the right. Mobile stacks the story and illustration. Orders links to Collection and conditionally to guest tracking. My Memories links to Collection and My orders. Its copy describes eligible Fingerprint and SoundWave rings with Digital Memory and activation after receiving the ring.
- Filtered empty, identity setup, guest sync and request errors use compact recovery states. Orders keeps search, status tabs, filters, paging and scroll restoration while browsing filtered or populated results. Complete-history limits still surface as limited search.
- Initial reads and explicit navigation use route-matched skeletons. Retry keeps the error layout mounted, fits the spinner inside the same button and blocks duplicate activation. A background refresh keeps verified results on transient failures and removes protected records when access is denied. My Memories keeps the card detail and active form mounted on transient refresh failures. Account-scope messages clear the prior account view.
- Page navigation uses the existing storefront route feedback. Account route reveal runs for about 280 ms and local state motion uses a maximum offset of 30 ms. A state skips its reveal while the parent route reveal is active. Repeat refreshes with the same state keep the presentation in place. Reduced motion bypasses the reveals.
- The utility footer appears on the scoped account workspaces and uses existing Size guide, Biometric privacy and Privacy requests routes. Biometric terms remain on the existing privacy page. Landing, Collection and About keep their established footer policy.

## Other customer states

| Area | Outcome |
| --- | --- |
| Cart | Existing editorial empty cart and Collection CTA fit the flow. |
| Account Claims | A successful unfiltered first-page empty state links to My orders. Eligibility still belongs to each order. |
| Guest Orders and Claims | Guest Orders uses guest-specific copy after verification. Guest Claims retains its guest access and status-filter recovery. |
| Consultation | Existing chat entry and first-conversation actions fit the current capability and feature flags. |
| Notifications | A successfully loaded empty inbox says “You're all caught up.” |
| Saved records and search | Order-specific recorded sections retain their contextual copy. Order search keeps its search and filters in the no-match state. |

## Screenshots and checks

Screenshots and QA drivers are local artifacts under `coverage/phase05a1/`. The Chromium fixtures are confined to the QA driver and exercise the same UI paths as application data.

| Scenario | Desktop 1440 px | Mobile 390 px |
| --- | --- | --- |
| Orders before | [Desktop](../coverage/phase05a1/before-orders-1440.png) | [Mobile](../coverage/phase05a1/before-orders-390.png) |
| Memory error before | | [Mobile](../coverage/phase05a1/before-memory-390.png) |
| True empty Orders | [Desktop](../coverage/phase05a1/after-empty-orders-1440.png) | [Mobile](../coverage/phase05a1/after-empty-orders-390.png) |
| Filtered empty Orders | [Desktop](../coverage/phase05a1/after-filtered-orders-1440.png) | [Mobile](../coverage/phase05a1/after-filtered-orders-390.png) |
| Missing primary | [Desktop](../coverage/phase05a1/after-identity-1440.png) | [Mobile](../coverage/phase05a1/after-identity-390.png) |
| Guest sync required | [Desktop](../coverage/phase05a1/after-guest-sync-1440.png) | [Mobile](../coverage/phase05a1/after-guest-sync-390.png) |
| Orders error | [Desktop](../coverage/phase05a1/after-error-orders-1440.png) | [Mobile](../coverage/phase05a1/after-error-orders-390.png) |
| True empty My Memories | [Desktop](../coverage/phase05a1/after-empty-memory-1440.png) | [Mobile](../coverage/phase05a1/after-empty-memory-390.png) |
| Memory error | [Desktop](../coverage/phase05a1/after-error-memory-1440.png) | [Mobile](../coverage/phase05a1/after-error-memory-390.png) |
| Pending Orders retry | [Desktop](../coverage/phase05a1/after-retry-orders-1440.png) | [Mobile](../coverage/phase05a1/after-retry-orders-390.png) |
| Pending Memory retry | [Desktop](../coverage/phase05a1/after-retry-memory-1440.png) | [Mobile](../coverage/phase05a1/after-retry-memory-390.png) |
| Loaded Orders | [Desktop](../coverage/phase05a1/after-loaded-orders-1440.png) | [Mobile](../coverage/phase05a1/after-loaded-orders-390.png) |
| Loaded My Memories | [Desktop](../coverage/phase05a1/after-loaded-memory-1440.png) | [Mobile](../coverage/phase05a1/after-loaded-memory-390.png) |

Scoped ESLint, TypeScript, all 519 automated tests, the production Webpack build and `git diff --check` passed. The BFF tests use controlled upstream envelopes and statuses, including wrong-page and contradictory pagination, malformed data, distinct 400/401/403/409/5xx and timeout handling, owner-detail denial, Pending cards and validated guest-sync intent.

Chromium verified delayed skeletons, unchanged button geometry, duplicate-retry prevention, error and successful recovery, pagination, stale data removal after access loss, explicit guest sync with a receipt and return to My Memories, account changes, CTA navigation, and reduced motion. Orders and My Memories fit ten viewport widths between 320 and 1920 px. The Profile regression also passed its read-only, editing, concurrent refresh, security, `next` destination and sign-out scenarios with controlled responses.

## Memory Workspace follow-up

The current gallery displays status, creation date and a ring item UUID. A later workspace phase can use approved Memory Template appearance and a human-readable ring projection if the contract provides one, then present actions by card status. Keep private photos and biometric material out of the default gallery art. The current local selection model still needs separate work for Browser Back/Forward, unsaved edits during navigation, and concurrent background refresh and mutation reconciliation across individual card features.

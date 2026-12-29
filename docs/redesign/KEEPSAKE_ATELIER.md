# Keepsake Atelier

## S3 · Studio interaction recovery

- **Design now** opens the shared device editor directly from the Memory benefit. Select **Design after first deposit** to save timing without overwriting the letter, envelope or visibility preferences. The post-deposit help is a keyboard- and touch-accessible disclosure. Saved letters reopen via **Continue designing**.
- Original Studio resolves only real pending ring edits before starting Memory access. Opening and saving still check the account, selected revision and eligible services. Preset and Product Detail retain their own exact ring and account checks. Confirmed Memory writes use the existing IndexedDB revision. **Save draft** stays in place and explicit exit restores focus and the captured scroll position. The 3D view stays mounted.
- Fingerprint and SoundWave can contribute to one device letter. The preview shows illustrative symbols for the selected visible services. Text remains a physical engraving only. SoundWave audio prepared before deposit stays in the local tab. The authorized post-deposit workflow owns consent, processing and confirmation.
- **Open backend contracts** include a verified device-draft-to-order transfer receipt bound to one physical ring/card, processed multi-signature rendering and independent persisted visibility, envelope publication, early SoundWave source handoff and recipient/WebAR activation. The existing Order Detail permissions and verified-deposit checks remain in force.

Source inspection and diff review only. Owner checks are pending for first-time open, apply/discard/keep editing, deferral and resume, independent visibility, expired and conflicting drafts, and return focus/scroll with 3D camera continuity.

## DM0 · Source audit

Local `dev` and fetched `origin/dev` initially matched `a50e74c1456e32a9fe098c0bea8b045c54f33e3c`. The active branch advanced to `6cab1b42e50d82a4ef1a6cf94c4d6502142b34cf` during implementation. Concurrent storefront changes remain in the worktree. The workspace copy of `mainflows/LATEST` is absent. The audit uses the checked-in MF01 business contract, flow matrix, guardrails, API gaps, runtime decisions and `TEMPLATE.md`. HTML V2 supplies the album composition. The written brief governs the Studio invitation and one-letter envelope selection.

| Capability | Source and decision |
| --- | --- |
| Template availability | `/api/account/memory/templates` forwards the Gateway catalog and validates template receipts. The bundled Memory Kit has 14 layouts. Bundled work absent from the current Gateway list can be inspected locally as a preview. |
| Eligibility | Published Studio persists the ring-level `memoryEnabled` option for eligible catalog Fingerprint or SoundWave packages. Original Design documents target eligibility for FP/SW combinations and has no commercial entitlement writer. |
| Order authorization | Card identity, exact ring item, order and verified P1 evidence are checked by the account BFF. ACTIVE and legacy cards retain their existing policy and card-level restrictions. |
| Poster writes | Existing poster endpoint checks the current card, proof expiry, template version, baseline contents revision and write readback. It persists supported field and slot changes. |
| Photos | Reuse the existing MIME-byte validator, 8 MiB limit, slot geometry, masks, crop transformation, scoped asset reads and private upload flow. |
| Signature | Current Gateway mapping provides one processed Fingerprint or SoundWave and one `signatureVisible` value. The renderer uses the authored template signature box. No purchase or source edits belong in this editor. |
| Envelope | Five locally registered full-artboard layer sets. Manifest owns flap hinge, seal and letter geometry. Existing drawer timeline already handles pocket occlusion and portrait presentation. No published envelope write field exists. |
| Pre-deposit handoff | Commerce sends a per-ring inclusion flag. No pre-deposit Memory source ID, migration receipt or exact draft-to-ring association is published. Local drafts and Order Detail must stay independent until this is available. |
| Sharing and WebAR | Owner activation, recipient grants, signed media scopes, PIN and scan have separate existing entry points. An editor preview cannot perform those actions. |

## Implementation sequence

1. DM1 adds an explicit, optional invitation beside the active Studio ring's existing inclusion control. Preserve the mounted configuration and viewer. Scope device drafts to owner, workspace and ring. Label local saves and transfer limits in the relevant interface.
2. DM2 reuses the authored poster, template transport, edit permissions, photo checks and masked crop renderer within the shared four-step album.
3. DM3 exposes awaiting-source state and supported visibility. Keep unpublished multiple-instance, Text and independent server visibility contracts gated.
4. DM4 uses one live letter and five layered envelope choices. Keep an explicit choice when switching templates.
5. DM5 reuses the manifest-driven opening with compact controls, cancellation and reduced motion.
6. DM6 preserves authoritative Order Detail routing and confirmed-deposit checks. Document the missing association and test that local data cannot attach to another ring.

## Checkpoints

| Phase | Implementation, reuse and verification |
| --- | --- |
| DM1 | `published-ring-designer.tsx`, `public-ring-estimate.tsx`, `published-options.tsx` and `digital-memory-benefit.tsx` add timing to the existing published Personalization controls. `original-design-workspace.tsx` and `private-shape-workbench.tsx` keep the active revision mounted and give eligible concepts a device preview. `studio-keepsake.tsx`, `studio-draft.ts`, `studio-workspace-data.ts` and `studio-memory-draft.ts` bind saves to the signed-in account scope and one exact local design. No artwork enters the Studio workspace JSON. Original Studio production entitlement is pending. |
| DM2 | `account-memory-cards.tsx`, `keepsake-atelier.tsx`, `memory-editor.module.css`, `memory-template-picker.tsx`, `memory-poster-editor.tsx` and `memory-poster.tsx` share the four steps, template gallery and editor. The previous gallery modal was replaced by the album spread. Both sources reuse the existing authored poster, typed fields and masked crop transform. Crop edits have Reset, Cancel and Apply. Studio saves incomplete letters on this device, while Order Detail uses its existing proof and revision. |
| DM3 | `memory-poster-editor.tsx` exposes the existing per-card visibility value independently from physical design. The Memory templates BFF retains an explicit hidden choice when switching letters. Original Studio stores local preferences by stable individual layout ID where present. Gateway returns a single FP/SW artwork. The Order editor can show its pending state or render its authorized source. Persisted instance-level visibility, Text engraving and multiple order signatures remain blocked. The current single-signature box requires authored multiple-signature layouts before release. |
| DM4 | `keepsake-atelier.tsx`, `envelope-registry.ts`, `envelope-scene.tsx` and the shared discovery drawer reuse five real envelope styles and one thumbnail renderer. One current letter sits beside the selected envelope. The chooser applies immediately, keeps manual selection for the editor session and stores it in a device draft when saved. The Order preview labels envelope choice as preview-only. |
| DM5 | `digital-memory-motion.ts` and `keepsake-atelier.tsx` reuse the manifest hinge, pocket occlusion and portrait presentation. The click score supports close, replay and skip with interruption cleanup. Preview emits no purchase, activation or publication request. |
| DM6 | `account-order-overview.tsx`, `account-orders.ts` and the existing Orders BFF keep exact ring and card identities. Where the ring detail explicitly reports a template, Order Detail can label the card as a design to continue. The card editor still checks lock, ownership and deposit through the existing BFF. Server draft transfer is pending an authoritative association and receipt. A local draft never becomes an order draft automatically. |

Device drafts expire after seven days. They are intentionally scoped to the owning account, local design and current browser. Media files stay in IndexedDB with the device draft and uploads still require the authorized owner route after deposit. Changing the thumbnail or playing the opening does not change what has been shared.

## Verification

- TypeScript, focused ESLint and [720 domain tests](../../coverage/keepsake-atelier/domain.log) passed. The isolated [Webpack production build](../../coverage/keepsake-atelier/production-build.log) compiled and generated all 107 pages.
- Edge verified the template gallery, touch scroll, upload and actual-slot crop, compatible draft changes, expired-session recovery, rejected-save retry, single-signature visibility receipt, all five envelope openings and reduced motion. A controlled Original Studio account verified that Save Draft preserved the same URL, 3D canvas, ring configuration and independent visibility preferences.
- The published Preset Studio SoundWave ring test verified that opting in leaves the editor closed and that deferring retains inclusion without any Cart, Order or Memory write. [Preset timing](../../coverage/keepsake-atelier/preset-deferred-1440.png)
- [Desktop album](../../coverage/keepsake-atelier/order-album-1440.png) · [Crop](../../coverage/keepsake-atelier/order-crop-1440.png) · [Desktop stationery](../../coverage/keepsake-atelier/order-stationery-1440.png) · [Mobile stationery](../../coverage/keepsake-atelier/order-stationery-390.png) · [Original Studio preview](../../coverage/keepsake-atelier/studio-preview-1440.png). Responsive checks covered 1920×1080, 1440×900, 1366×768, 768×1024, 390×844 and 320×568.
- Local Studio route recovery was checked on port 5176 after regenerating Next's development output. Edge verified the Gateway CTA, the reported deep link and the guest sign-in return destination. [Original Studio entry](../../coverage/keepsake-atelier/studio-route-recovery-1440.png)
- Live deposit, draft transfer, recipient scan and multiple approved signatures were outside the fixture run. The published backend fields and authorized recipient routes remain the release boundary.

## DM0/DM1 follow-up and Product Detail

The follow-up was based on `dev` at `ae18ef143d079a365607762f81e36c99d637e74b`. The requested `mainflows/LATEST/README.md` was unavailable in the workspace. The checked-in MF01 rules and runtime decisions, [current state](../CURRENT_STATE.md), [API contract gaps](../mf01/API_CONTRACT_GAPS.md), the current account and cart BFF routes, and the sibling backend at `c781bd87` supplied the evidence available for this pass. Any unpublished revisions to the flow documents remain unverified.

| Capability | Status and authority |
| --- | --- |
| Include Memory and WebAR on a preset ring | Backend-supported per-ring `memoryEnabled` for a catalog Fingerprint or SoundWave package. No engraving removes commercial inclusion. The timing and letter remain optional. |
| Order Detail Memory editing | Existing production BFF supports exact card/ring/order authorization, confirmed first deposit and card edit permissions. It owns template, poster content, private media and revision validation. |
| Preset and original pre-deposit letters | Device-only. An account-verified Studio owner scopes IndexedDB records. Preset PDP uses a UUID allocated on explicit action and kept in that product history entry. Reload and a matching sign-in return recover that identity. Independent product entries receive independent IDs. Checkout edit uses the exact authorized cart draft ID in its own namespace and checks the current revision before editing or saving. Existing Studio records retain their storage keys. |
| Original Studio benefit | Local concept preview. The preview can show eligible individual engraving preferences without declaring a commercial entitlement. |
| Gallery and envelopes | Backend availability governs Order Detail template selection. Older or bundled layouts absent from the catalog are labeled preview-only. The existing five layered envelopes, sealed/open comparison and opening preview reuse manifest geometry. A device save can retain the envelope. Order envelope persistence has no backend field. |
| Engraving visibility | One shareable signature and one visibility flag are supported by the existing order contract. Separate processed FP/SW instances, independently persisted visibility, and text signatures still require backend contracts and authored layouts. |
| Transfer from pre-deposit draft to an order | Missing. A future receipt must bind the verified owner, source draft ID, exact cart draft and exact resulting ring item/card. No association is inferred from the product ID or inclusion flag. Until a receipt exists, reopen the local draft on the originating device and use Order Detail to design the order’s Memory after deposit. |

Product Detail previously exposed discovery and inclusion without an editor entry. On localhost, the default development route also opened the engraving simulation. The normal Product Detail URL now shows catalog options, and `engravingDemo=1` still opens the development preview. The same `StudioKeepsake` presents timing and opens `MemoryPosterEditor` directly from the eligible Personalization area. The Product Detail adapter preserves the current route and configuration. Memory-only edits do not change physical engraving, trigger a price lookup, create a cart item or invoke activation. The modal pauses viewer rotation and restores the opening action and scroll position.

The earlier Save and leave implementation retained a mutable destination across failed saves. The editor now returns the outcome of the specific save. Only the corresponding verified success can consume the navigation intent. Failed or conflicting saves keep the current contents and surface retry feedback.

### Changed files

- Product Detail and checkout adapter: `app/(marketing)/collection/[id]/[productId]/page.tsx`, `product-detail-page.tsx`, `product-keepsake-entry.tsx`, `digital-memory-benefit.tsx`, `use-preset-checkout-edit.ts`.
- Shared entry, owner verification and Studio wiring: `studio-keepsake.tsx`, `studio-memory-draft.ts`, `use-studio-owner.ts`, `public-ring-estimate.tsx`, `published-options.tsx`, `published-ring-designer.tsx`, `original-design-workspace.tsx`.
- Shared album and order editor: `account-memory-cards.tsx`, `keepsake-atelier.tsx`, `memory-poster-editor.tsx`, `memory-poster.tsx`, `memory-editor.module.css`.
- Existing envelope assets and score adapters: `envelope-registry.ts`, `digital-memory-motion.ts`.
- Regression verification: `studio-memory-draft.test.mjs`, `memory-template.spec.ts`.

### Follow-up verification evidence

- [Domain tests](../../coverage/keepsake-atelier/dm2-domain.log) cover ring/owner/source isolation, supported packages, poster permissions and private photo writes. All 25 passed.
- Scoped ESLint and final TypeScript passed both in the verification snapshot and on `dev`. Restarting the local development server regenerated a malformed route validator under `.next/dev`. The published Product Detail then returned HTTP 200 with the Keepsake entry.
- The isolated [Webpack build](../../coverage/keepsake-atelier/dm2-production-build.log) compiled, passed its TypeScript stage and completed page generation. The isolated snapshot preceded the final opt-in control and layout adjustments.
- Product Detail captures compare the original localhost entry with the revised catalog entry. [Before desktop](../../coverage/keepsake-atelier/pdp-before-1440.png) · [After desktop](../../coverage/keepsake-atelier/pdp-after-1440.png) · [Before mobile](../../coverage/keepsake-atelier/pdp-before-390.png) · [After mobile](../../coverage/keepsake-atelier/pdp-after-390.png).
- [PDP editor desktop](../../coverage/keepsake-atelier/pdp-editor-1440.png) · [PDP editor mobile](../../coverage/keepsake-atelier/pdp-editor-390x660.png) · [Letter and envelope at short desktop height](../../coverage/keepsake-atelier/dm2-order-stationery-1280x640.png) · [Letter and envelope on mobile](../../coverage/keepsake-atelier/dm2-order-stationery-390x844.png).
- [Final PDP and Preset Studio browser checks](../../coverage/keepsake-atelier/dm2-browser-final-scope.log) passed. [Separate reruns](../../coverage/keepsake-atelier/dm2-playwright-current.log) verified the gallery, all five envelopes, exact checkout ring revision, Buy Now with undecided timing and Add to bag after deferral. The earlier failed PDP assertion in that log was rerun after the invitation received an explicit hidden state.
- Account, poster and cart browser responses were synthetic. The PDP server still reads live catalog availability. Catalog outages and one local server interruption affected the [initial browser run](../../coverage/keepsake-atelier/dm2-playwright.log). Live payment, order-level device-draft transfer and recipient WebAR scanning were unverified.

## DM2.1 · Editor interaction

The work started from `dev` at `ae18ef1` with existing uncommitted DM2 and storefront changes. Product Detail, Preset Studio and Original Studio use the existing device-draft adapter. Order Detail still uses the authorized poster endpoint and its exact template/version/content revision, with the existing single-signature receipt. The `mainflows/LATEST` copy was unavailable. Existing MF01 rules, Memory documentation and the checked-in BFF define the verified boundary.

- **Save draft** stays in place. Device persistence uses the last confirmed IndexedDB revision and updates the baseline for the active template version, text, photo crops, envelope and eligible visibility preferences. Legacy drafts open at Personalize. Current drafts retain the last saved step and tab. A conflict leaves the draft open and requires reviewing the current device record before overwriting.
- **Next** retains edits without a write. **Save & return** and **Save & leave** act only after their own successful save. Order saves continue to use the existing server readback and never write device-only envelope or resume metadata. The original entry retains focus and scroll when the device dialog closes.
- The shared action area uses the customer Button. The gallery reuses Radix Select, the live view uses Radix Tabs with a single sliding indicator, and both engraving presentations use the shared Checkbox while keeping their separate persistence. A photo replacement is scoped to that slot. Invalid replacements retain the previous photo, and crop cancellation restores focus to the triggering action.
- The four-step journey retains its editorial heading, current step and completed states. Directional content transitions, subtle tab movement and lighter Sealed/Open controls leave the existing manifest and GSAP opening score intact. Thin themed native scrollbars preserve touch and keyboard scrolling.

Files for this checkpoint are `components/account/{studio-keepsake,memory-poster-editor,keepsake-atelier,memory-template-picker,memory-poster,account-memory-cards}.tsx`, `components/account/memory-editor.module.css`, `lib/studio-memory-draft.ts`, `lib/studio-memory-draft.test.mjs` and `tests/memory-template.spec.ts`.

The backend still needs an exact pre-deposit-to-order receipt, persisted envelope fields and authorized independent FP and SW artworks. Text is a physical engraving and is excluded from Digital Memory signatures. Original Studio preferences are local previews. Current order editing uses the existing single FP/SW signature and visibility flag.

The viewport follow-up removes repeated intro copy, keeps the device-storage notice, and gives the modal gallery a bounded album area with its actions in a dedicated row. Keepsake scrollbars use the champagne thumb without arrow buttons. Browser tests and new captures were skipped for this follow-up at the user's request.

## R0 · State reliability

- The pre-deposit editor autosaves after 600 ms of inactivity. A single write runs per open editor. IndexedDB verifies the expected revision inside the write transaction, and the editor moves its saved baseline only after completion. Writes include the exact template version, letter text, photo files and crops, envelope, signature visibility, step and tab. Long in-progress text stays in the private draft. Existing fit and length checks still gate the preview steps.
- **Save draft** stays in the editor and displays a brief confirmation after the write succeeds. Controlled exit waits for an in-flight write and saves newer edits before leaving. Following a failure, the editor retains current edits and offers retry, continued editing or an explicit exit without the latest changes. Page lifecycle saves are best effort. The browser may interrupt them.
- IndexedDB distinguishes conflicting revisions, unreadable records, validation problems, access failures and storage failures without logging content. Corrupt or incompatible records are preserved. IndexedDB continues to store photos. Studio JSON continues to hold only configuration and supported references.
- Original and Preset Studio retain their 420 ms device autosave. Original uses the latest confirmed snapshot for optimistic conflict checks. Preset binds a Keepsake to the latest ring configuration after account verification. Studio localStorage checks detect already-observed changes across tabs without an atomic compare-and-write guarantee. Pending placements keep their existing Apply and Discard flow. Cart edits keep their existing commercial confirmation.
- The shared eligibility check recognizes Fingerprint and SoundWave independently. No engraving and Text alone are ineligible. Opting into both allows independent visibility in a local letter. Visibility does not mutate the physical ring. An owner-only placement preview and the artwork delivered with a Memory card retain distinct states.
- Memory eligibility and the decision to start a Memory before or after Deposit 1 remain separate from payment and publication. This timing applies to the Memory only. SW is final upon successful Studio attachment, with no post-deposit audio task. Order Detail continues to bind exact ring, card and order identities and enforce existing permission and production-lock rules. The current order contract exposes one FP/SW signature and one visibility flag. Exact device-draft transfer, production multisignature visibility, envelope publication and early SoundWave uploads still need authorized backend contracts. The existing post-deposit SoundWave flow remains available.

R0 was reviewed at source level. The reported device-write failure was not reproduced. No test suite, lint, build, browser automation or captures were run for R0.

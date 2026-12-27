# MF01 customer journey completion

Hardening on `dev` extends stabilization commit `4035f12`. The brief reviewed `a0026a4`. The adjacent backend remains at `c781bd87`, and `mainflows/LATEST` was unavailable. This record supersedes the CTA and retention details in the [previous completion audit](CUSTOMER_WEB_COMPLETION_AUDIT.md).

## Studio and My Designs

- Published Preset and Original Studio use verified account entry. Catalog browsing, the gated demo and authorized guest Cart editing keep their existing routes. Preset continuation validates the owner’s local key, template and Design ID, and carries the validated `design` and `fresh` intent through sign-in, including the same-tab reference used for large handoffs. Explicit separate Preset designs use a new UUID. Resuming a previous handoff reopens its existing key.
- Ordinary autosave preserves crash recovery. Explicit **Save design** stamps the same stored record and keeps it beyond the seven-day recovery window. Legacy records without a save marker continue to recover under the existing window. Creation and save timestamps are retained during later autosaves. Device storage can still be cleared by the browser or the customer. Existing Cart revision and unknown-result checkpoints stay separate.
- **Save brief** marks the existing Original record as explicitly saved, even before generation. Older briefs with the existing `localBriefSaved` marker inherit their saved status. **Save draft & leave** and **Save draft and start new** mark intentional saves before navigating. Cart Edit retains its cart-scoped recovery. Ordinary navigation and cart checkpoints do not create portfolio entries. Original checks the exact stored record before writing, so deletion or replacement in another tab blocks stale writes.
- Successful device saves offer **View My Designs**. Gateway, Account, Studio and the storefront menu open that same library. Cards distinguish source, current design type and retention. They use the configured Preset render where available or a labeled placeholder. View and Delete stay in the item menu. Requests and Quoted explain the unavailable capability. The device library restores the selected filter and the saved list position when returning from a design in the same tab. An explicitly saved Preset can retain its configuration after a bag receipt and recover it separately if the cart item is gone. Legacy pointers with no saved configuration still depend on the cart item.
- **Back** uses the supplied destination. Original library links preserve the allowlisted My Designs entry through sign-in. A deleted or unavailable library draft opens a recovery screen. Direct Studio entry has a Studio Gateway fallback. Preset Product Detail and Cart Edit retain their existing destination contracts.
- The shared pending-edit dialog resolves registered changes in order. Apply appears only when the current edit can be committed. Invalid edits explain the blocking reason and prioritize Keep editing. Escape and dismissal keep input and restore focus. Discard only restores the current editor. The closing dialog keeps its action layout through exit. Save and commerce continuations read the latest workspace after resolution. Live checkout still requires a current quote and reconfirmation after price changes.

## Review destinations

| Design | Primary | Secondary | Behavior |
| --- | --- | --- | --- |
| Eligible published Preset | Add to bag | Checkout | Uses the existing catalog revalidation, cart receipt and checkout selection. |
| Preset with Text that the current commerce payload cannot carry | Edit personalization | Save draft | Text remains in the local Preset. Checkout is blocked until the customer chooses a configuration the live contract supports. |
| Confirmed Custom direction from Preset | Save design | Edit design | The customer explicitly accepts the conversion. The local workspace retains the originating template, known variant, selected options and change notes. |
| Original Custom with enough details for assessment | Save design | Edit design | Shape, measurements and placements remain design evidence. A jeweler determines feasibility. |
| Incomplete configuration or Custom brief | Continue editing or contextual repair | Save draft | Incompleteness does not block saving meaningful work. |

Quotation availability is explained once in the ready Custom footer. The existing quote action contract can support **Request a quote** with **Save design** when an authority is connected. A future successful submission must carry a validated receipt for the exact owned revision and supply a continuation for detail routing and library refresh. Unknown results block retries while the current action is open. Production activation still requires durable reconciliation and idempotency across reload, authoritative listing and a revision lifecycle.

Presets remain on the catalog path for supported configuration changes and temporary price or inventory failures. Studio now also accepts a separately confirmed request outside listed material, size, gemstone or engraving capabilities. This saves the requested change and available source references for assessment. It does not infer availability, fit or manufacturability from the customer's description. Returning to Preset moves those requests to retained notes and leaves catalog choices selected. Older size and material notes without explicit conversion evidence keep their original classification.

Legacy Checkout says **Place order**, or **Accept new price & place order** when applicable. The payable deposit is reviewed after order creation and payment is confirmed on a separate step for the same order. The pre-order deposit and remaining balance contract required by MF01 is still missing.

## Verified contract blockers

| Area | Web and backend evidence | Required before enabling | Customer fallback |
| --- | --- | --- | --- |
| Durable account design library and revisions | Device records are owner-scoped. Gateway design-draft routes support the existing commerce drafts. No verified contract binds both Studio origins, a private editable revision and the published source snapshot in a common library. | Owned list, immutable revisions, concurrent updates, accessible asset references and an authorized link to orders. | Continue, view and delete device-local drafts. |
| Custom request and Jeweler assessment | `server/custom-dossier.ts` has no authority provider. Gateway post-order Final Quote is downstream of order creation. | Submit the exact owned revision, permit description-only requests where approved, assign and return Jeweler assessment, preserve source and technical issues. Keep exact text, service, placement and preview references under the approved privacy contract. | Save the design locally. |
| Manager quotation, revisions, acceptance and direct Custom checkout | Local validation and an isolated development fixture cover representative transitions. Neither supplies real customer requests, quotes or entitlement. | Issued price lines, revision, expiry, renewal, decline, exact acceptance, direct checkout entitlement and an authoritative order receipt. | Review stays in Studio. Custom designs never enter the standard bag path. |
| Catalog and surface capabilities | Catalog validates variant, supported size and existing gemstone slots. Original has revision-bound preview placements and collision rules. | Verified physical scale, compatible regions and catalog version for supplemental stones, profiles, finishes and engraving zones/fonts. | Preserve requested dimensions and preferences locally and explain any blocked catalog purchase. |
| Multiple personalization services and early SoundWave | Original supports independent selections. Published commerce still carries one package. Studio displays a sample waveform and defers customer recording. Authorized Order Detail remains the intake path. | Versioned service array, approved compatibility, durable consent, text version and reuse of unchanged authorized sources in MF02. Confirm whether local audio preview is permitted before Deposit 1 before exposing that capability. Official source collection also needs its own authority and consent. | Keep Text locally, use the supported catalog package or defer audio, and collect the authoritative recording through the authorized order. |
| Fingerprint capture store | Studio uses sample and placement preferences. Protected capture endpoints require staff permission. The inspected order-create payload does not accept an independent eligible capture store or store-specific acknowledgement. | Supported store availability and a binding separate from fulfillment, acknowledged terms, verified deposit, order/ring and consent. No appointment is needed. | Explain in-store capture after the first deposit. The existing checkout keeps fulfillment selection separate from source intake. |
| Fulfillment and Deposit 1 | Existing Cart and Checkout use current review, validated delivery address, order receipt and matching payment attempt. The inspected backend has a 30% legacy path in `create-order.use-case.ts` and `ordering-state.ts`. MF01 and MF03 differ on whether delivery is included in the 50% basis. | Confirm the release policy and authoritative payable amount, fee, policy version, readiness and rounding. Preserve receipt reconciliation for the exact order/amount and payment attempt. | Live screens use the payable deposit reported on the order. The labeled 50% Lunar simulation remains isolated from live commerce. |
| Locked order and MF02 | Standard checkout binds selected draft IDs and revisions to returned order items. Existing Order Detail and payment flows use the same server order and matching payment confirmation. | Extend the locked snapshot with the new Custom quotation and revision bindings, source-blank references, multiple source statuses, capture store, applicable policy and authorized draft-to-order Memory association. | Continue the existing verified order through Order Detail. Local drafts and Memory previews stay independent. |

## Owner checks

1. From a public product, open Studio while signed out. Sign in and confirm the intended template, Design ID and selected fields. Create a separate design from that same template. Save both, reload and open each from My Designs. Check an account switch and verify the two records remain independent.
2. In each Studio, change a size, gemstone or engraving and select another step or **Save design**. Exercise Apply, Keep editing and Discard with valid and invalid inputs. Apply should use the new values, Keep editing should retain the field, and Discard should leave other steps untouched. Verify the 3D preview and tab context stay in place.
3. Review an eligible Preset. Verify **Add to bag** is primary and **Checkout** is secondary. Add confirmed Text and verify it stays with the Preset and checkout explains the limitation. Enter a shape change and accept or cancel conversion. Save an Original design and confirm its Review stays on the Custom branch.
4. Open SoundWave and verify Studio offers a sample and defers recording. Verify that Fingerprint only offers the sample and placement. Verify authorized intake separately with a verified order.
5. With authorized order test data, review a price or stock change, an awaiting-deposit order, and a pending or failed payment before confirmation. Follow the same order to Order Detail and verify that only the matching payment receipt advances its state.

## Changed code

| Area | Files |
| --- | --- |
| Preset entry and exact continuation | `app/(marketing)/design/[productId]/page.tsx`, `lib/catalog/preset-studio-handoff.ts`, `lib/catalog/preset-studio-session.ts` |
| Device drafts, recovery and library | `lib/catalog/studio-draft.ts`, `lib/catalog/original-design-draft.ts`, `components/shop/designer/use-studio-recovery.ts`, `components/shop/designer/studio-workspace-data.ts`, `components/shop/designer/editorial/studio-save.tsx`, `components/account/my-designs.tsx` |
| Configuration guard, conversion and Review | `components/shop/designer/editorial/studio-pending-edit.tsx`, `components/shop/designer/editorial/studio-review.tsx`, `components/shop/designer/atelier-conversation.tsx`, `components/shop/designer/published-ring-designer.tsx`, `components/shop/designer/original-design-workspace.tsx` |
| Personalization | `components/shop/designer/panels/published-options.tsx`, `components/collection/product/signature-atelier.tsx`, `components/collection/product/signature-demo-audio.tsx` |
| Deposit display | `lib/catalog/cart-checkout-quote.ts`, `components/cart/cart-place-order.tsx`, `components/cart/checkout-summary.tsx`, `components/collection/product/product-detail-page.tsx` |
| Existing type errors | `components/account/account-consultation.tsx` fixes the suggestion pair type. `lib/guest-session-client.ts` keeps the local queue as `Promise<void>` while preserving the returned cart session. |
| Existing regression suites | `lib/studio-draft.test.mjs`, `lib/original-design-draft.test.mjs`, `lib/preset-studio-handoff.test.mjs`, `lib/cart-checkout-quote.test.mjs`, `lib/checkout-preview-pricing.test.mjs` |

## Stabilization file groups

- Retention and exact entry: `original-design-workspace.tsx`, `published-ring-designer.tsx`, `atelier-shell.tsx`, original and preset design route pages, and `lib/account-destination.ts`.
- Review and pending editor scopes: `studio-review.tsx`, `studio-pending-edit.tsx`, `private-shape-workbench.tsx`, and `public-ring-estimate.tsx`.
- Conversion and device library: `lib/catalog/atelier-creative-state.ts`, `my-designs.tsx`, and `gateway-drafts.tsx`.
- Legacy order action and terms: `cart-place-order.tsx`. The dossier adapter remains unconnected and the existing DTO excludes raw Text and protected artwork. Before submission, define secure versioned Text, font, zone and service/source preference references. Independent Fingerprint capture store and acknowledgment still require verified store and order bindings.

## Stabilization verification

- Next.js production build and TypeScript passed. The same two Turbopack file-tracing warnings appeared in the WebAR demo and Studio generation configuration. Scoped ESLint passed. The seven focused suites passed 48 checks.
- With a local test account in Chromium, an Original brief saved without a GLB retained its explicit save marker and opened again from My Designs. The library and overflow menu were checked at 1440, 820, 390 and 320 px. The Studio Back link pointed to My Designs.
- With the published Bar Ring and a local test account, Chromium verified disabled Apply for an invalid size, Keep editing with restored input focus, Discard, explicit size-based Custom conversion, Save design as the available Review action, and the confirmed return to Preset.
- Protected source intake, official quotation, capture-store selection, live order creation and live payment remain unverified in this phase.

## Hardening files and checks

- Retention and guard: `original-design-workspace.tsx`, `published-ring-designer.tsx`, `atelier-shell.tsx`, `studio-pending-edit.tsx` and `lib/catalog/original-design-draft.ts`.
- Review and library: `studio-review.tsx`, `my-designs.tsx` and `navbar.tsx`. Custom authority remains unavailable. Checkout retains its existing separation between placing the order and confirming the authoritative deposit.
- Personalization: `engraving-controls.tsx`, `signature-demo-audio.tsx`, `original-signature-atelier.tsx`, `panels/published-options.tsx` and `use-soundwave-recorder.ts`.
- Production build, scoped ESLint, TypeScript and 49 checks across seven existing test suites passed. The initial build could not reach Google Fonts. The retry succeeded with the two existing file-tracing warnings.
- Chromium verified manual brief saving, stale-tab deletion protection, My Designs and eligible Preset Review at 1440, 1280, 768, 390 and 320 px, invalid Apply and Escape focus, valid Apply-and-save, the global menu link and sample-only SoundWave. The Preset Review check used a read-only catalog estimate. Live orders, payment and the full Studio gesture matrix were outside these checks.

## Prior verification (baseline)

- Production build and TypeScript passed on Next.js 16.1.6. Turbopack reported two existing dynamic file-tracing warnings in the WebAR demo and Studio generation configuration.
- ESLint passed for modified TypeScript and TSX files. The five existing focused suites passed 32 checks under Node 22 with TypeScript stripping enabled.
- Local Chromium with an intercepted test account verified draft retention, ownership isolation, read-only details and the My Designs layout at 1440, 390 and 320 px. The Original Studio check verified exact resume, disabled invalid Apply, Keep editing, and applying a valid ring size as part of the same save. The Preset sign-in gate preserved the exact Design ID and fresh intent for the published Bar Ring. The Bar Ring Review with a saved Text engraving showed the Preset edit/save actions without a quotation action, both from the direct route and the Aurelia handoff.
- Live quotation, purchase, protected audio intake and payment remain outside the verified browser results. No screenshots or videos were recorded.

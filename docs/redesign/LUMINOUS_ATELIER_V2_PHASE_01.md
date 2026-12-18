# Luminous Atelier V2 · Phase 01

The baseline is `dev` at `ad1bc7a` with the Phase 3 Studio work already staged locally. The approved HTML informed the two-region composition, Navy canvas, light editing panel and location of the Design Brief. The implementation uses MEMORA components, local fonts, published imagery and the existing ring renderer.

## Routes and state

| Entry | Design identity | Initial mode |
| --- | --- | --- |
| Product Detail · Make it truly yours | `/design/[productId]?preset=1` validates the incoming product and variant against its published collection. | Customize |
| Contextual links | The same preset route carries the supported tool or creative intent. | Configure for catalog tools, Customize for creative topics |
| Studio entry | `/design` links to Collections, a new design and the account's original designs saved on the device. | Entry screen |
| Create from scratch | `/design/new` allocates a UUID and redirects to `/design/new/[designId]`. The destination is validated before sign-in. | Customize |
| Edit cart design | The existing `/design/edit/[draftId]` route retains its exact revision and ownership checks. | Configure |

Configure and Customize are modes on a single design. Changing mode preserves the ring configuration, camera and the creative draft. Starting a new design from Studio keeps any current changes on the device and opens a separately identified original draft. The original workspace has no catalog template, cart quote or purchase action. Original drafts follow the existing Studio device-storage lifetime and account scoping.

Preset media references use the catalog's own gallery URLs. A custom note remains in local draft state and renders alongside the last valid catalog estimate. A separate custom quotation would be required for those changes. The existing purchase flow continues for the catalog configuration when the creative note is empty. No creative text is passed to the estimate, cart or checkout APIs.

## Implementation ownership

| Files | Responsibility |
| --- | --- |
| `components/shop/designer/atelier-shell.tsx` | Shared header, identity, keyboard-accessible modes, responsive two-region layout and loading surface |
| `components/shop/designer/atelier-creative.tsx` | Locked references, private prompt composer, creative topics, brief summary and empty canvas |
| `components/shop/designer/original-design-workspace.tsx`, `app/(marketing)/design/new/`, `app/(marketing)/design/page.tsx` | Independent original route, preferences, account-scoped recovery, entry and new design actions |
| `components/shop/designer/published-ring-designer.tsx`, `components/collection/public-ring-estimate.tsx` | Existing catalog, estimate, draft and mutation owners, with separate creative state and direct field navigation |
| `components/shop/designer/editorial/studio-product-stage.tsx`, `studio-layout.tsx`, `studio-review.tsx`, `studio-save.tsx` | Shared renderer and calibrated fitting surface, review, price presentation and recovery dialogs |
| `components/collection/product/on-hand-stage.module.css` | Optional Studio positioning for the portrait selector and recovery notice, using the existing fitting component |
| `lib/catalog/atelier-brief.ts`, `original-design-draft.ts`, `studio-draft.ts` | Validated local draft fields, identity and expiration |
| `lib/catalog/preset-studio-handoff.ts`, `preset-studio-session.ts`, `studio-handoff-review.ts`, `lib/account-destination.ts`, `lib/storefront-routes.ts` | Exact preset handoff, substitutions and account return validation |
| `app/(marketing)/design/[productId]/page.tsx`, `components/collection/product/custom-design-access.tsx`, `product-detail-page.tsx`, `components/ui/storefront-route-loading.tsx` | Route composition, verified gallery data and context-sensitive entry and loading |

On Hand and On Model use the existing calibration, published model and shared fitting component for compatible catalog configurations. Fitting shows the selected metal and gemstones, and 3D View shows the engraving artwork. Dynamic ring swatches, projection and skin-tone rendering use the existing runtime styles.

## Evidence

- The pre-V2 preset workspace is recorded at [desktop](../../coverage/luminous-atelier/after-1440.png) and [mobile](../../coverage/luminous-atelier/after-390.png). The independent original workspace is new. The supplied prototype is recorded for comparison at [preset](../../coverage/luminous-atelier-v2/reference-preset-1440.png) and [original](../../coverage/luminous-atelier-v2/reference-original-1440.png).
- V2 preset captures show [Customize on desktop](../../coverage/luminous-atelier-v2/preset-1440.png), [Configure on desktop](../../coverage/luminous-atelier-v2/configure-1440.png), [tablet](../../coverage/luminous-atelier-v2/preset-768.png), [Customize on mobile](../../coverage/luminous-atelier-v2/preset-390.png) and [Configure on mobile](../../coverage/luminous-atelier-v2/configure-390.png). Original workspace captures show [desktop](../../coverage/luminous-atelier-v2/original-1440.png), [tablet](../../coverage/luminous-atelier-v2/original-768.png) and [mobile](../../coverage/luminous-atelier-v2/original-390.png).
- Edge rendered both origins at 320 × 640, 390 × 844, 768 × 1024, 1024 × 768, 1280 × 720, 1440 × 900 and 1920 × 1080. Each run checked page width with reduced motion. The two narrow runs also interacted with the original-design prompt using touch emulation. The published catalog supplied product identity and gallery data. Local fixtures supplied the browser session, price response and matching published GLB bytes. [Responsive results](../../coverage/luminous-atelier-v2/screens-results.json)
- Edge checked the original-design sign-in return, Arrow and End tab navigation, preserving the current draft while starting another design, reopening it from Studio entry and restoring it after refresh. A signed-out visitor could open the catalog configuration and was asked to sign in from Customize. The fitting pilot showed both calibrated views, allowed switching portrait models without overlapping the viewer controls and retained the same 3D canvas across fitting and resize. [Interaction results](../../coverage/luminous-atelier-v2/interactive-results.json) · [Guest access](../../coverage/luminous-atelier-v2/guest.log) · [On Hand](../../coverage/luminous-atelier-v2/on-hand-1440.png) · [On Model](../../coverage/luminous-atelier-v2/on-model-1440.png)
- The Product Detail browser run exercised Make it truly yours with a confirmed size, entry with no size, the Text engraving contextual destination, preservation of the canvas and draft on mode changes, and the return to the exact product. It also reopened both preset and original drafts after reload and verified that a new original design received its own identity. [Journey results](../../coverage/luminous-atelier-v2/browser-results.json)
- The Node 22 suite ran with `NODE_OPTIONS=--experimental-strip-types --disable-warning=ExperimentalWarning` and `npm.cmd test`. All 604 tests passed. A focused rerun of 14 tests verified the final original-design proxy allowlist, auth destination and existing preset handoff. [Full suite](../../coverage/luminous-atelier-v2/unit-tests.log)
- The authenticated Studio browser regression used fixture cart and estimate responses with the live public catalog. Repeated Add to bag activation produced one write with the selected size, package and estimate. An out-of-stock review kept the customer in Studio. A valid recheck reached Checkout with the matching saved draft and no second cart write. The test stopped before placing an order. [Commerce result](../../coverage/luminous-atelier/studio-purchase-results.json) · [Checkout](../../coverage/luminous-atelier/studio-checkout.png)

## Phase 02 preparation

The design identity, creative brief and configuration are distinct typed inputs. Phase 02 can consolidate the supported preferences and draft state under a canonical design contract before introducing a conversation API. That contract needs authorized reference upload and server-bound preset identity before sending any reference. Generating geometry, editing manufactured shapes, revision history and accepting a custom quote depend on later verified capabilities.

Browser verification used fixture account and commerce responses. Public catalog reads were intermittent during verification and some page loads required retries. The automated suite exercised existing Fingerprint and SoundWave rules. A signed-in end-to-end post-order browser run requires an authorized owner fixture with the appropriate order and personalization state.

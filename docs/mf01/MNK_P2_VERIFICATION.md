# P1 hardening and P2 Artisan Workbench

## Baseline inventory

The comparison bases are MEMORA dev at `00f807d` and [MNK main at 7624f6b](https://github.com/MaiNhanKiet/studio/tree/7624f6b9a87163eb4c80c36086ad7209feb02390). The [field map](MNK_FIELD_TO_UI_MAPPING.md) traces exact source names and the [MF01 contract](BUSINESS_CONTRACT.md) governs runtime authority.

| Area | Runtime before P2 | Implementation boundary |
|---|---|---|
| Dialogue and generation | Workspace invoked the deterministic guide directly. Meshy development adapter held the original attempt ID and distinguished text from reference reconstruction. | Put guidance behind the provider port. Preserve reviewed input, local fallback, one ledger and the existing provider gates. |
| Material and finish | Three local swatches, optional legacy catalog reference, and temporary override only when a reference exists. New revisions copied projected color rather than catalog identity. | Preserve the exact material and finish as pending on the new revision. Use a labeled Original sample library until B01 verifies combinations. |
| Stones | Three hardcoded workbench tuples combined stone type and cut. Dimensions were constant and moving recovered by label. | Independent stone identity, cut, dimensions and setting. Use the existing validator and renderer. |
| Placement | One shared surface with ray hits, anchors, pairing, capacity, and review warnings. Snap followed the inverse of symmetry. Flush was blocked. | Independent snap/symmetry, inspect and edit exact records, atomic pairs, highlight, remove and Undo. Flush remains a sample preference until its seat and fit are verified. |
| Size and review | Existing MEMORA ruler and chart, local concept save and fixture-only calibrated try-on. | Keep chart size independent of model geometry. Save incomplete concepts as local drafts. |
| Commercial and technical | Preset uses its published catalog contracts. Custom requirements and restricted tools remain contract-gated. | Preserve Preset routes, fitting, Personalization, and authenticated technical/commercial boundaries. |

## Implementation and reuse

- Shape design reuses the creative conversation, review form, fixture ledger, Meshy development adapter, and preparation reveal. `original-shape-guidance.ts` projects local deterministic results into the typed question and prompt contract. The async provider fixture tests turn identity and cancellation. The official semantic provider is currently unavailable.
- Material and gemstones share `ArtisanMaterialLibrary`, `ArtisanGemSpecification` and the studio option controls. `artisan-options.ts` is the versioned sample source for visual measurements, types, finishes and colors. Original Studio opens existing catalog-backed reference records and retains their exact IDs across a new revision with compatibility pending.
- The workbench keeps `StudioRingCanvas`, `CustomGemstoneLayer`, the owner-scoped Original draft, `StudioProgress`, existing fitting views and the Pavilion layout. It reuses `planPlacement`, `evaluatePlacement`, `revalidatePlacements`, `validateSurfaceFootprint` and `undoSurfaceEdit`. Pair shape/setting changes reuse both exact anchors and validate both before commit.
- `OriginalRingSize` reuses the MEMORA ruler and chart. Review reads the same revision configuration. A customer can save an incomplete concept locally.

## Official dependencies and limits

| Capability | Remaining requirement |
|---|---|
| B01 · Material, Finish, Ring size | An authorized Original Studio catalog response scoped to origin, revision and market, with verified material/finish IDs, policy and availability. Displayed sample finishes are local preferences. The current chart provides reference values. |
| B02 · Gemstones | Versioned sellable stone and inventory IDs, cuts, dimensions, settings and eligibility, with exact reservations/expiry where that becomes applicable. The samples provide visual model proportions. |
| B03 · Geometry | Verified model units, body and zones, setbacks, seating/wall/clearance evidence and fitting calibration. Flush remains an unresolved preference. Hammered remains a surface sample. |
| B05/B06 · Draft and media | Official owner-scoped recovery and approved purpose-bound media lifecycles. Current drafts and authorized fixture references remain local. |
| B07/B08 · Guidance and generation | Official semantic guidance and its approved corpus, provider capability and ledger contracts, immutable approved media versions, reference-plus-prompt refinement, concept and multi-view media jobs. The development image path reconstructs a reference and exposes its input limitation. |

Commercial handoff follows the existing MF01 approval path. The P2 editor has no price, reservation, checkout or deposit action. Restricted production engraving, technical tools and export stay in their future phases.

## Browser evidence

Edge ran against `/design/new/:id` with the signed-in session and generation fixture isolated from live writes. The dialogue run showed Vietnamese fish clarification, a reviewable shape-only prompt, one canvas after GLB readiness, Shape Study, both calibrated fitting views, a failed generation followed by comparison, three-attempt exhaustion, and returning to the previously selected revision. Captures include [dialogue](../../coverage/mnk-p2/02-dialogue-1920.png), [prompt review](../../coverage/mnk-p2/03-review-1920.png), [recovery](../../coverage/mnk-p2/05-recovery-1920.png) and [revision comparison](../../coverage/mnk-p2/08-comparison-1920.png).

The intercepted development provider run passed reference-only reconstruction, oversize rejection, exact reference review invalidation, unavailable capability, duplicate-start protection and uncertain submission recovery through two readbacks. It issued zero paid calls. [Provider browser results](../../coverage/mnk-p2/provider.json)

The workbench run verified preview canvas identity after selecting the shape, material and Brushed preference, Flush gating, rejected clicks off the model, separate Snap and Symmetric pair controls, Prongs, editing the cut across a pair, pair removal, remove-all confirmation and Undo. [Material](../../coverage/mnk-p2/p2-material-1920.png) · [Stone options](../../coverage/mnk-p2/p2-gem-options-1920.png) · [Pair edit](../../coverage/mnk-p2/p2-pair-edit-1920.png)

The separate reduced-motion run verified the catalog/preview identity split and horizontal overflow at [1920](../../coverage/mnk-p2/artisans-gemstones-1920.png), [1440](../../coverage/mnk-p2/artisans-gemstones-1440.png), [1366](../../coverage/mnk-p2/artisans-gemstones-1366.png), [1024](../../coverage/mnk-p2/artisans-gemstones-1024.png), [390](../../coverage/mnk-p2/artisans-gemstones-390.png) and [320](../../coverage/mnk-p2/artisans-gemstones-320.png). Touch activated the mobile controls, Enter saved chart size 13, and an incomplete concept was saved locally. [Run results](../../coverage/mnk-p2/layouts.json)

The 320 px Review now stacks labels above values. Edge checked the vertical separation of the Personalization row after the change. [Updated mobile Review](../../coverage/mnk-p2/artisans-review-320-final.png) · [Desktop Review](../../coverage/mnk-p2/p2-review-1920.png) · [Interaction recording](../../coverage/mnk-p2/artisan-workbench.webm)

The geometry tests cover all 15 sample stone/cut combinations, bounds, capacity, revision integrity, pair atomicity and stone/engraving collisions. The async guidance tests exercise the adapter fixture. Official recommendation quality, catalog/inventory, physical eligibility, paid provider operations and production checkout/payment require separately authorized integration verification.

## Verification status

| Check | Result |
|---|---|
| Full JavaScript test suite | 689 passed. Used Node 22 with type stripping and two workers. [Log](../../coverage/mnk-p2/test-final.txt) |
| Final focused guidance checks | 17 passed, including a new contour outside the phrase vocabulary and the typed adapter fixture. [Log](../../coverage/mnk-p2/guidance-final.txt) |
| TypeScript, scoped ESLint, Git whitespace | Passed. CSS was checked through the browser because the repository ESLint config covers script files. |
| Current full workbench reopen | The desktop recording reaches concept save. The subsequent reload timed out. The separate mobile check verified the save, and the earlier dialogue run reopened its draft. A dedicated retry timed out before its first Material interaction. [Workbench log](../../coverage/mnk-p2/workbench.json) · [Reopen retry](../../coverage/mnk-p2/draft-reopen.json) |
| Current PDP and Preset browser regression | The live PDP request timed out on navigation on both attempts, so the current run did not reach Preset. The latest completed storefront check is the P1 result. [Current retry log](../../coverage/mnk-p2/preservation-final.txt) · [P1 report](MNK_P1_VERIFICATION.md) |
| Production Webpack build | Passed after the existing build released its lock. Next compiled the app, checked TypeScript, generated 107 pages and completed postbuild. [Build log](../../coverage/mnk-p2/build-final.txt) |

## Files in this phase

| Area | Updated or added files |
|---|---|
| Guidance and revision | `lib/catalog/shape-guide.ts`, `lib/catalog/original-shape-guidance.ts`, `lib/catalog/original-shape-session.ts`, `components/shop/designer/original-design-workspace.tsx`, `components/shop/designer/studio-shape-dialogue.tsx` |
| Artisan UI | `components/shop/designer/artisan-options.tsx`, `components/shop/designer/private-shape-workbench.tsx`, `components/shop/designer/original-ring-size.tsx`, `components/shop/designer/ivory-creation.module.css` |
| Shared render and geometry | `components/3d/custom-gemstone-layer.tsx`, `components/collection/public-ring-canvas.tsx`, `lib/catalog/artisan-options.ts`, `lib/design-geometry/custom-placement.ts`, `lib/design-geometry/placement-operations.ts` |
| Regressions | `lib/design-geometry.test.mjs`, `lib/original-shape-session.test.mjs`, `lib/studio-provider-contract.test.mjs`, `lib/surface-placements.test.mjs` |
| Handoff | `docs/CURRENT_STATE.md`, `docs/mf01/MNK_FIELD_TO_UI_MAPPING.md`, `docs/mf01/MNK_P2_VERIFICATION.md` |

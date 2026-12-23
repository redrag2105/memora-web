# P5 Design Dossier verification

## Implementation scope

| Area | Main files |
|---|---|
| Pending transaction, review readiness, visual closure | `original-design-workspace.tsx`, `private-shape-workbench.tsx`, `original-preview-settings.tsx`, `original-preview-settings.module.css` |
| Source and output technical evidence | `lib/design-geometry/technical-workbench.ts`, `lib/studio-technical-workbench.test.mjs` |
| Custom lifecycle, receipts and authority adapter | `lib/catalog/custom-dossier.ts`, `server/custom-dossier.ts`, `lib/custom-dossier.test.mjs` |
| Development fixture and shared Folio | `app/qa/custom-dossier/page.tsx`, `custom-dossier-fixture.tsx`, `lib/catalog/custom-dossier-fixture.ts`, `components/cart/checkout-frame.tsx` |
| Browser evidence | `scripts/quality/custom-dossier-flow.mjs`, `scripts/quality/original-studio-surface.mjs` |

The development route reuses StudioRingCanvas, PreviewZoomControls, the Folio paper and currency components, CheckoutFrame, CheckoutPhoneCode, CheckoutReviewDetails and CheckoutComplete. Fixture phone/contact, receiving, order and payment are visibly simulated. The fixture uses ephemeral local state. Reload and cross-device readback of authoritative requests require B05/B10. The live review uses the existing owner-scoped draft store.

The authorization and transition matrices are in [Custom lifecycle](CUSTOM_QUOTATION_LIFECYCLE.md) and [backend handoff gaps](P5_BACKEND_HANDOFF_GAPS.md).

## Reproduce

```powershell
$env:NODE_OPTIONS = '--experimental-strip-types'
npm.cmd test
node node_modules/typescript/bin/tsc --noEmit
node scripts/quality/original-studio-surface.mjs
node scripts/quality/custom-dossier-flow.mjs
```

Run the browser harnesses against local development at port 5176 or set `MEMORA_STUDIO_QA_URL`. They default to Edge. The P5 harness writes screenshots, recordings and a per-viewport result manifest under `coverage/mnk-p5-dossier`. The Original Studio harness uses the existing shape fixture, defaults to normal motion, and writes its separate results under `coverage/mnk-p4-closure`. Set `MEMORA_STUDIO_QA_REDUCE_MOTION=1` to exercise the reduced-motion path.

## Acceptance boundaries

- The fixture exercises both design origins, request, technical feedback, current-version quotation, Direct Checkout and matching simulated deposit. Production From Preset conversion, authoritative request submission and later workflow writes require verified adapters.
- The 50% calculation in this fixture reuses existing checkout preview pricing on the already-net quote. Real payment uses authoritative terms after provider validation.
- P5 has no real payment, reservation, personalized source, or MF02 side effect. Live backend acceptance and rollout require separate recorded evidence.

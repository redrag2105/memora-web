# MF01 · P6.1 Atelier finishing and interaction closure

Baseline `9b59229ac12be8ffe8c3961b3e7a57c7a47b137b` on `dev`. The fetched remote matched. Independent storefront, navigation and Product Detail changes were present and were preserved.

## Audit and changes

| Severity | Finding | P6.1 behavior |
| --- | --- | --- |
| P0 | The audit found no scoped corruption or authorization regression. | Production Custom purchase, source verification and quotation remain behind their existing contracts. |
| P1 | Selecting an existing service card started a new mark. Protected details had no destination. | Cards open setup, the only saved mark, or a list limited to that service. New marks use an explicit action. Protected details are read-only, and deactivation retains the protected record. |
| P1 | A deferred SoundWave option appeared as a toggle with unclear off-state. | Recording timing is an explicit choice. A timing-only save keeps the current mark and updates the SoundWave plan. Fingerprint and historical source records keep their own scope. |
| P1 | Automatic engraving placement could appear available without a recognized band. Camera changes and old receipts obscured placement feedback. | The geometry gate applies to area choices and automatic placement. Place and Adjust are distinct. Camera mode clears temporary state and suppresses commits. Cancelling a move keeps local edits and the last committed placement. |
| P2 | The text counter and validation interpreted line endings separately. Typing a ring size made measurements look committed. | The counter and validator share grapheme semantics. Font samples hold two lines at a fixed height. Measurements and the ruler represent the saved size until an explicit commit. |
| P2 | A metal sample could look like a customer error. Fitting loading and missing calibration had weak feedback. | A neutral technical-assessment marker distinguishes a saved preference from an invalid placement. Fitting availability and Review shortcuts communicate the current action. |

## Scope and reuse

- Original Studio keeps the Gateway, doorway passage, Pavilion, workspace header, Floating Dialogue, Shape Study, six-step ruler and three-region workbench. Material, gemstone and signature artwork and the existing 3D and photo renderers supply the presentation.
- `original-signature-atelier.tsx`, `private-shape-workbench.tsx` and `ivory-creation.module.css` refine existing interaction and styling. They reuse the shared placement planner, owner and revision guards, draft storage, Undo, existing font specimens and motion tokens.
- `original-ring-size.tsx` reuses the size chart and pending-edit guard. `editorial/studio-navigation.tsx` adds a neutral status to the shared ruler.
- `lib/catalog/signature-demo.ts` adapts the existing text validator for Original Studio. `lib/signature-demo.test.mjs` covers two-line Vietnamese, separators, unsupported glyphs and the text budget. `scripts/quality/original-studio-surface.mjs` extends the existing browser fixture.

## Verification

- TypeScript and scoped ESLint passed. The domain suite passed **714/714**, including storefront policy, independent checkout personalization, geometry collision, shape-session limits and private draft ownership. [Domain output](../../coverage/mnk-p6-1/domain-results.txt)
- The existing P5 Custom Design Dossier fixture passed **7/7** cases in Edge on local port 5176. Cases cover both fixture origins, simulated Commerce states and a 320 px reduced-motion flow. [Dossier results](../../coverage/mnk-p5-dossier/results.json)
- Original Studio passed **8 interaction groups** per motion mode in Edge on local port 5176. Both normal and reduced motion produced **23 decoded screenshots** at 1920 × 1080, 1536 × 864, 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768, 768 × 1024, 390 × 844 and 320 × 568. The fixture includes two mark layouts, retained service after the last mark is removed, SoundWave deferral and read-only source details, input guards, camera interruption, canvas stability, fitted views, Back/Forward and model retry. Each run logged only its deliberately injected GLB 503. [Normal manifest](../../coverage/mnk-p6-1/normal/surface-results.json) · [Reduced manifest](../../coverage/mnk-p6-1/reduced/surface-results.json) · [Normal recording](../../coverage/mnk-p6-1/normal/p6-1-interactions.webm) · [Reduced recording](../../coverage/mnk-p6-1/reduced/p6-1-interactions.webm)

| Evidence | Before P6.1 | After P6.1 |
| --- | --- | --- |
| Desktop 1440 × 900 | [Signature editor](../../coverage/mnk-p6/normal/signature-text-1440.png) | [Signature editor](../../coverage/mnk-p6-1/normal/signature-text-1440.png) · [Multiple marks](../../coverage/mnk-p6-1/normal/signature-mark-management-1440.png) |
| Mobile 390 × 844 | [Signature editor](../../coverage/mnk-p6/normal/signature-text-390.png) | [Signature editor](../../coverage/mnk-p6-1/normal/signature-text-390.png) |
| Review 1366 × 768 | [Design Dossier](../../coverage/mnk-p6/normal/design-dossier-1366.png) | [Design Dossier](../../coverage/mnk-p6-1/normal/design-dossier-1366.png) |
| Recovery and source details | | [Model recovery](../../coverage/mnk-p6-1/normal/artifact-recovery-1440.png) · [Protected SoundWave](../../coverage/mnk-p6-1/normal/signature-protected-1440.png) |

### Remaining verification

- The browser fixture uses calibrated procedural GLBs. Generated topology and eligibility without calibration are covered by domain tests. An authorized provider run, a physical-device try-on and the full unsupported-zone flow with a restored uncalibrated provider artifact still need browser evidence.
- Local guidance and attempt limits have domain coverage. Browser evidence covers the Vietnamese koi prompt, revision comparison and retrying a failed GLB read. Duplicate live-provider submit, reload during pending provider work and the full set of prompt variants still need end-to-end coverage.
- N1 policy and the workspace header/footer boundary are covered. Gateway passage timing and storefront navigation during the video transition were outside this browser run. C3 is covered at the domain boundary and through the existing simulated Dossier checkout. Live Commerce and a production build remain unverified.

## Backend dependencies

The [integration contract](MNK_STUDIO_INTEGRATION_CONTRACT.md) and [handoff gaps](P5_BACKEND_HANDOFF_GAPS.md) still apply. Geometry calibration and per-zone feasibility, protected source authority and capture, durable Custom FROM_PRESET handoff, Jeweler assessment, formal quotation and payment require backend or operational evidence. Browser evidence uses synthetic accounts, geometry and source references.

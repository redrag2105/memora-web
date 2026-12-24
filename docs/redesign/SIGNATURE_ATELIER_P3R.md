# Signature Atelier Recovery · P3-R

Web base `ae18ef143d079a365607762f81e36c99d637e74b` matches local and remote `dev`. MNK reference HEAD is `7624f6b9a87163eb4c80c36086ad7209feb02390`. Existing Keepsake changes in the worktree are recorded separately. The sibling `mainflows/LATEST` checkout was unavailable. [MF01 contract](../mf01/BUSINESS_CONTRACT.md#personalization-and-access)

## Audit before implementation

| Field | Product Detail / Published Studio | Original Studio baseline | MNK reference | Authorized order editor and contractual boundary |
| --- | --- | --- | --- | --- |
| SoundWave | Official styles and sample preview. Demo can decode and play audio with the shared recorder. Catalog commerce stores a package, with upload after deposit. | Timing only, geometry bound to a static sample. | Image upload, surface and model-local placement. | Audio Studio checks consent, paid state, exact ring, accepted upload and processing. Raw audio stays temporary in Original unless a private draft contract exists. |
| Fingerprint | Public styles and sample artwork. Store capture after deposit. | Generic sample, width, geometry and deferred store status. | Image upload, hand and finger, area, position and width. | Store owns authorized capture. Studio can retain hand and finger preferences and show official samples. |
| Text | Demo typography, text validation and proof. Current catalog commerce package has no Text contract. | Private revision-bound text, font, preview, area and width. | Editable text, custom widths and surface placement. | Existing validation and exact layout evidence govern supported services. |
| Multiple services | Single catalog package on current write. | Independent service list and revision-bound layouts, with per-service and per-layout removal. | Multiple geometry placements. | Manufacturing, per-service consent and multi-service commercial payload remain distinct contracts. |
| Placement | Published anchor from catalog. | Hover ghost, area and scale validation, candidate click directly commits, editor hides width in position mode. | Surface projection, ghost, drag, resize, snap, collision and Undo. | Existing geometry bindings and review are authoritative. Uncalibrated or occluded surfaces must continue to reject placement. |
| Digital Memory | Published entitlement with Keepsake timing supported by current ring scope. | Hidden while editing. Preview mode omits deferred timing. | No equivalent entitlement or authorized publication flow. | One draft per ring, FP/SW eligibility, one supported published source, no verified Original draft-to-order association. |

The repair retains the active Original workspace and model, isolates temporary audio from device and production records, and makes geometry selection an explicit preview before Apply.

## Implementation

- SoundWave takes an actual decoded audio file or MediaRecorder result through the existing recorder, audio bounds, waveform path generator and playback controls. A local surface texture uses the same path and style as the panel. Audio and peaks stay in memory and playback URLs are revoked. A reopened layout without its audio asks for a new recording and never substitutes a generic waveform.
- A 3D click selects an anchor. Apply rechecks that anchor against the current revision, width, artwork proportions, nearby stones and other engravings. A keyboard-accessible clear-position action first samples visible surfaces, then checks geometric candidates if the selected area is occluded. Width and zone remain available during positioning. Camera rotation stays under the placement controls. Verified or estimated scale uses the existing model-unit conversion. Uncalibrated width is visual.
- Fingerprint uses the catalog sample and stores the hand and finger preference with that layout. There is no FP file upload in shopping Studio. Text retains the private per-layout text and selected font. Applied layouts remain independently editable and removable. The most recent engraving operation has contextual Undo.
- Eligible FP or SoundWave intent introduces Digital Memory immediately. Committed eligibility opens the existing Keepsake Atelier, including the catalog and draft editor. Original timing is a device preference. Removing a service does not delete the private Keepsake contents.
- The UI keeps the Studio ruler, canvas, camera controls and existing right-panel layout. Personalization uses lighter rows, shorter artwork proofs and a two-row area selector. The previous timing-only screen and competing engraving position actions were removed.

## Open contract and acceptance boundaries

Original keepsakes and audio are private design previews. The backend still needs exact Original design-to-order association, multi-service commerce and multi-signature publication with verified consent and production source receipts. Protected source layouts remain read-only under existing policy. Physical capture, manufacturing approval, production source transfer and live payments require separate acceptance. The current editor repositions with validated picks and explicit Apply. Continuous surface dragging remains open.

## Local verification

The Playwright harness runs against the actual `/design/new/[designId]` route. It supplies representative round and sculptural band GLBs, an owner-matched local draft, synthetic WAV files, and intercepted session and public sample responses. It rejects unconfigured API calls. Edge uses software WebGL and a simulated microphone. No live order, biometric capture or customer asset was used.

| Phase | Local result | Open verification |
| --- | --- | --- |
| P3-R1 · Personalization | Upload and decode, waveform style, simulated recording with pause and resume, audio replacement and deferred audio with sibling layouts preserved, catalog style selection, hand and finger, Vietnamese Text with font, and three independent layouts passed. | Edge exposed a playable local audio source. Its playback clock stayed at zero with both the application and a standalone WAV in this headless Windows session. Audible playback, a physical microphone, and the full Product Detail-to-Studio engraving path need confirmation. |
| P3-R2 · Surface placement | Keyboard placement, emulated touch placement and miss handling, editable width, explicit Apply, local write failure and retry, per-layout removal and Undo, cancel, and reload passed. The route exercised outer and inner surfaces across both fixture GLBs. Unit tests cover geometry validation and revision isolation. | Side surfaces, live stone-overlap recovery, continuous dragging and touch on hardware remain open. |
| P3-R3 · Digital Memory | The Original route verified the device-only timing preference, letter and envelope selection, opening, local save, and return to Review. The saved letter survived removing one eligible service, losing eligibility entirely, and restoring it with Undo. Shared Keepsake tests passed on Original Studio and Product Detail. Deselected invitations are excluded explicitly from accessible queries while the collapse animation runs. | Original order linking, commercial WebAR entitlement and publication remain open contracts. |
| P3-R4 · UI | The core Original Studio scenario passed at 1920×1080, 1440×900, 1366×768, 1280×720, 1024×768, 768×1024, 390×844 and 360×800. Reduced motion was used at 360×800. | Broader accessibility, touch placement on hardware, and the full error matrix remain open. |

Before images are archived route captures from the prior Studio pass. The comparison shows the old timing-only panel and the new SoundWave configuration and real surface placement. The continuous desktop recording shows audio upload, style change, positioning, Apply, Fingerprint, Text, editing, Keepsake and Review. Edge decoded frames from the 1 minute 56 second recording. The mobile recovery capture shows a touch miss and the resulting guidance below the sticky step indicator. The screenshot manifest records dimensions and validates the PNG files.

Focused ESLint, `npm.cmd test` (723 passed), and `git diff --check` passed. The final source typecheck passed with transient `.next/dev` output and archived `coverage` output excluded. An earlier unfiltered typecheck hit syntax errors in generated route declarations. An isolated Webpack build completed all 107 static pages and postbuild. The subsequent mobile spacing and timing changes were checked on the real route and with focused lint and TypeScript.

## Files and reuse

- The Original workbench, engraving editor and scoped stylesheet are in `components/shop/designer/{private-shape-workbench.tsx,original-signature-atelier.tsx,ivory-creation.module.css}`. The timing-only pane and competing movement controls were removed. Geometry validation, configuration persistence and Review continue through the existing workbench.
- `components/3d/{custom-gemstone-layer.tsx,surface-engraving-preview.tsx}` reuse the geometry picker, placement planner and surface mesh. `lib/design-geometry/surface-placements.ts` adds fingerprint preferences to the layout contract. `lib/catalog/original-personalization.ts` keeps local artwork separate from order-source states.
- `components/collection/product/signature-demo-audio.tsx` and `lib/soundwave-audio.ts` share the existing recorder, audio bounds and waveform generator with the Original editor. `components/account/studio-keepsake.tsx` reuses the same Keepsake dialog and device draft store for timing.
- `scripts/quality/capture-signature-atelier-recovery.mjs` captures and verifies the real route. This report and `docs/CURRENT_STATE.md` record the handoff.

`dev` remains at `ae18ef1`. Changes are part of the local worktree, which also contains separate work already in progress. P4 and production rollout are awaiting separate acceptance.

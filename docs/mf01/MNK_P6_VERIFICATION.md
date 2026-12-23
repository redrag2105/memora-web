# MF01 · P6 Studio experience and Signature Atelier

Baseline `b1e7e4d80f84706c4de2b0082a23f70b7c81756f` on `dev`. The fetched `origin/dev` matched when work started. Existing Cart and Checkout changes in the workspace were outside this phase.

## Changes and reuse

| Area | P6 change | Existing implementation reused |
| --- | --- | --- |
| Workspace | Six readable ruler steps, visible mobile state markers and interruptible panel height | StudioProgress, the editorial grid, Living Pavilion, shared action buttons and the current canvas |
| Creative Space | Motif-appropriate hints and a clear separation between shape generation and saved preferences at prompt confirmation | Floating Dialogue, the local shape guide, reviewed generation input, provider and artifact recovery |
| Configuration | Distinct saved and temporary metal appearances, placement-safe camera rotation, local surface feedback and guarded typed ring size | Artisan material and stone artwork, existing placement planner, shared surface history, configurable 3D viewer and Ring Size Ruler |
| Signature Atelier | Three sample-based service rows, one contextual editor and footer, live engraving font specimens, placement area illustrations, source and layout statuses and an explicit No engraving confirmation | Existing Signature Atelier, sample artwork, text validator and renderer fonts, revisions, placement planner, collision checks and shared Undo |
| Review | Returns to My design in 3D, summarizes the selected revision and takes local save as the primary action | Design Dossier, account-owned draft storage, source readiness states, Atelier Lens and try-on viewer |

The gateway, door passage, Pavilion asset, Creative Space, Shape Study and three-region workbench remain the visual frame. P6 adds no new public component, store, renderer, font, image or provider. The Signature artwork renderer is reused within the existing component. Product Detail, Preset Studio, Cart, Checkout and global navigation fall outside this change.

## Business rules

| Rule | Implementation and evidence |
| --- | --- |
| Reviewed shape-only generation and three started attempts | Existing session, confirmation, limit and provider contracts continue to own generation. The prompt now identifies manual preferences before confirmation. The workbench browser case checks that editing and previewing a configured design issue zero generation POSTs. |
| Temporary appearance and saved material | Lens is display-only. The Material panel shows a distinct temporary sample and a return action when a verified catalog selection is retained. |
| Revision integrity and placement | Geometry edits still use the current revision and surface plans. Stale draft writes are rejected. Drafted values and collision footprints are distinct from verified dimensions and manufacturing feasibility. |
| Personalization and source | Fingerprint follows in-store capture after deposit. SoundWave can record a local after-deposit preference. Protected source requests have no new UI or endpoint. Text stays in private draft storage. The No engraving transition deactivates services while preserving Undo. |
| Dossier and purchase | Original Studio saves locally. Production Custom submission, assessment, quotation and deposits remain behind the existing integrations. The both-origin checkout harness exercises the development fixture only. |

## Changed files

- `components/3d/custom-gemstone-layer.tsx`
- `components/shop/designer/artisan-options.tsx`
- `components/shop/designer/ivory-creation.module.css`
- `components/shop/designer/original-design-workspace.tsx`
- `components/shop/designer/original-ring-size.tsx`
- `components/shop/designer/original-signature-atelier.tsx`
- `components/shop/designer/private-shape-workbench.tsx`
- `components/shop/designer/studio-shape-dialogue.tsx`
- `scripts/quality/original-studio-surface.mjs`
- `docs/CURRENT_STATE.md` and this report

## Verification and captures

- TypeScript and scoped ESLint passed. The domain suite passed 711 tests.
- The Original Studio Edge harness passed in normal and reduced motion on `/design/new/[designId]`, with 20 decoded captures at nine viewport sizes per mode. It uses a synthetic signed-in account and the development band fixture. It covers a fresh creative entry and Vietnamese prompt review, stale draft rejection, typed ring size, cancelled touch, Flush placement and edit/Undo, concurrent engraving services, private Vietnamese text, No engraving and Undo, keyboard activation and focus return, existing calibrated try-on, preview-only Lens settings, canvas identity and reload. The JSON manifests record the checks and the recordings.
- The P5 Direct Checkout harness passed seven synthetic cases across both design origins, including a 320 px reduced-motion case. It exercises the fixture’s review, quotation and simulated payment receipt. This verifies fixture behavior only.

| Evidence | Before P6, archived | After P6, actual route |
| --- | --- | --- |
| Desktop 1440 × 900 | [Text engraving](../../coverage/mnk-p4-closure/signature-text-1440.png) | [Text engraving](../../coverage/mnk-p6/normal/signature-text-1440.png) · [Three selected services](../../coverage/mnk-p6/normal/signature-multiple-1440.png) · [Shape prompt](../../coverage/mnk-p6/normal/shape-prompt-review-1440.png) |
| Mobile 390 × 844 | [Text engraving](../../coverage/mnk-p4-closure/signature-text-390.png) | [Text engraving](../../coverage/mnk-p6/normal/signature-text-390.png) · [Atelier Lens](../../coverage/mnk-p6/normal/atelier-lens-390.png) |
| Desktop Review | [1920 × 1080](../../coverage/mnk-p4-closure/design-dossier-1920.png) | [1920 × 1080](../../coverage/mnk-p6/normal/design-dossier-1920.png) · [1536 × 864](../../coverage/mnk-p6/normal/design-dossier-1536.png) · [1366 × 768](../../coverage/mnk-p6/normal/design-dossier-1366.png) · [1280 × 720](../../coverage/mnk-p6/normal/design-dossier-1280.png) |
| Tablet and small mobile | | [1024 × 768](../../coverage/mnk-p6/normal/design-dossier-1024.png) · [768 × 1024](../../coverage/mnk-p6/normal/design-dossier-768.png) · [320 × 568](../../coverage/mnk-p6/normal/signature-text-320.png) |
| Manifests and recordings | | [Normal-motion results](../../coverage/mnk-p6/normal/surface-results.json) · [Normal-motion recording](../../coverage/mnk-p6/normal/p6-interactions.webm) · [Reduced-motion results](../../coverage/mnk-p6/reduced/surface-results.json) · [Reduced-motion recording](../../coverage/mnk-p6/reduced/p6-interactions.webm) · [Dossier fixture](../../coverage/mnk-p5-dossier/results.json) |

The before images are archived screenshots from the pre-P6 Studio work. The browser scenario list is partial. Production build, live Meshy requests, verified source upload/capture, real payment, production FROM_PRESET entry and physical-device try-on are outside this verification. Browser coverage also omits full revision comparison and artifact-failure recovery, multi-mark collision/edit, every individual prompt in the brief, uncalibrated try-on and browser history. Existing domain tests exercise shape guidance, revision isolation, placement validation and draft ownership.

```powershell
node node_modules/typescript/bin/tsc --noEmit
$env:NODE_OPTIONS = '--experimental-strip-types'
npm.cmd test
node scripts/quality/custom-dossier-flow.mjs
node scripts/quality/original-studio-surface.mjs
$env:MEMORA_STUDIO_QA_REDUCE_MOTION = '1'
node scripts/quality/original-studio-surface.mjs
```

The browser harnesses use Edge against local development on port 5176 by default. `MEMORA_STUDIO_QA_URL` overrides the origin. During re-verification, concurrent storefront navigation edits caused a missing footer import on port 5176. The final normal-motion pass used port 5186 from a separate worktree containing the baseline and P6 code. Reduced motion reached the configured screens there, then stalled on the account check after reload. The shared Turbopack route subsequently returned HTTP 200 on port 5176 and passed the full reduced-motion sequence, including reload. The files under `coverage/` are local artifacts.

## Backend and release dependencies

The [integration contract](MNK_STUDIO_INTEGRATION_CONTRACT.md) and [P5 backend handoff gaps](P5_BACKEND_HANDOFF_GAPS.md) remain the authoritative list. Open work includes verified revision and scale evidence for generated surfaces, production material compatibility, authorized SoundWave source and fingerprint capture services, Custom FROM_PRESET handoff, jeweler assessment and production quotation and payment. The checks used synthetic data and recorded no real payments or live provider requests.

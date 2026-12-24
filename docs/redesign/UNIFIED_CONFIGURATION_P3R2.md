# Unified Configuration and Personalization · P3-R2

The local and remote `dev` baseline was `ae18ef143d079a365607762f81e36c99d637e74b`. The worktree already contained Signature Atelier recovery and independent Keepsake, account and checkout changes. MNK reference `7624f6b9a87163eb4c80c36086ad7209feb02390` was reviewed for geometry picking, temporary marks and hand and finger controls. The sibling `mainflows/LATEST` directory was unavailable. The [MF01 business contract](../mf01/BUSINESS_CONTRACT.md) and existing catalog adapters remain the references for writes.

## Findings and decisions

- Original Studio entered setup when a service was chosen. The demo rendered selection and setup as two separate lists, and the commercial screens used different option tiles. `EngravingSelection` now supplies the same row and existing artwork for No engraving, Text, Fingerprint and SoundWave. Original and demo use checkboxes. Published catalog options use a radio group. Setup, Edit and Manage appear only for selected services.
- The former Text and SoundWave panels duplicated inputs, validation presentation and timing controls. Product Detail, the demo, Preset and Original now share the appropriate fields in `engraving-controls.tsx`. Fingerprint uses the existing accessible select, public artwork and capture preferences. SoundWave shares the pre-existing decoder, recorder, blob playback and waveform generation. Local recordings remain in tab memory. The authorized post-deposit source workspace remains responsible for submitted artwork.
- The catalog supports the packages it publishes and accepts a single verified package on the commercial path. Text and combinations are available in the development demo and geometry-backed Original where supported. A demo configuration that fails the existing commercial capability check retains its selection and displays an explanation. Its simulated purchase cannot invoke the commercial order path. Commercial SoundWave can preview audio locally and continue purchasing its supported package through the existing quote and authorization gates.
- Original retains Configure → Position → Apply and the existing anchor, footprint and collision checks. Entering an engraving editor switches the stage to 3D and hides the try-on selector. Returning restores the normal selector and its prior fitting preference. Alignment appears when a neighboring mark on the same surface is available. The width and area controls remain accessible during positioning.
- The shared Memory invitation follows FP or SoundWave selection immediately. Original records a scoped option for the private concept. Deselection removes the active invitation when eligibility ends, and the existing storage lifecycle retains the private draft. The shared approved Keepsake editor and envelope motion remain the routes for drafting. Timing now refers explicitly to the first deposit. Design preference, catalog entitlement and authorized WebAR publication retain their existing dependencies.

## Changes by surface

| Surface | Reused or updated |
| --- | --- |
| Product Detail and demo | `product-detail-page.tsx`, `personalization-section.tsx`, `signature-atelier.tsx` and its CSS, `engraving-controls.tsx`, `published-engraving-slot.tsx`, `preset-product-media.tsx`, `use-signature-atelier.ts` |
| Studio from Preset | `public-ring-estimate.tsx`, `panels/published-options.tsx`, `published-ring-designer.tsx`, `editorial/studio-product-stage.tsx` and the preset design route |
| Studio from Scratch | `original-signature-atelier.tsx`, `private-shape-workbench.tsx`, `original-shape-session.ts` |
| Shared domain and Keepsake | `signature-demo.ts`, `studio-keepsake.tsx` and existing owner-scoped storage |
| QA and handoff | `capture-signature-atelier-recovery.mjs`, `capture-unified-engraving-product.mjs`, `unified-engraving-catalog-fixture.mjs`, `memory-template.spec.ts`, `CURRENT_STATE.md` |

The source inventory records 212 control and scroll-indicator references in the collection, Studio, Cart, Checkout, account and order components. Product Detail and Preset already share `PresetSizeWheel` and `PresetMaterialSwatch`. Original uses the same MEMORA sizing chart in its separate fit form and has geometry-backed material and stone configuration. Cross-surface parity for those controls remains open. This change targets engraving choices, editor fields and nearby placement controls.

## Acceptance

| Subphase | Local implementation | Open acceptance |
| --- | --- | --- |
| A · Shared foundation | Shared service rows, lettering, audio source, style select and capture preferences | Full material, sizing and gemstone parity across all entries |
| B · Selection and editors | Eight combinations in demo and Original, scoped commercial previews and package gating | Physical microphone and output, and live catalog write compatibility |
| C · 3D placement | Original 3D-only setup, editable placement, geometry and focus recovery | Native hardware and additional geometry types |
| D · Digital Memory | Immediate eligible invitation, first-deposit timing, optional inclusion and private draft continuity | Original order linking, commercial entitlement and multi-signature publishing |
| E · Controls and handoff | Common engraving rows and form fields, themed placement alignment, commercial handoff kept under existing gates | Wide application visual parity and verified transfer of any future authorized source reference |

Commercial Text, multiple engravings on a real quote, automatic transfer of preview audio, and commercial Original order/Memory association require backend contracts. No live order or biometric source was used for QA.

## Local verification

- The actual Original Studio route passed the core scenario at 1920×1080, 1440×900, 1366×768, 1280×720, 1024×768, 768×1024, 390×844 and 360×800 across separate runs. The extended 1440×900 run verified eight combinations, independent Text, Fingerprint and SoundWave setup, audio change and deferred audio, simulated recording, geometry validation, undo, reload, and Keepsake timing, save, loss and recovery of eligibility. The initial broad run had style and navigation timeouts under parallel compilation. The core browser runs passed those dimensions on retry.
- Original QA used a synthetic GLB, generated waveform fixture, browser fake microphone, and intercepted the public sample and session APIs. The commercial Product Detail route rendered and accepted audio upload in the local drawer with the session, sample and quote endpoints intercepted. Server-side catalog reads were intermittent during the broader Product Detail run. The read-only catalog fixture is available for deterministic reruns.
- `npm.cmd test` passed all 728 tests with `NODE_OPTIONS=--experimental-strip-types` for Node 22.17. Focused ESLint, source TypeScript and `git diff --check` passed. An isolated Webpack production build completed on the initial P3-R2 implementation. A second build using cached copies of the same project fonts compiled the handoff and editor changes and generated 107 static entries.
- The evidence bundle compares the archived Original overview and placement with the unified selection, current 3D placement, draft and review. The Studio recording captures the actual route continuously. Any remaining browser check is listed in the acceptance table.

The compatible commercial handoff only provides a preview already saved in the current browser tab. It expires after two minutes and requires the same signed-in actor, template, variant and service. It does not enter the quote, checkout payload, public URL, or production source records.

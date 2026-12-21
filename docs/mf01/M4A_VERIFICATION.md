# M4A · The Ivory Atelier

## Workspace

Preset Design opens with the catalog handoff in a two-column workspace. Material, size, stones, published personalization and Digital Memory remain governed by the existing configuration validator. The exhibition keeps the original 3D renderer mounted across Configure and Customize. On Hand and On Model use the existing fitting calibration and verified availability. The Design Folio shows the base design, catalog selections, preferences, pending ideas and applied custom requests. Its estimate covers the catalog configuration. Applied custom requests open Custom Design Brief Review and block the purchase actions until the request is removed or the customer explicitly returns to the catalog flow.

The reference tray displays the canonical gallery images for the active template. Customers can enlarge and collapse them. A template with no published gallery images keeps its preset identity and points to the catalog preview. Private reference files stay in the existing device attachment store. A saved note retains its reference when another unsent attachment is removed. The presets, recovery keys, and private reference records follow the existing account and ring boundaries.

Original Design opens on the full-viewport boutique photograph with one centered composer. Customers can send text or private references, or choose visual and emotional guidance. The local guide uses recognized context and confirmed answers to pick a next question. It avoids repeating recognized details, asks about conflicting metals, and supports Other, undecided choices and revisions. The folio and revision history appear after a concept becomes available.

## Ivory Creation Flow

| State | Customer experience |
| --- | --- |
| `ENTRY` | Boutique backdrop, one composer, reference attachment and optional guidance |
| `GUIDING` | One contextual question, optional curated inspiration, conversation history, and direction review |
| `BRIEF_REVIEW` | Customer preferences, information mentioned in notes, suggested defaults, unresolved choices, and technical review expectations |
| `GENERATING` | Non-blocking exhibition, lower-center composer and cancel control. A prior successful concept stays visible. |
| `ARTIFACT_WORKSPACE` | Dominant preview image, contextual folio, revision references, retry status and revision history |
| `REFINING` | A distinct request based on the selected parent’s snapshot, with its own changes and draft references |
| `REVISION_REVIEW` | Compare two saved revision snapshots and return to either successful version |

Original preview jobs bind the design ID, attempt/revision ID, selected parent, and a snapshot containing the relevant preferences, notes and reference identities. An abort, failure, repeated response, mismatched design or changed parent cannot replace an existing artifact. Successful revisions and the selected version are part of the existing owner-scoped device draft. Draft notes and reference blobs remain private on the device.

Preset keeps Configure and Customize, the existing verified catalog viewer and fittings, and the catalog pricing boundary. A submitted note captures the current local configuration key alongside the exact template ID and canonical reference URLs. This provenance is frontend-only until a verified generation provider can enforce it server-side.

## Signature Atelier

- The first Text engraving selection opens setup. Text proof, combined services and early SoundWave recordings still use the existing dev-only sandbox.
- Entering Fingerprint or SoundWave setup from a static or fitted photo selects the existing 3D canvas when the active model has an engraving anchor. Customers can switch the view themselves after setup opens.
- A clean engraving editor keeps the outer Studio navigation guard active. Discarding a dirty engraving on a navigation attempt restores the outer guard when the workspace still has unprotected changes.
- The official FP/SW style is a sample. The in-app handoff carries the shared style in the same tab, and Studio device snapshots retain styles set in Studio. Catalog purchase payloads still use the supported legacy personalization package. There is no style field in the current commerce write for manufacturing.

## Contracts

The development adapter simulates processing, cancellation, retry and an image-first result. **Preview simulation** in direction review can fail the next attempt. All simulated revisions reuse the existing MEMORA jewelry sketch and label it as a sample illustration. The snapshots differ and can be compared. Setting `sessionStorage["memora:atelier-qa"] = "1"` also enables the exact note-submission test input `[QA:fail]`. Production records notes locally, offers manual confirmation and shows generation as unavailable. This module does not call a generation service or upload references.

G05 and G07 remain open. A verified provider needs owner, origin, exact template and base-configuration revision binding, private reference authorization, and revision-aware responses. A custom production flow needs authorized brief confirmation, technical assessment, Manager quotation, customer acceptance, and a checkout eligibility transition. The current post-order Final Quote stays separate. No custom manufacturing or payment contract is implemented.

The inspected API Gateway routes `ai/conversations` accept consultation messages, and `design/drafts` reads and manages existing catalog-based drafts and sharing. Neither controller establishes a verified Original preview job contract. Generated GLB rendering and fitting remain gated on verified asset, geometry and calibration contracts. Published catalog 3D continues through the existing Studio renderer.

## Browser evidence

- Chromium ran signed-in UI scenarios with an intercepted account session and a fixture quote. Public catalog references came from the application. The harness prevented writes to account, cart, checkout and other live services.
- Original covered full-viewport entry, guidance without text, vague and detailed prompts, Other, answer revision, attachment enlargement and removal, drag-and-drop, a reference-only message, direction review, simulated failure/cancel/retry, child revisions, comparison and restoring a prior selected revision after reload.
- The independent Preset check exercised Configure/Customize, the original gallery tray, the displayed catalog estimate, the loaded catalog mesh and both fitted views. The Product Detail check verified that selecting Text engraving opens Signature Atelier immediately.
- Reviewed captured screenshots at 1440, 820 and 390 px. Reduced motion was verified on the tablet preview. The desktop check verified the composer remains clear of the artifact caption. A focused composer and switching between a selected revision’s private reference and its concept were verified at 360 × 560. Actual device software-keyboard behavior and live checkout writes were outside the browser run.
- The full Node suite passed 637 tests. The scoped ESLint run treated warnings as errors. Revision regressions cover branch identity, stale results, conflicting notes, undecided readiness, and immutable preset reference snapshots.
- The production Webpack build completed with 106 pages. A repeat after the final readiness and selected-control contrast tweaks hit the Windows memory limit. The final readiness assertion passed in the targeted suite. The local dev server was restarted on port 5176 and the Original Design route returned HTTP 200.
- Screenshots and the browser results are available under `coverage/mf01-m4a-revision/` in the working directory.

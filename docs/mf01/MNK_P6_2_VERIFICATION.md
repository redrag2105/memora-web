# MF01 · P6.2 Signature Atelier

Baseline `25019bee60cc6461fa0437b93108d5ec97756bfb` on `dev`. The fetched remote matched and the working tree was clean before implementation.

## Findings and decisions

| Finding | Resolution |
| --- | --- |
| Old layouts could reappear because service selection was the only activation boundary. | Removing a service removes its editable sample layouts from the current revision. Opaque protected records stay in the draft with explicit inactive identities. Reactivation starts with an empty layout list. Exact owner/revision Undo can restore the previous edit. Legacy hidden layouts are handled when the customer next changes the service selection. |
| SoundWave timing was carried in every local editor and folded into the layout write. | The service has a separate recording plan with after-deposit and decide-later options. A plan update leaves layout records, private text and anchors intact. |
| Cards, ruler and Review derived source and layout status separately. | The shared projection supplies the selected service, active layouts, protected source, source timing and placement review. A saved decision still has a technical assessment state. |
| Narrow lettering specimens could clip valid text. | Existing Georgia and Arial specimens have a stable size. A full-width proof shows the entire valid inscription with its actual whitespace and selected font. Local validation shares the existing grapheme, NFC and glyph rules. |
| Automatic placement could queue a renderer callback, while hover and commit shared feedback state. | Auto-place validates and commits one plan synchronously. Placement/camera modes have separate actions, and committed rejection feedback survives pointer leave. The shared gesture layer discards an interrupted press. |
| Panel motion keyed on service and step only. | Editor layout, management, recording plan and placement states now own the transition. Local field changes keep scroll and canvas state. A superseding transition cancels the preceding animation. |

The shopping draft source policy still permits sample Fingerprint and disallows storing protected Fingerprint sources locally. The common presentation can describe an exact protected Fingerprint record without instructing the customer to repeat capture. Rendering or editing such a record on an authorized route still requires an official source handoff. Original Studio can show read-only details for an existing authorized-scope SoundWave reference. It does not render source contents from the local reference.

Placement area selection keeps the customer's current camera angle. The existing camera adjustment control handles deliberate repositioning during placement.

## Scope and reuse

- `lib/catalog/original-shape-session.ts`, `lib/catalog/original-personalization.ts`, `lib/catalog/signature-demo.ts` and `lib/design-geometry/surface-placements.ts` extend the existing revision-scoped configuration, presentation, text validator and Undo snapshot. The stored inactive identity is lifecycle state, while all UI status remains derived.
- `components/shop/designer/original-signature-atelier.tsx`, `private-shape-workbench.tsx`, `original-design-workspace.tsx` and `ivory-creation.module.css` refine the current panel, shared pending-edit dialog and Review. `components/3d/custom-gemstone-layer.tsx` keeps the shared canvas and placement planner.
- `lib/surface-placements.test.mjs`, `lib/signature-demo.test.mjs` and `scripts/quality/original-studio-surface.mjs` extend the existing coverage.

The Pavilion, six-step ruler composition, Studio Gateway, Floating Dialogue, existing fonts, material and gemstone artwork, size ruler, lens, photo fit, central GLB stage and Dossier composition remain in place. Personalization layouts share one ring-level Digital Memory eligibility rule. The verified-source, manufacturing, quotation and checkout gates remain governed by the [integration contract](MNK_STUDIO_INTEGRATION_CONTRACT.md) and [backend handoff gaps](P5_BACKEND_HANDOFF_GAPS.md).

## Evidence

| View | Before | After |
| --- | --- | --- |
| Desktop, 1440 × 900 | [Text editor](../../coverage/mnk-p6-1/normal/signature-text-1440.png) | [Full lettering proof](../../coverage/mnk-p6-2/normal/signature-text-1440.png) · [Service layout management](../../coverage/mnk-p6-2/normal/signature-mark-management-1440.png) |
| Mobile, 390 × 844 | [Text editor](../../coverage/mnk-p6-1/normal/signature-text-390.png) | [Text editor](../../coverage/mnk-p6-2/normal/signature-text-390.png) |
| Source options | [SoundWave](../../coverage/mnk-p6-1/normal/soundwave-1440.png) | [Recording plan](../../coverage/mnk-p6-2/normal/soundwave-recording-plan-1440.png) · [Fingerprint](../../coverage/mnk-p6-2/normal/fingerprint-1440.png) · [Protected SoundWave](../../coverage/mnk-p6-2/normal/signature-protected-1440.png) |
| Generated surface without engraving or try-on calibration | — | [Unavailable surface](../../coverage/mnk-p6-2/provider-surface/provider-surface-1440.png) |

[Fingerprint interaction](../../coverage/mnk-p6-2/fingerprint.webm) · [SoundWave interaction](../../coverage/mnk-p6-2/soundwave.webm) · [Text engraving interaction](../../coverage/mnk-p6-2/text-engraving.webm)

[Service and editor screenshots](../../coverage/mnk-p6-2/desktop-and-mobile-1.png) · [Layout management and desktop sizes](../../coverage/mnk-p6-2/desktop-and-mobile-2.png) · [Mobile, source protection and recovery](../../coverage/mnk-p6-2/desktop-and-mobile-3.png)

## Verification

- TypeScript and focused ESLint passed. The [domain suite](../../coverage/mnk-p6-2/domain-results.txt) passed all 717 tests.
- Edge ran against the P6.2 code on the audited baseline in an isolated checkout. [Normal motion](../../coverage/mnk-p6-2/normal/surface-results.json) and [reduced motion](../../coverage/mnk-p6-2/reduced/surface-results.json) each passed eight scenario groups with 24 browser captures. The runs verified stable canvas identity, transaction rejection, local draft recovery, viewport widths from 320 to 1920 pixels, and no provider generation requests. Each recovered from one deliberately injected model-download failure.
- The [generated-model check](../../coverage/mnk-p6-2/provider-surface/surface-results.json) used an intercepted artifact response and verified unsupported engraving actions, disabled uncalibrated try-on modes and a saved Fingerprint service preference without a fabricated layout.
- The [Webpack production build](../../coverage/mnk-p6-2/production-build.log) compiled and generated all 107 pages. The [standalone smoke check](../../coverage/mnk-p6-2/production-smoke.txt) verified the Original Studio entry, the signed-out access shell and the redirect for an invalid design ID. Production checks ran in the isolated checkout with synthetic runtime configuration and no live backend.

## Remaining integration checks

- Real Meshy generation, engraving on supported generated artifacts and calibrated try-on for generated shapes were outside the synthetic run. Physical mobile software keyboard behavior was not verified.
- The protected SoundWave fixture verifies read-only details, deactivation and Undo. Protected Fingerprint is covered at the domain and presentation level. Authorized Fingerprint handoff and early SoundWave upload remain dependent on the official backend capability.
- Manufacturing feasibility, technical-role approval and production export still depend on the official handoff. The preview and estimated measurements are design aids for review.

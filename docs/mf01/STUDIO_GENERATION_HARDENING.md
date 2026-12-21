# Original Studio · AI-D1-R and AI-D2

Applied to `dev` at `a8fe5e4`. Reviewed the supplied `MEMORA_Studio_Generation_Hardening.patch` and implemented its applicable changes alongside AI-D2. The sibling `mainflows/LATEST` was unavailable. The checked-in MF01 contracts govern the demo. `MaiNhanKiet/studio` informed the separation of ring body, axis and placement. Its inferred inner diameter and physical-unit conversion were excluded because MEMORA has no calibrated generated geometry contract.

## Capability matrix

| Capability | Evidence | Studio behavior |
| --- | --- | --- |
| View only | A renderable GLB with a missing or ambiguous ring body, open or disconnected topology, ambiguous hole, or unsupported preview geometry. | Show the shape and retain gemstone preferences. Prompt the customer to use a different study if they want to place stones. An invalid or failed asset cannot be selected. |
| Preview placement | One visible, static body. Finite vertices and in-range triangle indexes. The normalized surface passes a connected, closed, consistently wound single-loop topology check and a through-hole ray test. | Allow illustrative stones on the outer band. Check footprint and overlap before committing. Support pointer ghost, mobile touch, keyboard placement, move and remove. Asset ID, version and revision bind anchors. Generated models have no confirmed symmetry plane, so pair placement stays disabled. The existing fixture pair path still requires a valid mirrored hit. |
| Verified configuration | Requires authoritative body roles, approved regions, scale, materials and settings under G01–G03. | Reserved for a later verified contract. The demo only records normalized preview placements and preferences. |

The two unmodified reference GLBs (`dolphin-ring.glb` and `meshy-ring.glb`, 30,000 triangles each) qualified for preview placement. The body audit inspects the normalized renderer hierarchy and selected mesh path, checks connectivity and winding after seam welding for inspection, estimates the ring axis from the body coordinates and verifies the hole by ray casts. Positions and asset bytes are left intact. An oblique single-loop ring, an open band, a body with an extra visible mesh and a hole-free mesh are covered by offline tests.

## Changes and reuse

| File or group | Change |
| --- | --- |
| `lib/catalog/original-design-draft.ts` and `original-design-workspace.tsx` | Compare canonical full draft snapshots before saving, including material and other configuration. Continue working on the previous selected revision when remote waiting is paused. Restore a pending study without restarting it. Show the remaining attempt count and distinguish text generation from image reconstruction. |
| `app/api/studio/generation/[designId]/[attemptId]/route.ts` and `server/studio-generation/store.ts` | Bind attempt identity to the job, image digests and configured model. Preserve old journal reads and decline replay when the original inputs are unavailable or differ. Persist GLB originals without overwriting different bytes. Verify the digest on newly stored files and apply the stricter binary validation before serving older files. |
| `lib/design-geometry/inspect-studio-glb.ts`, `generated-ring-topology.ts` and `ring-surface.ts` | Validate nested resource references, finite positions, buffer and index bounds, depth and cumulative geometry budgets. Scope a reusable topology and axis audit to generated models and use the existing surface ray casting, anchor binding and placement validation. |
| `components/3d/custom-gemstone-layer.tsx`, `private-shape-workbench.tsx` and `lib/catalog/original-shape-session.ts` | Reuse `StudioRingCanvas`, `CustomGemstoneLayer`, `planPlacement`, `revalidatePlacements`, Studio controls and the editorial ruler. Track undecided, no gemstones, placed and needs review. Show local preview and unresolved intentions in Review. Preserve preferences, while placements and review remain bound to their original shape revision. |
| `lib/generated-ring-topology.test.mjs` and `lib/studio-generation.test.mjs` | Regression cases for geometry classification, invalid placement, conflict detection, provider input binding and immutable assets. |

The tab conflict check is an optimistic read/compare/write bound to local storage. It detects a stale saved copy but cannot guarantee isolation for two writes racing in that same interval. The file journal protects paid attempts locally and still requires an authoritative distributed job store in production.

## Browser evidence

Edge verified desktop widths 1440, 1920 and 1366, a 1440×600 short viewport, mobile widths 390 and 320, reduced motion, keyboard placement, touch placement, ghost preview, cross-tab conflicting edits, pending reload and provider outage, failed asset loading, attempt four unavailable, and revision switching without moving anchors. The browser transport was intercepted and used the authorized reference GLBs. The error log includes the deliberate HTTP 410 asset test. No paid provider task ran.

Nine browser screenshots and their manifest are in `coverage/mf01-ai-d2/MEMORA-AI-D2-screenshots.zip`. The workbench keeps the Living Pavilion scene, six-step ruler, 3D canvas and panel.

All 663 repository tests passed. The read-only browser regression passed five checks covering Product Detail and its existing gemstone selections, fingerprint and SoundWave in Signature Atelier, handoff to Preset Studio and guarded Checkout entry. Generated placement uses the existing illustrative stone swatches. No verified gemstone assortment or SKU compatibility was inferred for arbitrary generated bodies.

## Production blockers

- **G01–G03** need verified materials, measured geometry and fit, authorized setting regions, engraving exclusion zones, and confirmed personalization. The generated body audit and normalized dimensions are preview evidence.
- **G04–G06** still require verified account, owned Custom submissions, Jeweler assessment, Manager quotation and exact acceptance before commerce. “Save concept” saves a local draft.
- **G07** requires authorized live provider verification, durable ownership and queueing, cost reconciliation, approved privacy and reference retention, and release approval. AI-D3 owns text-directed changes to an input image or an existing generated model. Image-to-3D in this phase reconstructs the reviewed images directly.

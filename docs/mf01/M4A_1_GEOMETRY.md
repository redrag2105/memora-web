# MF01 M4A.1 · Shared geometry and custom gemstone placement

## Scope and provenance

Implemented on Web `dev` at HEAD `d2e8ebd47a871b5e5cd1d9f1d99d37359fd8c05b` with the in-progress M4A workspace retained. The only viewer integration is an optional layer in `StudioRingCanvas`. The existing normalization, R3F scene, camera, lighting, orbit, catalog anchors, engraving, fitted views, account gates, drafts and commerce paths keep their existing defaults.

Reviewed [MaiNhanKiet/studio at f94934506bb519a7ddba8963ad23b18fa21b5cc7](https://github.com/MaiNhanKiet/studio/tree/f94934506bb519a7ddba8963ad23b18fa21b5cc7), including `ring-surface.js`, relevant `ring-studio.js` placement behavior, and both listed test scripts. The commit tree had no license or reuse grant for code or assets. The implementation and both procedural GLBs are authored here. The reference served as a behavioral comparison:

| Reference behavior | MEMORA implementation |
| --- | --- |
| RingSurface and detectHole | Validated body selection and indexed raycasting. Central clearance and eight radial wall samples corroborate a cardinal hole axis. |
| evaluateStone and evaluateFree | Pose from the hit triangle, conservative overlap, explicit protected and prohibited volumes, sampled footprint, curvature and wall concerns. |
| followCursor and snapCandidates | Desktop ghost and native tap, with a bounded centerline snap reprojected to the same body. |
| mirror | Reflect about the verified hole center plane, resample the body, and validate the pair as one edit. |
| facetGeometry and settingGeometry | R3F-owned faceted primitive meshes and separate illustrative rim or prongs. The body is never cut or modified. |
| Metadata serialization | Strict custom-placement snapshot. No catalog slot number or fabricated purchasable identity. |

## Coordinates and revision contract

1. Imported mesh vertices remain mesh-local. `normalizeRingObject()` scales the cloned GLB assembly to a maximum dimension of one and centers its bounds. The assembly’s parent is the canonical frame. Preview additions share that parent.
2. Each nested mesh contributes `inverse(frame.matrixWorld) × mesh.matrixWorld`. Points use that matrix. Normals use its inverse transpose and are normalized. World pointer rays use the inverse of the frame transform. The camera pose is independent of saved anchors.
3. A saved anchor contains the node path, node name, face index, point, unit normal and orientation quaternion in the canonical frame. The quaternion maps the gem’s local +Y axis to the outward surface normal. A source revision has a design ID, revision ID and immutable artifact ID.
4. Restore checks identity, rescans the recorded face and validates collisions before displaying the placement. Material edits can keep the same revision. Geometry replacement or topology edits require a new revision. A physical resize requires updated calibration and geometric revalidation even when the mesh topology remains unchanged.
5. Physical scale is verified revision-bound evidence with a calibration ID and positive millimetres per canonical unit. A millimetre-sized placement requires this evidence. Both QA models are uncalibrated and use visual dimensions in normalized units.

The body adapter can take verified node names. Without them it accepts a single eligible static visible mesh. Invisible hierarchies, gemstone/setting/helper roles, ambiguous bodies, skinned or morphing geometry, invalid coordinates and degenerate transforms do not qualify. An unverified hole disables symmetry and centerline snap while a valid surface can still support direct preview. The foundation does not infer roles inside a merged mesh or treat a cardinal-axis heuristic as a general ring-fitting solver.

## Warnings and experimental limits

- **Blocked** covers a ray miss, unavailable or mismatched body, malformed input, insufficient scale for a requested millimetre size, supported overlap checks, explicitly prohibited surfaces and protected engraving volumes. Symmetric placement is an atomic pair. It is blocked if the opposite hit or either placement fails validation.
- **Concerns** include unknown scale or fit, missing footprint samples, curvature, and estimated thin walls. **Valid preview** indicates the supported geometric checks passed. Both classifications carry `technical-review-required`.
- The current normalized-unit sampler requires eight radial hits for a candidate axis with minimum radius `0.07` and a least-to-greatest radius ratio of at least `0.55`. A centerline snap travels at most the smaller of `0.022` units and 45% of the footprint radius. Mirror rays accept a reprojected point within `0.035` units and a normal dot product above `0.75`.
- Four footprint samples sit at 40% of the full visual width or length. A normal dot product below `0.88` flags curvature. A reverse wall sample thinner than the preview depth is a concern. Overlap uses conservative bounding volumes around the preview positions. Protected and prohibited regions are explicit canonical boxes. None of these values is a catalog rule or a jeweler’s specification.

## Development and rollout

Open `http://localhost:5176/qa/geometry` with Next.js in development. The page and its local model routes are gated by `NODE_ENV` and off in production. There are no generation, quotation, cart, checkout or inventory writes. The fixture supports pointer hover, click or tap, keyboard-accessible crown placement, edit, symmetry, removal, clear and undo. Choose **Move** and then tap the target surface to relocate a stone. Drag remains available for orbit. The fixture saves each revision separately in device storage. Source vertices and shared GLB materials stay untouched. The scene owns the declarative preview resources. CPU-only raycast objects dispose their private metadata and material.

Under the Studio amendment, verified supplemental placements retain Preset status. Invalid placement routes to correction. An explicit request to change shape or exceed verified catalog capability is the separate Custom transition. G01/G02/G03 require model/body/scale evidence, authoritative stone compatibility and protected engraving geometry. G05/G06 require a durable owned revision, Jeweler assessment, Manager quotation, exact customer acceptance and checkout eligibility. G07 requires a verified shape-only artifact contract with authorized media, identity and job state. Current manual briefs remain usable.

Rollback can remove the fixture routes and their optional renderer hook. Device fixture snapshots are isolated under `memora:geometry-fixture:v1:` and do not require a commerce migration. The phase provides a reusable local foundation for a separately authorized M4A.2. Production CAD, custom quotations and AI integration remain future work.

## Browser evidence

Chromium desktop at 1440 px verified hover, raycast placement, drag separation, zoom, anchored poses and camera stability, metal changes, editing and moving, pair placement, clear and undo, separate model revisions and reload. After four placement and clear cycles, the R3F renderer returned to the baseline geometry count and the page still had one canvas. Touch taps at 390 and 320 px placed stones and the pages showed no horizontal overflow. No uncaught page errors were recorded. The mobile run used Chromium emulation.

[Classic band](../../coverage/mf01-m4a1/desktop-1440.png) · [Sculptural band](../../coverage/mf01-m4a1/sculptural-1440.png) · [Mobile 390](../../coverage/mf01-m4a1/mobile-390.png) · [Mobile 320](../../coverage/mf01-m4a1/mobile-320.png) · [Assertions](../../coverage/mf01-m4a1/fixture-browser.json)

- Published regression checks used the application’s catalog and official FP/SW sample responses, a fixture account and fixture estimates. Verified the plain PDP purchase controls, a published gemstone selection and its slot ID in the estimate request, the actual FP and SW previews and Signature Atelier, PDP handoff, a single preserved Studio canvas across Configure and Customize, and checkout button eligibility. The first run’s hidden radio and demo-mode selectors were corrected in a targeted rerun. No live cart or checkout transaction was attempted.
- Original retained its own note across reload and kept the note hidden from a second account. [Published and Original regression](../../coverage/mf01-m4a1/regression-browser.json) · [Targeted catalog rerun](../../coverage/mf01-m4a1/regression-gemstone.json)
- Scoped ESLint passed with zero warnings, TypeScript passed, and the complete Node suite passed **643 tests**. The six geometry test groups cover the normalized coordinate frame, nested points and normals, visible body selection, ambiguous and invalid models, orientation, snap and symmetry, overlap and protected zones, physical-scale evidence and rescaling, restoration, stale hits, invalid numbers, and published/custom type separation.

## Changed files for this milestone

| Area | Files |
| --- | --- |
| Domain | `lib/design-geometry/custom-placement.ts`, `ring-surface.ts`, `placement-operations.ts`, `fixture-models.ts` |
| Viewer | `components/collection/public-ring-canvas.tsx`, `components/3d/custom-gemstone-layer.tsx` |
| Development | `app/qa/geometry/page.tsx`, `app/qa/geometry/model/[fixture]/route.ts`, `components/shop/designer/geometry-fixture-workspace.tsx` |
| Tests | `lib/design-geometry.test.mjs` |
| Docs | `docs/CURRENT_STATE.md`, `docs/mf01/BUSINESS_CONTRACT.md`, `API_CONTRACT_GAPS.md`, `MIGRATION_ROADMAP.md`, `UI_UX_GUARDRAILS.md`, this verification |

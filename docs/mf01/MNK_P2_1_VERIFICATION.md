# P2.1 Gemstone Cabinet verification

The comparison baselines are MEMORA `dev` at `79e70de` and MNK `main` at `7624f6b`. Both match their fetched branches. The local `mainflows/LATEST` checkout was unavailable. The checked-in [MF01 business contract](BUSINESS_CONTRACT.md) and [integration contract](MNK_STUDIO_INTEGRATION_CONTRACT.md) governed implementation.

| MNK reference | MEMORA implementation | Status and authority |
|---|---|---|
| `stone-catalog.js` `STONES`, `CUTS` | `ArtisanGemSpecification`, `GemstoneOptionCard` and the existing sample IDs in `artisan-options.ts`. Separate stone and cut controls. | PREVIEW ONLY. B02 owns official combinations and inventory. |
| `stone-catalog.js` `SIZE` and `ring-studio.js` stone specification | Native keyboard and touch slider, `requestedSizeMm`, preserved geometry dimensions. Round uses diameter, oval uses the short axis and square uses a side. The 0.6 to 5.0 mm range is an illustrative capability. | PREVIEW ONLY. `placement-scale.ts` keeps calibrated evidence separate from a measured-hole estimate. A confirmed chart size can change preview scale without changing the request. Unknown scale uses a visual slider only. B01–B03 own production dimensions. |
| `PRONG_4`, `FLUSH`, `evaluateFree` and `settingGeometry` | Existing `prongs` and `flush` values. A render-only recess, bounded probes, curvature and clearance checks, and an inset stone on the supported sample body. Exact revision and shared collision checks apply. | CAPABILITY GATED. Other models retain Flush as an unresolved preference. Rim stays readable as a separate legacy setting. B02–B03 own approved physical seats and machining review. |
| `ring-studio.js` `showGhost`, `snap`, `pair`, `writeStone`, `changeSpec`, `remove`, `clear`, `undoDesign` | Cabinet selection, placement and management states. Shared `CustomGemstoneLayer`, `planPlacement`, `planPlacementEdit` and `undoSurfaceEdit`. | IMPLEMENTED in the sample runtime. Anchors stay revision-bound. Invalid edits keep the saved placement. Pairs remain atomic. The MEMORA limit is 24. |

## Assets and reuse

The ten local WebP thumbnails under `public/showcase/atelier/gemstone-cabinet/` were cropped from one original ImageGen contact sheet. Its prompt is recorded in the [asset brief](#asset-brief). The Product Detail renderer, Pavilion, ruler, panel shell, camera controls, fitting and draft infrastructure were reused. The Flush preview clips the relevant rendered body material locally. It creates no changed GLB or downloadable geometry.

- Cabinet UI and styling changed in `artisan-options.tsx`, `private-shape-workbench.tsx` and `ivory-creation.module.css`.
- Geometry and rendering changed in `custom-gemstone-layer.tsx`, `flush-preview.ts`, `custom-placement.ts`, `placement-operations.ts`, `placement-scale.ts`, `ring-surface.ts` and `surface-collisions.ts`.
- The sample capability and regressions live in `lib/catalog/artisan-options.ts` and `lib/design-geometry.test.mjs`.

## Asset brief

Tool mode was built-in ImageGen. The final assets live in `public/showcase/atelier/gemstone-cabinet/`.

> Create a professional jewellery e-commerce specimen contact sheet of exactly TEN isolated macro product photos, on a perfectly regular 5-column by 2-row rectangular grid on a shared flat warm ivory background #f7f4ee. No visible gridlines, no text, no labels, no numbers, no decorative material. Each equal cell has one centered object, fits entirely within cell with generous padding and soft shadow. All cells use consistent scale, macro optics, softly lit photographic sparkle and restrained luxury. Row 1 from left to right: rich green rectangular step-cut emerald, wine red cushion ruby, midnight blue elongated oval sapphire, white bright round brilliant moissanite, white angular square princess-cut cubic zirconia. Row 2 from left to right: top view of single white round brilliant cut, top view of white elongated oval faceted cut, top view of white square princess faceted cut, angled macro view of a pale gold ring band with one white stone held above it in exactly four visible raised prongs, matching macro view of a pale gold ring band with a small round white flush-set stone inset level into a cavity in the gold with no visible prongs and no bezel lip. Strict equal five columns and two rows, flat background, 3:2 landscape composition.

## Acceptance gate

The P2.1 gate passed before P3 implementation began. Edge verified five types, three cuts, 0.6/1.2/5.0 mm and keyboard input, supported Flush and Prong on the same band, resize and setting edit, placement cancellation, exclusive No gemstones with confirmation, Undo, chart size change, draft reload, On Hand and On Model, canvas identity, reduced motion, touch and 390/320 px layout. The 36-test geometry and draft suite covered estimation, calibrated scale precedence, unapproved Flush, edge probes, mirrored-pair atomicity and collision. [Browser results](../../coverage/mnk-p2-1/cabinet.json) · [Domain results](../../coverage/mnk-p2-1/domain.txt)

A separate Edge run with motion enabled measured the Cabinet state animation at 280 ms. [Motion results](../../coverage/mnk-p2-1/cabinet-motion.json)

| State | Before | After |
|---|---|---|
| Select | [P2 options](../../coverage/mnk-p2/p2-gem-options-1920.png) | [Stone library](../../coverage/mnk-p2-1/cabinet-library-1440.png) · [Cut, setting and size](../../coverage/mnk-p2-1/selection-1440.png) · [390 px](../../coverage/mnk-p2-1/selection-390.png) · [320 px](../../coverage/mnk-p2-1/selection-320.png) |
| Place | [P2 placement frame](../../coverage/mnk-p3/baseline-35.png) · [P2 recording](../../coverage/mnk-p2/artisan-workbench.webm) | [Placement](../../coverage/mnk-p2-1/placement-1440.png) · [Recessed sample](../../coverage/mnk-p2-1/flush-1440.png) |
| Manage | [P2 pair editor](../../coverage/mnk-p2/p2-pair-edit-1920.png) | [Placed stone management](../../coverage/mnk-p2-1/manage-1440.png) · [Recording](../../coverage/mnk-p2-1/page@b0a3c0b74941014d3559cc9b7573522f.webm) |

# Luminous Atelier · Phase 01B

Baseline `c456c76` on `dev`. The shopping Studio uses one catalog controller per ring. Configure renders material, size, gemstones and personalization together. Review is entered from the price summary. The Design Brief links to individual fields and keeps the canvas mounted when switching modes.

| Area | Component ownership |
| --- | --- |
| Configure and repair navigation | `PublicRingEstimate` renders the consolidated sections. `StudioWorkspace` owns the active ring, Review and contextual focus. |
| Material and size | Product Detail and Studio share `PresetMaterialSwatch`, the palette styles and the controlled `PresetSizeWheel`. An incompatible size is cleared for explicit replacement. A custom size goes to the private brief. |
| Gemstones and personalization | The active position keeps the existing catalog, certificate and price checks. Certified inventory and engraving styles use disclosure. Supported personalization packages use compact visual choices. |
| Former polishing plan | The controller no longer offers the selection or requests the separate plan price for new rings. Local drafts are re-estimated without the old selection. A saved cart item's entitlement comes from the authoritative cart seed and retains the existing estimate and revision checks. |
| Viewer | The Studio toolbar has its own row, with a flexible canvas area in fullscreen. Product Detail and Studio use the same fitting-source decision for calibrated geometry and preview-ready configurations. The existing renderer and photographic fitting remain shared. |
| Customize and original designs | The editorial composer saves private notes. Failed gallery thumbnails are removed from the reference strip. Ring 2 has its own configuration and identity. Creative editing stays with the opening preset until ring-scoped notes are available. |

## Visual evidence

| Area | Before | Phase 01B |
| --- | --- | --- |
| Material | [Phase 01 Configure](../../coverage/luminous-atelier-v2/configure-1440.png) | [Metal palette](../../coverage/atelier-01b/section-material.png) |
| Ring size | [Earlier field view](../../coverage/luminous-atelier/tool-size.png) | [Precision size rail](../../coverage/atelier-01b/section-ring-size.png) |
| Gemstone | [Earlier field view](../../coverage/luminous-atelier/tool-gemstone.png) | [Gemstone choices](../../coverage/atelier-01b/section-gemstone.png) |
| Personalization | [Earlier field view](../../coverage/luminous-atelier/tool-personalization.png) | [Personalization cards](../../coverage/atelier-01b/section-personalization.png) |
| Workspace | [Phase 01 Customize](../../coverage/luminous-atelier-v2/preset-1440.png) | [Configure desktop](../../coverage/atelier-01b/configure-1440.png) · [Configure mobile](../../coverage/atelier-01b/configure-390.png) · [Customize](../../coverage/atelier-01b/customize.png) · [Original design](../../coverage/atelier-01b/original.png) |
| Viewer | [Phase 01 On Model](../../coverage/luminous-atelier-v2/on-model-1440.png) | [On Model controls](../../coverage/atelier-01b/on-model-controls.png) · [3D fullscreen](../../coverage/atelier-01b/fullscreen-3d-view.png) · [On Hand fullscreen](../../coverage/atelier-01b/fullscreen-on-hand.png) · [On Model fullscreen](../../coverage/atelier-01b/fullscreen-on-model.png) |

The archived Phase 01 workspace captures were used for comparison. The archived field-specific images are from the preceding Studio presentation. Captures and logs are local evidence files under the Git-ignored coverage directory.

## Verification

- Edge exercised the signed-in preset flow with a fixture session and quote responses. The run checked the four sections, explicitly selected a previously blank ring size, focused the size rail from the Design Brief, entered Customize from the size section, and reached the eligible review state. It also asserted that the recorded new-ring estimate requests omitted the former polishing plan. [Browser evidence](../../coverage/atelier-01b/browser-results.json)
- Layout checks used the seven specified viewports with reduced motion. Viewer checks switched between 3D, On Hand and On Model, checked toolbar and portrait-control rectangles, and verified the figure and canvas height in native fullscreen at 1440 × 900.
- A legacy working draft was recovered and re-estimated without the former plan. A fixture saved cart line showed and re-quoted its existing entitlement without a mutation. Edge also opened Original Design and checked its quotation state. [Legacy and original-design test](../../coverage/atelier-01b/legacy-results.json)
- A second preset was added in the browser. Customize showed the correct active-ring boundary, and reopening Ring 1 restored its existing note. [Multi-ring test](../../coverage/atelier-01b/rings-result.json)
- Entering MEMORA size 20 on a catalog ring opened the private brief. The requested size survived reload and the catalog size stayed unselected. [Custom size test](../../coverage/atelier-01b/custom-size-result.json)
- A delayed GLB still rendered. The same browser run inherited size 12, enabled the supported SoundWave package, excluded Fingerprint for that Bar preset, kept fitting available in Customize, and adjusted skin tone and zoom. [Extended browser evidence](../../coverage/atelier-01b/extended-results.json)
- A separate browser run injected HTTP 503 for the GLB and confirmed the error text and Retry button. [Failure evidence](../../coverage/atelier-01b/model-failure-result.json)
- TypeScript and focused ESLint passed. The Node suite passed 604 tests. The webpack production build generated 106 pages and completed postbuild. [Unit test output](../../coverage/atelier-01b/tests.log) · [Production build](../../coverage/atelier-01b/build-final.log)

## Limits

Custom notes and out-of-catalog sizes are retained in the device draft and still require design review and a separate quotation. The protected post-order workflows retain their own presentation and shared production contracts. The browser evidence uses the public catalog, locally supplied copies of catalog GLBs, and an account fixture. Selected quote requests also use fixtures. An authenticated, owner-backed post-order browser run and live payment authorization require suitable backend records. A material change between differing size ranges or gemstone mappings still needs a catalog case that exposes those transitions.

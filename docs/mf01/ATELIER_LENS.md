# The Atelier Lens

Before this pass, the fitting photographs used Product Detail's in-image controls in the Pavilion. Original Design also resized its narrow-screen stage when switching from 3D to a photograph and unmounted the photo viewer when switching back. Its fitted fixture renders omitted placed gemstones. The widened configuration panel took space from the preview at 1366 px.

## Implementation

| Files | Responsibility |
| --- | --- |
| `components/ui/preview-tools.tsx`, `components/ui/preview-tools.module.css`, `components/shop/designer/editorial/studio-layout.tsx` | Shared keyboard-accessible mode selector, zoom group, rotation action and toolbar footprint. |
| `components/shop/designer/private-shape-workbench.tsx`, `components/shop/designer/editorial/studio-product-stage.tsx`, `components/shop/designer/ivory-creation.module.css`, `components/shop/designer/ivory-atelier.module.css` | Original and Preset viewer integration. Original uses the existing Pavilion, allocates approximately 219 px to the ruler and 376 px to Material at 1366 px, and switches placement to the existing 3D editor. The previous photo choice is available after placement. |
| `components/collection/product/on-hand-stage.tsx`, `components/collection/product/on-hand-stage.module.css`, `components/collection/product/on-hand-skin.ts`, `components/ui/popover.tsx` | Existing calibrated photo compositor with the Studio toolbar outlet, persistent portrait/tone preferences, masked tone adjustment and a dismissible Radix popover. The existing Product Detail overlay remains available in its own gallery. |
| `components/collection/product/on-hand-calibration.ts`, `components/collection/product/preset-product-media.tsx`, `lib/catalog/design-thumbnail-scene.ts`, `components/cart/studio-thumbnail-renderer.tsx`, `components/3d/custom-gemstone-layer.tsx`, `components/collection/public-ring-canvas.tsx` | Shared model/finish/stone source, queued snapshots, and the existing placement meshes. Original photo snapshots consume the verified placements from their revision. The same Three.js materials transition in 3D. |

The male, female and hand masters, exact pixel landmarks, bore calibration, masks and finger occlusion geometry come from the existing Product Detail system. Skin tone grading interpolates each pose's existing exposure settings and affects only the authored masks. Ring pixels come from a separate GLB composite. The reference pose, tone and zoom are presentation state. Material, gemstone placement, size and personalization keep their original Studio state. Failed model matching keeps 3D available and reports which fit calibration is needed.

The photo request is keyed by pose, design source and retry. The previous decoded composite remains visible while the replacement renders, and the latest ready request wins. The 3D canvas remains mounted. Zoom uses the existing anchor-centered framing. Free pan is outside the current fitting engine. Ring size selections are available for configuration and do not rescale a photographic fit. Preset engraving samples remain visible on supported 3D surfaces. Original personalization is an intention until assessed.

## Browser evidence

- [3D View](../../coverage/mf01-atelier-lens/3d-1366.png) · [On Hand](../../coverage/mf01-atelier-lens/hand-1366.png) · [On Model](../../coverage/mf01-atelier-lens/model-female-1366.png) · [Male model](../../coverage/mf01-atelier-lens/model-male-1366.png) · [Skin tone control](../../coverage/mf01-atelier-lens/skin-tone-1366.png)
- [Mobile 3D](../../coverage/mf01-atelier-lens/3d-390.png) · [Mobile hand](../../coverage/mf01-atelier-lens/hand-390.png) · [Mobile portrait](../../coverage/mf01-atelier-lens/model-390.png) · [320 px](../../coverage/mf01-atelier-lens/hand-320.png)
- Edge exercises all three views across seven viewport sizes, from 1920×1080 to 320×568. It verified reset, Escape and outside dismissal, portrait preference, rapid mode interruption, immediate configuration feedback, and the retained 3D canvas. The Original fixture test placed a gemstone on the crown and observed the changed snapshot for that same model. [Studio results](../../coverage/mf01-atelier-lens/browser.json)
- Read-only browser checks covered the Product Detail fitting gallery and its purchase entry, Preset Configure and Customize, and a generated revision with an intercepted local artifact response and no matching calibration. On both portrait masters, sampled face and hand pixels responded to the control while a sampled background pixel and the ring image stayed unchanged. The existing intermittent RouteReveal hydration issue appeared once and the tested flows recovered. [Regression results](../../coverage/mf01-atelier-lens/regression.json)
- Focused ESLint and TypeScript passed. The Node 22 suite passed 668 tests with `--experimental-strip-types`. [Test output](../../coverage/mf01-atelier-lens/tests.log)
- The production Webpack build completed with exit code 0 and generated all 106 pages. [Build output](../../coverage/mf01-atelier-lens/build.log)

The browser checks use the local fixture account and GLBs where appropriate. Physical fit, manufacturing feasibility and purchase eligibility follow their existing contracts. The preview demonstrates photo alignment for the calibrated assets.

## Original Design placement feedback and scroll

An invalid click shows a readable Ruby status directly below the preview controls. The preview stays borderless and a successful placement clears the error. Primary and outlined actions, including the Design New draft action and the composer send control, use the same 12 px corner radius. The Pavilion stays behind the full viewport during native page and panel scrolling. The Gemstones action opens Ring Size without submitting its form. The Ring Size action continues to validate the user's input.

Edge verified the feedback and CTA styles at 1920×1080 and exercised the scrollable workbench at 1440×600, 1024×560, 844×390, 390×844 and 320×568 using a local shape fixture. [Placement error](../../coverage/mf01-atelier-lens/placement-feedback-1920.png) · [390 px scroll](../../coverage/mf01-atelier-lens/pavilion-scroll-390.png) · [Landscape scroll](../../coverage/mf01-atelier-lens/pavilion-scroll-844.png) · [Browser results](../../coverage/mf01-atelier-lens/followup.json)

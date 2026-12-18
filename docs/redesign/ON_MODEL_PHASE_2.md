# MEMORA On Model · Phase 2 pilot

On Model is the third mode in the [Bar Ring Product Detail gallery](http://localhost:5176/collection/aurelia/044cd74f-3d57-46d6-8d6e-08ab9d674b0e?package=NONE). The 3D, On Hand and On Model controls remain pinned above the scrollable photos. The rail chevrons sit at its outside edges and appear only in the directions with more photos.

## Source audit and implementation

| Existing owner | Phase 2 integration |
| --- | --- |
| The collection route resolves the published template and asset. `product-detail-page.tsx` owns variant, size, metal, gemstones, personalization, quote and purchasing. | The existing model URL, finish and gemstone bindings feed the fitted-photo stage. The pilot matches the published Bar UUID and exact GLB URL. Size and personalization continue through their existing configuration paths. |
| `preset-product-media.tsx` owns the thumbnail rail, original 3D canvas, viewing modes and native fullscreen. The media fit hook measures the sticky column. | The same viewer hosts the additional mode without changing its dimensions, scroll policy or purchase areas. The original 3D instance keeps its camera while its rotation pauses under a photo. |
| `public-ring-canvas.tsx` loads and caches GLBs through R3F and normalizes the mesh uniformly. The shared thumbnail queue renders configured captures and caches them as blobs. | Both portraits reuse that queue and its strict gemstone mapping. The normalized ring is rendered with a portrait lighting preset and an orthographic camera. A depth-only finger proxy occludes the back band, and the scene adds a local contact shadow. |
| Phase 1 decodes a local hand plate and alpha mask and paints the selected tone in linear sRGB. | `on-hand-skin.ts` now caches a plate per view and applies the same tone pipeline using calibrated gains per portrait. The shared `on-hand-stage.tsx` owns one tone and zoom preference and retains them across 3D, On Hand and both portraits for the current PDP. |
| Existing presets do not expose a customer engraving artwork preview on this route. | On Model displays the configured ring mesh and stones. Customer engraving remains in its existing authorized workflow. |

Each scene waits for its masked portrait and matching configured ring before replacing the visible scene. The 240 ms transition keeps the previous composition underneath the incoming one. Rapid requests favor the latest selection. A failed portrait can be retried while the last valid photo or the normal viewer stays available. Reduced motion removes the fades and zoom transition.

## Masters and calibration

The two 1536 × 1024 originals were generated for MEMORA with OpenAI ImageGen from a text brief. The repository ships optimized copies. Applicable terms assign output rights as between the user and OpenAI to the extent permitted by law. [OpenAI Terms of Use](https://openai.com/policies/row-terms-of-use/)

| Portrait | Assets | Ring placement on the source image |
| --- | --- | --- |
| Female | [Master](../../public/image/on-model/female-master.webp) · [Skin mask](../../public/image/on-model/female-mask.svg) | Ring-finger center `(989, 717)`, width `64 px`, axis `41°`. |
| Male | [Master](../../public/image/on-model/male-master.webp) · [Skin mask](../../public/image/on-model/male-mask.svg) | Ring-finger center `(1005, 739)`, width `58 px`, axis `33°`. |

The revised points sit nearer the base of the proximal phalanx. Each portrait uses a shallower camera angle to reduce the visible underside at the band ends. The GLB-specific bore and depth occlusion continue to determine the fit. [Bar before](../../coverage/pdp-lunar-ticket/before-female.png) · [Bar after](../../coverage/pdp-lunar-ticket/fit-bar-female.png) · [Signet after](../../coverage/pdp-lunar-ticket/fit-signet-female.png)

An 18 mm bore normalized against the 22.15 mm Bar GLB determines the projection scale for each photographed finger. The masks trace the face, visible neck and hand, with feathered boundaries and separate protection around eyes, hair, lips and nails. Skin changes use masked linear-light exposure and preserve the separate ring render. Portraits decode on demand and are processed in an up-to-1152 px desktop canvas or a 768 px mobile canvas. The two masters total 284,516 bytes before the masks. The buyer's model choice and tone stay in the gallery and are not sent to pricing or checkout.

## Changed files and boundaries

- Gallery and shared controls are in `preset-product-media.tsx`, `preset-product.module.css`, `on-hand-stage.tsx` and `on-hand-stage.module.css`.
- Plate metadata, calibration and processing are in `on-hand-calibration.ts` and `on-hand-skin.ts`. The two WebPs and two masks are in `public/image/on-model/`.
- The existing fitted snapshot path adds portrait lighting in `public-ring-canvas.tsx` and `ring-thumbnail-image.ts`.
- All five published ring presets support On Hand and On Model. Product Detail and the shopping Studio share the calibration in development and production. Each calibration matches the exact template and published GLB. The registry is checked against the storefront template codes at compile time. The photos provide an approximate visual preview. [Signet desktop](../../coverage/on-hand/signet-on-model-1440.png) · [Signet mobile](../../coverage/on-hand/signet-on-model-390.png)
- Edge rendered both fitting modes for every published preset on Product Detail and in Studio. Ring size and empty gemstone seats can remain unselected while previewing the base ring. [Bypass in Studio](../../coverage/on-hand/presets-BYPASS_001_SW-studio-model.png) · [Signet Fingerprint & Gemstone in Studio](../../coverage/on-hand/presets-SIGNET_001_FP-studio-hand.png) · [Geometric Signet in Aurelia](../../coverage/on-hand/geometric-aurelia-model-product.png)

## Rendered evidence

- Female portrait [light](../../coverage/on-hand/model-female-0.png) · [midpoint](../../coverage/on-hand/model-female-50.png) · [deep](../../coverage/on-hand/model-female-100.png)
- Male portrait [light](../../coverage/on-hand/model-male-0.png) · [midpoint](../../coverage/on-hand/model-male-50.png) · [deep](../../coverage/on-hand/model-male-100.png)
- Configured finish [white gold](../../coverage/on-hand/portrait-white.png) · [yellow gold](../../coverage/on-hand/portrait-yellow.png) · [rose gold](../../coverage/on-hand/portrait-rose.png) · [sapphire](../../coverage/on-hand/portrait-stone.png) · [stone removed](../../coverage/on-hand/portrait-no-stone.png)
- Layout [1440 px](../../coverage/on-hand/portrait-page-1440.png) · [1280 px](../../coverage/on-hand/portrait-page-1280.png) · [390 px](../../coverage/on-hand/portrait-page-390.png) · [320 px](../../coverage/on-hand/portrait-page-320.png)

Edge checked ten viewport sizes from 320 to 1920 px, both configured portraits, the fixed controls and zoom/fullscreen, three gold finishes, standard sapphire selection/removal, skin-tone retention across modes, rapid switching and a missing-mask retry. The chevrons appeared at the outer ends only when the rail could scroll in that direction. The main run registered no page errors. [Browser results](../../coverage/on-hand/model-results.json)

In Edge with software WebGL and the live public catalog, initial portrait activation took 5.9 s in the recorded run. Event-to-canvas-submission over 30 tone inputs was 42.7 ms median and 47.3 ms p95. No API requests occurred during the direct tone changes, and the ring snapshot URL was unchanged. These measurements include browser scheduling and are local lab data. Physical mobile hardware and field performance remain unmeasured.

The guest Buy Now check used isolated API fixtures. After changing tone, switching portraits and zooming, the captured cart write retained the chosen size and personalization, excluded presentation fields and navigated to the checkout for the returned draft. The existing Signet On Hand browser check passed as well. [Buy Now fixture](../../coverage/on-hand/model-checkout.json)

A delayed alternate portrait kept the previous model visible. The motion-enabled browser run sampled overlapping opacity with no empty frame during the crossfade. Per-portrait canvas samples found changes on the face and hand and identical pixels on the sampled background and garment. A failed fitted ring capture preserved the 3D mode and purchase controls. [Motion and fallback results](../../coverage/on-hand/model-motion.json)

Focused ESLint, TypeScript, all 589 unit tests and the Webpack production build passed. [Unit test output](../../coverage/on-hand/model-unit-tests.log) · [Build output](../../coverage/on-hand/model-build.log)

## Skin tone photorealism

### Source audit and implementation

| Prior renderer | Updated renderer |
| --- | --- |
| The deep hand grade multiplied linear red, green and blue by values as low as .28, .235 and .21. The portrait gains also compressed highlights. | Seven calibrated exposure and chroma anchors per pose use continuous interpolation. A luminance curve retains a greater share of the source lighting in highlights and deep shadows. |
| Feathered SVG outlines covered broad edges and left nails either untouched or affected by the same grade as adjacent skin. | Aligned PNG masks carry distinct coverage for skin, nail beds and lips. Local edge refinement follows the fingers, collar, ears and hairline. Cuticles and the contours of the lips have gradual transitions. |
| A runtime red/blue warmth and brightness threshold was applied across the portrait mask. | Color sampling is confined to annotated areas during mask authoring. At runtime the grade uses the stored coverage. Eye whites, pupils, clothing and background are protected. |
| Portraits stayed at 768 or 1152 px in fullscreen, while the hand stayed at 1152 px. | Normal previews use 768 px on mobile and 1152 px on desktop. Fullscreen and zoom prepare a 1536 × 1024 frame and swap it in at the current tone. |

The existing photographs provide readable pores, local illumination, natural nail detail and sufficient detail for the largest available preview. Their source files, identity, camera framing and ring fit landmark coordinates remain the baseline. The appearance at 50 retains the original pixels at the selected processing resolution.

The reference photographs informed the range of undertones, highlight strength and midtone saturation. The seven MEMORA anchor positions are 0, 17, 33, 50, 67, 83 and 100. The exposure and hue adjustments were calibrated on each existing master. The source's facial and hand color differences carry through the same grade for that portrait. [Skin tone photography under varying lighting](https://blog.google/company-news/outreach-and-initiatives/diversity/why-inclusive-sets-of-images-help-us-make-better-products/)

The Canvas 2D renderer separates luminance and chroma in linear sRGB, grades the diffuse component with a highlight shoulder and a gentle shadow roll-off, then converts through a bounded sRGB lookup. Coverage weights limit adjustments on nails and lips and soften the skin edge. The paint loop reuses its output and indexed active pixels. The most recent slider value is painted once per animation frame. Decoded assets are retained for the two most recent poses and the active scenes own their processed buffers. The existing ring renderer composites its own image over the photo.

### Review images

- [Previous grades in the browser](../../coverage/skin-tone/browser-before.png) · [Updated grades in the browser](../../coverage/skin-tone/browser-after.png)
- [Original masters, semantic masks and boundary crops](../../coverage/skin-tone/mask-boundary-review.png) · [Fullscreen comparison](../../coverage/skin-tone/fullscreen-comparison.png)
- [Hand anchors](../../coverage/skin-tone/grade-hand.png) · [Female anchors](../../coverage/skin-tone/grade-female.png) · [Male anchors](../../coverage/skin-tone/grade-male.png)
- [Maximum zoom on hand](../../coverage/skin-tone/after-max-zoom-hand.png) · [Female](../../coverage/skin-tone/after-max-zoom-female.png) · [Male](../../coverage/skin-tone/after-max-zoom-male.png)
- [White gold](../../coverage/skin-tone/after-hand-white-gold-18k.png) · [Rose gold](../../coverage/skin-tone/after-hand-rose-gold-18k.png) · [Yellow gold](../../coverage/skin-tone/after-hand-yellow-gold-18k.png)

The darkest hand grade retains knuckle creases and nail detail. The portrait review at original size caught hard boundaries at the forehead in the first revised matte. A second pass refined the hairline using locally sampled strands. The mask sheet records the finger gaps, pupils, brows and the revised hairline. At maximum zoom, the source resolution and baked lighting set the limit on photographic detail.

### Files and reproducibility

- `lib/ui/skin-tone-grade.ts` owns the grade, anchor interpolation and indexed pixel loop. `lib/skin-tone-grade.test.mjs` checks the original pixels, anchor continuity and the actual mask assets.
- `on-hand-calibration.ts` maps the three masks. `on-hand-skin.ts` decodes and prepares the plates. `on-hand-stage.tsx` manages their resolution and paint lifecycle. `preset-product-media.tsx` primes the two visible preview destinations on intent.
- `public/image/on-hand/hand-skin-regions.png`, `public/image/on-model/female-skin-regions.png` and `public/image/on-model/male-skin-regions.png` are built with `node scripts/build-skin-tone-masks.mjs`. The generator uses the source WebPs and existing SVG paths alongside corrected semantic regions.
- See the [test and performance results](QA_REPORT.md#on-hand-and-on-model-skin-tone).

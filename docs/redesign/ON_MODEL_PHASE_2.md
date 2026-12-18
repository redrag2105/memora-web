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
- Bar Ring and Signet Fingerprint Classic support On Model. Each portrait uses the matching GLB's normalized bore and offset. The feature inherits the On Hand pilot gate, with development enabled by default. The photos provide an approximate visual preview. [Signet desktop](../../coverage/on-hand/signet-on-model-1440.png) · [Signet mobile](../../coverage/on-hand/signet-on-model-390.png)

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

# MEMORA On Hand · Phase 1

The pilot now includes the published [Signet Fingerprint Classic](http://localhost:5176/collection/aurelia/d640d39d-c5d3-472c-9a25-b6119c662fd0) alongside the Bar Ring. The Signet uses the verified `SIGNET_002_FP.glb` with its own normalized bore and vertical offset. Other presets still require individual calibration.

The pilot runs on `dev` for the published [Memora Bar Ring – Soundwave Edition](http://localhost:5176/collection/aurelia/044cd74f-3d57-46d6-8d6e-08ab9d674b0e?package=NONE). Production builds keep the pilot disabled unless `MEMORA_ON_HAND_PILOT=true` on the server. The preset ID and the exact published model URL both have to match the calibration. The shopper can open On Hand as a guest.

## Source audit and implementation

| Existing path | Phase 1 integration |
| --- | --- |
| `product-detail-page.tsx` owns the selected variant, validated size, personalization and compatible stones. | It passes the existing preview color and stone inputs to the gallery. The skin tone is local to the hand view. Quote, bag, deposit, order and checkout operations use their current inputs. |
| `preset-product-media.tsx` owns mode selection, captured angles, visibility-aware rotation and native fullscreen. | It pins 3D and On Hand above the photo list for the calibrated preset. The hand layer fades over the previous view in 220 ms and keeps the stage dimensions. The 3D instance retains its camera and pauses while covered. |
| `use-preset-media-fit.ts` sizes the desktop gallery inside the sticky column. The navbar owns its own motion. | The same section, measurement, sticky regions and navbar remain in use. The slider is vertical inside the stage on desktop and horizontal below the hand on mobile. |
| `public-ring-canvas.tsx` loads GLBs through R3F `useLoader`, normalizes bounds to the longest dimension, and shares Studio lighting and gemstone binding. | A calibrated orthographic snapshot of the same model renders in the shared thumbnail queue. Existing views keep the ordinary fitted crop and their original camera. |
| `studio-thumbnail-renderer.tsx` runs one offscreen renderer with a bounded Blob cache. | The fitted render keeps its full alpha frame and receives priority over queued angle images while a shopper is waiting for On Hand. The same cache keys the result by calibration, URL, material, stones and anchor metadata. |

## Hand plate and calibration

- `public/image/on-hand/hand-master.webp` is a full-resolution 1536 × 1024 WebP export of a fixed studio-light hand image created with OpenAI ImageGen for this feature. The generation used a text brief and a synthetic hand. The applicable OpenAI terms describe ownership of output as between OpenAI and the user, subject to applicable law. [OpenAI Terms of Use](https://openai.com/policies/row-terms-of-use/)
- `skin-mask.svg` traces the skin and cuts out all five nails. Its feathered edge preserves softer transitions. The Canvas 2D compositor loads and decodes the plate and mask once per page session. It applies masked gains in linear sRGB and a highlight roll-off for lighter tones. Alpha-weighted boundary pixels blend in the same color space. The ring, stones, nails and background are outside that operation.
- `on-hand-calibration.ts` pins the ring to the measured ring-finger center at plate coordinates `(697, 370)`. The local axis is approximately 35° and the finger measures 104 px across at the anchor. That width and the normalized 18 mm bore of the Bar GLB determine the roughly 282 px square projection. The Bar GLB uses an XY ring plane and a +Z bore axis, with the face at +Y. The orthographic camera views the face from +Y with a small +Z bias. A bore-sized depth-only proxy hides the back of the band. Geometry scales uniformly and the selected ring size never applies an unvalidated visual resize.
- `on-hand-stage.tsx` keeps one plate per viewer and provides the native range, fixed-photo zoom and fullscreen. During dragging it submits at most one skin paint per animation frame. There are no camera permissions or requests per slider update. The selected tone survives material changes and switching back to 3D within the product page.

## Support boundaries

- The pilot accepts only the configured stones the existing renderer can place. Missing mappings or required selections, a missing hand asset, or an unavailable renderer lead back to the normal viewer. Other presets keep their existing 3D and photo views.
- The live PDP currently has no customer engraving artwork to render. Selecting FP or SW keeps the existing configuration and purchase rules. The visualization uses the base GLB without adding personal or sample engraving. The preview provides a visual comparison and has no measured fit claim.
- Camera try-on, customer photo upload and On Model are outside Phase 1.

## Evidence and measurements

Microsoft Edge with software WebGL rendered the live public PDP on local Turbopack. The 1440 × 900 run verified the initial 3D view, the mode switch, slider keyboard input, three gold materials, stone selection and removal in both settings, zoom, fullscreen, and return to 3D. A canvas comparison confirmed that sampled nail and background pixels were unchanged while a skin pixel changed. The ring used the same snapshot URL throughout the tone changes. The 390 × 844 touch emulation changed the tone by tapping the track, and 320 × 600 retained readable tabs and no page overflow. An aborted mask request retained the normal 3D view. No browser runtime errors were reported in the desktop run.

In that local sample, first activation reached the ready ring in about 1.9 s. Across 45 tone inputs, event-to-canvas-submission was 42.3 ms median and 52.5 ms p95, with zero API requests during those inputs. These are local software-rendering measurements. Input hardware and GPU timings on physical mobile devices remain unmeasured. The WebP and mask total 113,789 bytes before HTTP compression.

- [Desktop and midpoint](../../coverage/on-hand/desktop-medium.png) · [Light tone](../../coverage/on-hand/tone-light.png) · [Intermediate tone](../../coverage/on-hand/tone-intermediate.png) · [Deep tone](../../coverage/on-hand/tone-deep.png)
- [White gold](../../coverage/on-hand/metal-white.png) · [Yellow gold](../../coverage/on-hand/metal-yellow.png) · [Rose gold](../../coverage/on-hand/metal-rose.png) · [Two gemstones](../../coverage/on-hand/two-gemstones.png)
- [Mobile](../../coverage/on-hand/mobile.png) · [320 px stage](../../coverage/on-hand/mobile-320.png) · [Browser results](../../coverage/on-hand/results.json)

Focused ESLint and TypeScript passed. The unit suite ran with `node --experimental-strip-types --test --disable-warning=MODULE_TYPELESS_PACKAGE_JSON 'lib/*.test.mjs'` on Node 22.17.0 and passed 586 tests. This runtime requires `--experimental-strip-types` for the repository's `.mjs` tests to load their `.ts` imports. [Unit test output](../../coverage/on-hand/unit-tests-with-strip.log)

`npm run build -- --webpack` passed compilation, type checking, static generation and standalone packaging. The first build exposed a pre-existing global-only selector in the PDP CSS module. Its move to `app/globals.css` retained the same media query and selector. [Production build output](../../coverage/on-hand/build-final.log)

The existing Add to bag browser checks passed for guest desktop and account mobile against isolated API fixtures. Each double click issued one write, showed one toast and advanced the cart badge after acknowledgment. The count persisted on reload. This browser run did not submit a real order or payment. [Cart regression results](../../coverage/pdp-shopping-v2/notifications.json)

## Changed files

- `app/(marketing)/collection/[id]/[productId]/page.tsx` and `components/collection/product/product-detail-page.tsx` gate the pilot and pass the current preview inputs.
- `preset-product-media.tsx`, `preset-product.module.css`, `on-hand-stage.tsx`, `on-hand-stage.module.css`, `on-hand-calibration.ts` and `on-hand-skin.ts` integrate the mode and the photographic compositor in `components/collection/product/`.
- `components/collection/public-ring-canvas.tsx`, `components/3d/ring-thumbnail-image.ts`, `components/cart/studio-thumbnail-renderer.tsx` and `lib/catalog/design-thumbnail-scene.ts` extend the existing snapshot path.
- `app/globals.css` holds the existing short-viewport AI consultation selector so Webpack can compile the PDP stylesheet. `public/image/on-hand/` supplies the hand plate and editable skin mask.

# Memora · Phase 03.3B recessed engraving

Phase 03.4 reuses Studio model and gemstone rendering for configured thumbnails. The Studio retains the recessed PBR sample preview. Cart package data does not provide the saved sample style, so thumbnails show the verified ring and gemstones. [Thumbnail lifecycle](STUDIO_SAVE_THUMBNAIL_AND_UX_REPORT.md)

Baseline `4977bb9d7ba1d35c33e7f5d44d074a42d88c8f92` on `HungND`. The rendering patch is scoped to the Published Studio engraving path. The existing Save and Draft Recovery working-tree changes remain separate.

## Implementation

Published Studio renders through `StudioProductStage`, `StudioRingCanvas` and `BaseRing`. Its former `MeshBasicMaterial` overlay rendered a fixed brown mask with depth bias. The depth bias prevented coplanar ordering artifacts. Lighting did not affect the overlay itself. The legacy `RingModel` in `components/shop-3d/` uses a separate bump and normal pipeline and is outside this change.

| Stage | Current behavior |
| --- | --- |
| Input and placement | Official SVG codes, API defaults, sanitization, decoding, authored mesh and UV metadata, aspect ratio, rotation and triangle coverage checks |
| Profile | One 1024² RGBA8 texture. R and G encode the signed gradient of a recessed height field. B stores recess coverage. Antialiasing and a one-texel gradient filter preserve the fine silhouette. |
| Texture | Non-color data, `flipY=false`, linear trilinear mipmaps, anisotropy 4. About 4 MiB for the base level and 5.33 MiB with the full mip chain. |
| Scale | Depth capped at 0.035 mm and 1.8% of the smaller physical footprint dimension. Authored mm-per-UV converts depth to UV space. The shader uses the rendered surface derivatives to account for normalized model scale, orientation and UV stretching. Wall slope is capped at 0.68. |
| Surface | One isolated clone of the ring surface's PBR material. Perturbation follows Three's authored normal/bump stage. Local roughness rises by at most 0.12 and the recess floor uses at most 8% metal-relative darkening. The clone shares the working ring color across its existing GSAP tween. |
| Switching | In-flight requests are cancelled on replacement. A verified texture stays until its replacement is ready within the same ring and package. The texture uniform swaps with one material program. Changing ring identity, removing the package or unmounting clears the effect and disposes its resources. |

The Studio keeps roughness **0.24**, metalness **0.87**, environment intensity **1.15** and environment resolution **128**. The WebGL comparison also tried roughness **0.20**, metalness **0.96** and resolution **256**. The alternate produced a stronger sweep of reflection over the surrounding metal with little improvement to fine surface detail. Existing lighting kept the engraving readable and avoided the extra environment resolution. [Existing lighting](../coverage/phase033b/lighting-existing.png) · [Alternate lighting](../coverage/phase033b/lighting-alternate.png)

## Visual verification

The A/B harness loads the actual baseline implementation from Git and the current renderer modules, with the same official SVG and GLB bytes, material, camera and procedural lighting for each pair. The shots use close framing to inspect the groove at 0°, 30° and 60°. The orbit check frames both directions in motion. Hairline and Natural remained legible at the tested close-up and grazing angles. Their edges gained directional highlights and shadows while the surrounding gold retained its reflection. Some thin ridges fade at wider framing or in uniform reflection, where the mipmaps average detail.

| Model | Official samples rendered in WebGL | Example |
| --- | --- | --- |
| `BAR_001_SW` | Classic, Hairline, Oscilloscope | [Hairline](../coverage/phase033b/new-BAR_001_SW-HAIRLINE.png) |
| `BYPASS_001_SW` | Classic, Hairline, Oscilloscope | [Oscilloscope](../coverage/phase033b/new-BYPASS_001_SW-OSCILLOSCOPE.png) |
| `SIGNET_001_FP` | Natural, Circle, Heart, Square | [Circle](../coverage/phase033b/new-SIGNET_001_FP-CIRCLE.png) |
| `SIGNET_002_FP` | Natural, Circle, Heart, Square | [Natural](../coverage/phase033b/new-SIGNET_002_FP-NATURAL.png) |
| `SIGNET_003_FP` | Natural, Circle, Heart, Square | [Heart](../coverage/phase033b/new-SIGNET_003_FP-HEART.png) |

| A/B framing | Bar · Hairline | Signet Classic · Natural |
| --- | --- | --- |
| Front | [Before](../coverage/phase033b/before-BAR_001_SW-front.png) · [After](../coverage/phase033b/after-BAR_001_SW-front.png) | [Before](../coverage/phase033b/before-SIGNET_002_FP-front.png) · [After](../coverage/phase033b/after-SIGNET_002_FP-front.png) |
| 30° | [Before](../coverage/phase033b/before-BAR_001_SW-30.png) · [After](../coverage/phase033b/after-BAR_001_SW-30.png) | [Before](../coverage/phase033b/before-SIGNET_002_FP-30.png) · [After](../coverage/phase033b/after-SIGNET_002_FP-30.png) |
| 60° | [Before](../coverage/phase033b/before-BAR_001_SW-60.png) · [After](../coverage/phase033b/after-BAR_001_SW-60.png) | [Before](../coverage/phase033b/before-SIGNET_002_FP-60.png) · [After](../coverage/phase033b/after-SIGNET_002_FP-60.png) |
| Mobile 390 px | [Before](../coverage/phase033b/before-BAR_001_SW-mobile.png) · [After](../coverage/phase033b/after-BAR_001_SW-mobile.png) | [Before](../coverage/phase033b/before-SIGNET_002_FP-mobile.png) · [After](../coverage/phase033b/after-SIGNET_002_FP-mobile.png) |

Catalog color comparisons used the existing values for [Yellow Gold](../coverage/phase033b/metal-yellow.png), [Rose Gold](../coverage/phase033b/metal-rose.png), [White Gold 14K](../coverage/phase033b/metal-white-14.png), [White Gold 18K](../coverage/phase033b/metal-white-18.png) and [Platinum](../coverage/phase033b/metal-platinum.png).

## Performance and checks

Chromium with SwiftShader rendered the 960×620 desktop and 390×490 mobile harness. The measurements below describe this standalone A/B run. Timings include host scheduling and may include a first-use program compile. They do not establish hardware GPU frame rates.

| Case | Draw calls old → new | Triangles old → new | Live textures old → new | First engraving frame old → new |
| --- | ---: | ---: | ---: | ---: |
| Bar · Hairline | 4 → 3 | 30,228 → 29,220 | 4 → 4 | 98.3 → 20.4 ms |
| Signet Classic · Natural | 4 → 3 | 28,876 → 28,320 | 4 → 4 | 21.6 → 10.9 ms |

Initial model-load samples were 339 ms for Bar and 664 ms for Signet Classic in the same harness. Warm swaps across twenty changes retained four live textures and six programs. Median texture preparation for those swaps was 151 ms. Clearing personalization restored the exact original material and released the active engraving texture. The app continues to render on demand except when the customer enables auto-rotate. [Raw timings and resource counts](../coverage/phase033b/webgl-metrics.json)

Strict audit passed across **5 GLBs, 28 gemstone previews and 18 sample footprints**. WebGL verified the 18 combinations separately from the metadata audit. The test suite exercises recess direction, transparent texels, UV row order, non-color filtering, invalid metadata, material isolation, restoration, asynchronous cancellation and disposal. [Strict asset audit](../coverage/phase033b/asset-audit.json)

Scoped ESLint, TypeScript, all 527 automated tests, the production Webpack build and `git diff --check` passed. Chromium ran the built Published Studio with official assets and controlled Cart/estimate data. Bar and Signet Classic covered all seven styles at desktop and 320–390 px, retained the Sapphire, and retained the same Canvas and zoomed view until delayed styles were ready. Changing styles issued no additional estimate or GLB requests. NONE removed the engraving while keeping the gemstone. [SoundWave log](../coverage/phase033b/final-SoundWave.log) · [Fingerprint log](../coverage/phase033b/final-Fingerprint.log)

The two-ring browser scenario also passed with an intentionally delayed sample. The sample stayed on Ring 02, and removing either ring preserved the other ring's preview. [Two-ring browser log](../coverage/phase033b/rings.log)

This is a surface-shading preview. It preserves the authored silhouette and does not simulate manufactured geometry or user artwork. Physical device GPU timings and production engraving fidelity remain outside this check.

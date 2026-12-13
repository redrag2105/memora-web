# Renaissance · Luminous Identity

## V2 · Flagship landing

The active homepage follows the [seven-scene plan](V2_SCENES.md) on top of `84bfcd4676bccd8668a39d214ef704e4bbba89b3`. Manrope leads the display, controls and reading copy. Newsreader italic carries the hero's second line. The cutout ring and slate contact move as one physical plane. The cobalt atmosphere and foreground light drift independently with a single desktop ScrollTrigger. Narrow portrait layouts frame a separate crop, and short landscape layouts keep the primary action above the bottom of the first viewport. The heading and CTA start visible. Live reduced motion reverts the GSAP context.

Trace to Metal holds one blank ring at the same camera angle throughout. The same authored SVG path changes scale and position as it aligns with the ring face, then gains an engraved shadow and a progressively drawn stroke. Fingerprint and SoundWave use synthetic paths. The catalog's four distinct chapter plates now share one user-controlled stage, which keeps the last decoded image through loading and retry.

| V2 asset | Provenance and purpose |
| --- | --- |
| `v2-signet.webp` and `v2-signet-mobile.webp` | Built-in ImageGen isolated platinum signet engraved with curved grooves and resting on jagged slate, with a cobalt rim light. Both WebPs retain real alpha. The 1320-wide desktop plate is 142 KB and the 720-wide crop is 81 KB. The original V1 shot provides a fallback. |
| `v2-blank-signet.webp` | Built-in ImageGen isolated front-facing blank platinum signet, with a flat oval face registered to the SVG artwork. Used as one image across Trace, Atelier and Memory. 96 KB at 880 square. |
| `v2-roseraie.webp` and `v2-lumiere.webp` | Built-in ImageGen studies. Rose metal on blush limestone and a pale faceted signet with lavender reflection on grey porcelain. Compressed to 1120 px. |
| `/memory-kit/v1/pocket-sunshine/thumbnail.webp` | Existing public Pocket Sunshine template sample. The poster gives a recognizable example of a private Digital Memory without accessing a saved card or initiating a camera session. |

The Atelier prototype shows two illustrative lighting treatments of a single ring image. The public R3F catalog renderer was reviewed for reuse. Integrating a real model requires a validated public model and finish mapping, lazy activation, bounded DPR, accessible rotation and cleanup measurements. The image-based chapter keeps those costs off the flagship and leads to real designs through Collection.

V2 retires the V1 fingerprint and SoundWave macro images and the Memory handover photo. The original hero photography remains the image-error fallback. The V1 provenance below records the archived composition.

## V1 art direction and provenance

The brief delegates creative direction across Memora Customer Web. It specifies the Luminous Identity palette and describes the visual reference raster. The attachment for this session contained the brief as text. Color and lighting decisions use its five exact colors and the supplied descriptions.

## Three compositions

| Direction | First frame and page grammar | Signature | Cost and disposition |
| --- | --- | --- | --- |
| Sculptural signet | One large signet under directional blue light. Asymmetric display type on the quiet part of the image. Natural scroll from dark campaign to an engraving demonstration, a bright showroom and an intimate closing scene. | Reveal the physical cut from a personal trace, with a native slider and two example sources. | Selected. Art-directed WebP plates and a small client component deliver the concept without a rendering dependency. |
| The personal archive | A sequence of close crops of hand, metal and engraving. Image captions and an index link the campaign to individual stories. A full-width still gives way to a specimen wall. | The reader matches a trace with an object by opening a specimen. | Photography and copy depend on an authorized campaign library. Keep the specimen board as a possible Collection presentation. |
| Luminous workbench | Pale stage with a ring centered over a luminance gradient, left rail for finish and a contextual compare mode. Desktop workspace becomes a touch-first stepped path on small screens. | The visitor rotates the product through a controlled inspection light. | Candidate for Studio. Requires authored environments and published models, with a poster fallback and measured GPU budget. |

## Flagship sequence

The first frame establishes desire through the signet silhouette and material. The porcelain chapter makes the idea legible through touch, pointer and keyboard input. The user directs the emotional peak by revealing metal detail from a trace. The Glacier chapter provides a path to real collections. The Memory chapter connects the object to an account feature. The final CTA opens the existing collection path to Studio.

The hero has a photographic product plane, a gradient for text legibility, and semantic foreground content. The art-directed mobile crop shifts ownership to the object between title and description. The scroll score is a single bounded photographic drift on supported desktop browsers. The signature is driven directly by the range value. The full page remains available with reduced motion, JavaScript disabled, or without WebGL. The range and sample switch require JavaScript.

## Token and type decisions

- Deep Ocean `#142B40`, Lapis `#2149B5`, Porcelain `#F8F6F1`, Glacier `#DCE5ED` and Brushed Gold `#BC925E` are defined in [the Luminous tokens](../../app/luminous-tokens.css). Porcelain and Glacier shape the page; Lapis identifies interaction and blue light; Gold identifies the material and reveal boundary. The header and footer use the brief's directional gradients.
- Manrope provides a heavy display and readable navigation. One Newsreader italic phrase adds contrast in the campaign. The Vietnamese WOFF2 subsets include `₫`. Both fonts are locally served under their respective SIL Open Font Licenses.
- The campaign uses 76–160 px desktop headline size and 46–84 px at the mobile breakpoints. Gutter starts at 16 px on small phones. The range reserves 44 px. Product controls use native semantics. The Storefront navigation continues to manage route and modal behavior.
- Migrate tokens route by route. Geometry, gemstone and metal values, authorized Memory artwork and payment QR assets retain their domain-specific colors. Three.js r182 and R3F 9.6 remain the runtime baseline for Studio work.

## Art and editorial sources

| Asset | Role | Source and status |
| --- | --- | --- |
| `public/showcase/luminous-signet.webp` | Campaign hero, 1536 × 1024, 117 KB | Original ImageGen signet study. Prompt directed a brushed platinum signet, abstract curved engraving, slate, navy and cobalt lighting, with a quiet left third. |
| `public/showcase/luminous-signet-mobile.webp` | Mobile crop, 820 × 667, 63 KB | Optimized crop from the same original with the whole signet in view. |
| `public/showcase/fingerprint-macro.webp` | Fingerprint illustration and Memory feature, 1120 × 625, 43 KB | Optimized from the existing repository campaign image `ring-fingerprint-gold.jpeg`. No owner record is involved. |
| `public/showcase/soundwave-macro.webp` | SoundWave illustration, 1120 × 630, 56 KB | Original ImageGen studio macro. Prompt specified a brushed gold bar signet with a synthetic line of irregular vertical waveform cuts on navy slate. |
| `public/showcase/aurelia-study.webp`, `nocturne-study.webp` | Collection editorial links | Original ImageGen studies. Aurelia uses a brushed gold signet on travertine. Nocturne uses raking light on a cool-toned grooved band and slate. The linked collections show catalog availability and pricing. |
| `public/showcase/memory-handover.webp` | Digital Memory handoff | Existing `ring-finished.png` optimized as a WebP. The navy tray and hands bring the last scene back to the person receiving the ring. |

Campaign and engraving samples are illustrative. The ring renders in product detail and Studio depend on published catalog assets. The new homepage requires no additional backend endpoint, privacy permission or public data write.

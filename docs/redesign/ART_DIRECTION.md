# Renaissance · Luminous Identity

## V5 · Soft Radiance

First Encounter uses a gently smiling portrait, champagne silk and a visible gold signet on the right. Navy silk continues across the left reading area. The two headline lines retain Manrope and Newsreader. The display group puts the description and the Collection link directly below them. Phone photography reframes the same campaign concept around the smile, hand and ring, with copy below the photo. The editorial comparison used the saved V4 scroll recording and the earlier Soft Human study, which informed the expression and warm light.

| Asset | Art direction and delivery |
| --- | --- |
| `public/showcase/v5-soft-radiance.webp` | ImageGen landscape with a real-texture portrait, relaxed hand by the face, warm signet and champagne silk. An ImageGen retouch increased the readability of the signet. 1536 × 1024, 56 KB. |
| `public/showcase/v5-soft-radiance-mobile.webp` | Independently composed portrait from the same visual reference, with its own localized jewelry retouch. 800 × 1200, 52 KB. |

The WebPs contain campaign art only. The previous V4 hand portraits were retired. The existing menu detail still serves the rounded storefront navbar. The silver signet remains the real Trace to Metal demonstration. It is presented as a separate chapter from the campaign's conceptual gold ring.

### Curtain score

The hero and the actual Trace section share one sticky grid area. The native scroll range is 68% of the viewport on desktop and 52% on supported portrait layouts. The initial hero is fully readable, and its opening settles the photograph and reveals the two headline lines over about one second. The photo stays framed through the midpoint of the curtain. An asymmetric SVG crop then carries the full image upward along with the retreating edge. The incoming chapter uses Glacier-influenced illumination within its own blue composition.

At about 15% the lower edge reveals the actual Trace surface. By 35% the product stage is partially exposed. At 50% the curtain splits the visible area between the two chapters. Around 75% the engraving example dominates as the portrait clears the edge. At completion the hero leaves the interaction plane and the sticky pair releases into normal document scroll. One instance of Trace owns the Fingerprint, SoundWave and range controls. The jump target maps to complete reveal in the enhanced scene, and direct links, reduced motion and short viewports use the normal-flow chapter.

## V4 · Warm Luminous Luxury

Starting from `d1d9c4794a036bbb3b7965a83b5f0148591b75ed`, First Encounter uses **The Intimacy of Touch**. In the rendered Soft Human study, the smile adds warmth and the face draws the eye first. In the selected study, the hands express the relationship while the champagne-gold signet is the brightest, sharpest point. A single continuous navy silk setting gives the left-hand copy room and connects the artwork to the section edge. Manrope and Newsreader, the official MEMORA lockup and the Luminous palette carry through the hero and menu.

| Art | Use and provenance |
| --- | --- |
| `v4-silk-touch.webp` | ImageGen landscape of two hands touching over silk. Warm skin, one oval signet and fan-shaped engraving. 1536 × 1024, 62 KB. |
| `v4-silk-touch-mobile.webp` | Independently framed ImageGen portrait of the same gesture. The fan-shaped engraving was matched to the desktop reference in a targeted edit. 800 × 1200, 62 KB. |
| `v4-silk-detail.webp` | ImageGen study of the same conceptual signet on silk, framed for the expanded menu. 1050 × 700, 46 KB. |

The three images are illustrative, and only one responsive campaign plate is requested in the hero. The menu detail is a separate still. The photographic fallback uses the existing signet plate. The V3 portrait and macro files were retired from the runtime. Trace to Metal begins with its distinct silver demonstration ring and the existing authored Fingerprint and SoundWave examples.

### Unfold the Memory

| Scroll beat | Composition |
| --- | --- |
| Opening | The complete campaign and CTA paint together. A 5 px opening settle moves the photo and the Newsreader line on their own wrappers. |
| 0–58% | The copy scrolls with the document. Desktop art has a slight counter-travel with up to 1.045 scale. The hands and ring stay in the same photographed plane. |
| 58–100% | The curved lower crop moves a short distance through the photographed silk. Trace to Metal's heading and stage come into view together as the campaign scrolls away. |
| Phone and short landscape | The artwork follows native scroll with up to 7 px of counter-travel. Portrait uses its own composition. The crop and section height remain stable. |

One responsive ScrollTrigger owns the photo and crop. Normal-flow geometry carries the transition, with zero added scroll runway and no duplicate portrait or engraving overlay. The reduced-motion view uses the full static campaign with direct chapter access. The navbar draws its original 0, 32 and 24 px radii using the existing state machine. Expanded navigation uses lighter type, a closer two-column arrangement and one jewelry detail.

## V3 · Intimate Luminous Campaign

The First Encounter revision works from `4aa202674b049c8bab8b5a1d3f77b846f147de3e` on `dev`. Two browser-rendered studies use the same new typeset and CTA with the human portrait and the V2 sculptural signet. The portrait puts the hand and engraved ring in the same frame as the person, in line with the brief's fashion direction. The sculptural study remains a comparison in the QA evidence. Reference 03 was supplied as a written art direction.

At 1440 px the copy aligns to a 77 px gutter and sits in a single group. Manrope 680 leads at 84 px with a 1.045 line height. Newsreader italic sits on its own 1.08 line with a measured line gap. The supporting paragraph precedes a 260 × 58 px Porcelain CTA. The compact layout uses the art-directed phone crop above the group, with about 42 px type and a 54 px control at 390 px. The short-height landscape layout puts copy and jewelry on the same horizontal field.

### Adaptive brand identity

`MemoraBrandLogo` renders artwork by tone and lockup. Use `porcelain` on the navy navigation gradient, `ocean` on Porcelain or Glacier, `gold` for the flat Brushed Gold tone and `metallic` for the source finish. `horizontal`, `stacked`, `symbol` and `wordmark` use proportionate crops of the same asset. The standalone mark includes the original four-point star. CSS masks apply the semantic color to the three shared alpha assets. Metallic retains the original color channels. Brand links give the artwork a name through the link itself.

Home uses the Porcelain horizontal lockup in the initial header and expanded menu where it fits, and the original symbol in compact navigation and at 360 px and below. Footer uses the stacked metallic signature. The favicon puts the original symbol on Deep Ocean at 16, 32 and 48 px. The Home header shares its grid with the hero and reveals rectangular backgrounds for action feedback. Existing legacy logo consumers on utility headers, checkout, Studio and documents retain their current migration boundary. The old `public/image/logo.png` remains outside the V3 brand asset pipeline.

| Asset | Provenance and runtime use |
| --- | --- |
| `public/brand/memora-logo-master.png` | User-supplied 4096 × 2048 RGBA PNG, preserved byte for byte, 1,281,061 bytes. Its SHA-256 starts `3BA0B50E28B781FC`. Production lockups use derivatives. |
| `memora-lockup.webp`, `memora-symbol.webp`, `memora-wordmark.webp` | Transparent bounds cropped directly from the PNG. The three WebPs measure 720 × 366, 350 × 205 and 520 × 60. Approximately 48 KB, 17 KB and 17 KB. The master artwork keeps its original margins. |
| `app/favicon.ico` | Three raster sizes from the original symbol alpha. Porcelain ink on Deep Ocean supplies stable contrast. |
| `public/showcase/v3-portrait.webp`, `v3-portrait-mobile.webp` | ImageGen concept portrait, natural warm skin, cobalt rim and one champagne-gold oval signet with curved grooves. The portrait crop preserves the same hand and ring. Desktop WebP is 59 KB and the 760 px phone crop is 39 KB. |
| `public/showcase/v3-macro.webp` | ImageGen edit derived from the portrait, with the same finger, plate orientation, warm grazing highlight and lower-right engraving grooves. 97 KB at 1440 × 960. These plates are illustrative campaign imagery. |

### Motion and scene boundary

The photographic plane keeps the face, fingers and ring together. A distinct backdrop and foreground floor shade shift at different rates. Native scrolling advances a sticky artwork stage for an additional 59% of the desktop viewport when the macro decodes, while the copy scrolls away in normal document coordinates. Mobile uses a shorter unpinned sequence. The initial campaign sits in server-rendered markup and the entrance only settles its photo, light and accent line.

At 0–20% the layers separate. At 20–45% the portrait closes toward the ring. At 45–75% the matched macro takes over. From 66% the light follows the visible grooves, then the synthetic Fingerprint path appears against the same deep blue as the incoming Trace chapter. The interactive Trace uses those same authored paths and retains its controls. The motion is scoped to one ScrollTrigger. The static campaign and chapter link remain available with reduced motion, JavaScript disabled or media failure. The portrait fallback uses the existing product photograph and the macro request starts at low priority after the portrait decodes. The homepage creates zero WebGL canvases.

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

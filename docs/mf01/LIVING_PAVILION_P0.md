# Living Pavilion · P0

Web `dev` started at `c7aba8727192ac294bd65b918693c3d95493a4d6`, with the M4A.2-R Screenbook revision already in the working tree. The 21 December MF01 amendment supplies the business rules. The handoff preserves that work and stays within P0.

The companion `MEMORA_Living_Pavilion_Screenbook.html` and sibling `mainflows/LATEST` were unavailable locally. The accessible references were the Master Implementation Prompt, the uploaded ivory pavilion image and the checked-in business contract. The source already has a five-stage editorial ruler and independent local engraving intentions, which supersede the older runtime observations in the brief.

## Reuse and implementation

| Changed source | P0 change and existing ownership |
| --- | --- |
| `components/shop/designer/ivory-creation.module.css` | One responsive photographic backdrop with a porcelain fallback. The opening uses a softer light wash behind the prompt. The existing grid gets a bounded settings panel and an independent body. Stable stage dimensions are set from viewport size. Mobile uses an inline panel and native document scrolling. |
| `components/shop/designer/private-shape-workbench.tsx` | Adapts the existing figure and aside. Keeps `StudioProgress`, `studioGrid`, `StudioPreviewCaption`, step footer, exact viewer controls, and the existing `CustomGemstoneLayer`. |
| `components/shop/designer/original-design-workspace.tsx` | Marks the creation and workbench compositions and supplies the existing shape-task title to the panel heading. Both use the shared header and storefront shell. |
| `components/shop/designer/atelier-creative.tsx` | Uses the creation backdrop during the Original account and draft loading state, so the old boutique no longer appears before the prompt. |
| `components/collection/public-ring-canvas.tsx` | Opt-in pavilion reflections on the existing transparent renderer. The backdrop stays in the DOM layer. Lighting presets for existing callers keep their values. |
| `public/showcase/atelier/living-pavilion-*.webp` | New wide, medium and separately composed portrait assets. |
| `docs/CURRENT_STATE.md` | Links this report from the project handoff. |

No session, attempt, model, draft, geometry validation, catalog or quote contracts have been migrated in P0. Live generation, fit, media, assessment, quotes and commerce still require their established gates.

## Image generation

The built-in ImageGen tool used the supplied room as the visual reference. The output dimensions are 1672×941 wide, 1280×720 medium and 960×1200 portrait. WebP files are approximately 61 KB, 40 KB and 42 KB respectively. The tool did not return a 4K original. The wide file retains native dimensions.

<details>
<summary>Landscape generation prompt</summary>

Use case photorealistic-natural. Produce one landscape 16:9 architectural photograph asset for the background of an interactive luxury fine jewelry atelier. The user attachment is a reference for the ivory pavilion and layout. Fixed human eye-level architecture, quiet softly curved ivory limestone and plaster walls, reflective pale travertine floor, a single tall arched opening and sheer pale linen curtain near x 20%, sparse softly defocused exterior olive foliage, realistic material textures and diffused morning light. Place exactly one low broad circular travertine plinth whose horizontal center is 45% of frame width and whose top face center is around 78% of frame height. The plinth should span about 34–40% of frame width and remain fully visible. The central wall above the plinth is a quiet light ivory backdrop with room for a ring rendered separately in the site. Rightmost 30% and far left 13% have sparse detail and even exposure for interface overlays. Cool neutral champagne, porcelain, subtle believable shadows, airy directional light with pure whites and no strong yellow or orange cast. Large landscape output, fill frame, clean sharp real architectural photograph, no embedded UI, typography, logos, frames, jewelry, ring, gemstones, ring-shaped shadows, people, decorative furniture or watermark.

</details>

<details>
<summary>Portrait generation prompt</summary>

Create a PORTRAIT 4:5 architectural photograph of the same empty ivory luxury jewelry pavilion seen in the supplied MEMORA landscape reference. A purpose-built mobile web background with the exact same minimal neutral materials and design language, cream limestone curved wall and the same low circular travertine plinth. The plinth is visually centered and its top face is at 77% of image height, visible end to end, with no jewelry on it. Keep a soft, low-detail ivory wall at the center behind the ring that the site will render later. Cropped tall arch with white linen curtain and a small hint of blurred outdoor foliage near the far left edge, cool-neutral champagne daylight, soft natural shadows. Professional photorealistic scene, no strong orange cast, no text, no marks, no people, no jewelry, no ring-shaped shadow, no UI. Portrait not landscape.

</details>

## Browser evidence

`coverage/mf01-pavilion-p0/MEMORA-P0-screenshots.zip` contains 19 browser captures. The two `before-material` captures come from the preceding M4A.2-R verification and use a different ring fixture. Compare them to `after-material` for layout and background. The other captures include shape study, review, gold finishes, a short viewport with a scrolled settings panel and recovery with the background request blocked.

Playwright on Edge verified the shape-guide → shape-study → workbench flow with fixture authentication and geometry. The stage bounds, mounted canvas and panel origin stayed stable across all five steps at 1920×1080, 1440×900, 1366×768, 1280×800, 1024×768, 820×1180, 390×844, 320×568 and 780×360. Canvas zoom persisted across finish changes. The photo variants returned 200, the fallback remained usable, and the panel body scrolled independently at 1366×640 while the footer stayed visible. The fixture also validated saving a crown placement for the selected revision. No order or payment requests were made.

## Checks and open issues

- Targeted ESLint, TypeScript and `git diff --check` passed. The repository unit suite passed all 651 tests. The Webpack production build and postbuild completed with exit code 0. Browser verification ran against local dev.
- The read-only browser regression passed PDP gemstone and purchase eligibility, fingerprint with Signature Atelier, handoff into Preset Studio, and guarded Checkout entry. SoundWave Classic failed in both attempts because the sample proxy returned HTTP 502. The test reached the PDP but could not verify the required preview. The external sample serving path remains open for investigation.
- The P0 browser run recorded a React hydration error also present in captures from before P0. The smoke flow recovered, but console cleanliness is unresolved.
- The fixture checks exercised preview and local configuration only. Live shape generation, confirmed account and commerce operations and real-device mobile inputs were outside this verification. The missing companion HTML leaves exact Screenbook comparison unresolved.

## Original Design opening follow-up

The first P0 pass activated the new backdrop only when a shape was available. The reported “What do you imagine?” screen was in the `ENTRY` state and still rendered `atelier-end.avif`. The follow-up applies the same pavilion image sources to the opening, account loading and pre-model creation states. The gateway retains ownership of its walkthrough assets.

Edge verified the account loading state with a delayed fixture, the first prompt screen, the expected photo response at 1920, 1440, 1280, 390 and 320 pixels, and the transition through prompt confirmation to the shared canvas after choosing a shape. The 1920 check opened `/design/new` and refreshed the resulting draft route. The opening captures are `coverage/mf01-pavilion-p0/after-pavilion-entry-1920.png` and `coverage/mf01-pavilion-p0/after-pavilion-entry-390.png`.

Focused ESLint and TypeScript passed. The 1920 run still logged the pre-existing development hydration error in `RouteReveal`. The opening recovered and rendered the new background before and after refresh.

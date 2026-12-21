# Living Pavilion · P1

The baseline was a clean `dev` at `55d89e4`. P1 refines Original Design only. The older M4A.2-R Screenbook was available for composition and workflow reference. No dedicated Living Pavilion HTML was present. The current MF01 business contract governs the implementation.

## Changes and reuse

| Source | Change |
| --- | --- |
| `components/shop/designer/original-design-workspace.tsx` | Connects the ruler to the selected revision and existing owner-scoped draft. Uses `AtelierHeader` and the existing application toast for feedback after a successful local save. A failed save retains the edit and exposes the storage error. |
| `components/shop/designer/private-shape-workbench.tsx` | Derives ruler statuses from choices and placement validation. Reuses the transparent stage, `StudioOption`, `StudioPreviewCaption`, existing view commands, and `CustomGemstoneLayer`. Places revision actions beside the model identity, uses contextual footer actions, and brings the ring into view when entering placement on a narrow or short screen. |
| `components/shop/designer/editorial/studio-navigation.tsx` | Extends `StudioProgress` with optional spoken and visual states. The Original ruler scrolls the active item into view at narrow widths. Existing callers use their original presentation. |
| `components/shop/designer/editorial/studio-layout.tsx` | Adds optional dock styling and a group description to the shared zoom, reset and orbit controls. |
| `components/shop/designer/ivory-creation.module.css` | Keeps the Pavilion assets and grid. Refines ruler contrast, stage spacing, mobile safe areas, panel dimensions, and the timing of the panel content reveal. |
| `components/collection/public-ring-canvas.tsx` | Limits the new light, metal finish and camera framing to the Pavilion renderer preset. The presentation adjusts illumination and camera distance while retaining the GLB geometry and viewer zoom. |
| `lib/catalog/original-shape-session.ts`, `lib/original-shape-session.test.mjs` | Own the six-step registry, validated local cursor and explicit revision selection. Existing drafts without the cursor still load. A completed local design review stays valid while merely navigating, and a configuration edit or different shape selection clears that status. |

Material and ring size states reflect explicit selections. Gemstones and personalization are optional. A placement requiring correction shows an attention marker. Review distinguishes locally saved concepts from configurations that still need technical assessment. The production fixture and commerce gates remain in place.

## Adaptive editorial journey

`originalStudioSteps` is the single Original Design registry. Both layouts render the same mounted `StudioProgress` instance. Desktop shows a vertical ruler and narrow layouts use a scrollable horizontal ruler. The shared champagne marker moves between actual rows and repositions for reduced motion or resizing. Beside the centered composer, future steps are visible and locked while no revision has been selected. There is no empty settings panel in this mode.

Prompt clarification, review, generation, failures, Shape Study and comparison all stay under Shape design. Successful generation alone leaves the step incomplete. Selecting a renderable revision unlocks Material and preserves the canvas and camera for the same model. Navigating back to Shape design opens the selected study, with a Continue configuration action that returns to the remembered step. The optional draft cursor also restores that study when explicitly revisited and saved.

Selecting a different revision restores any existing configuration for it. When the revision has no configuration, it starts with the previous metal, size and personalization preferences. Surface placements stay with the revision on which they were created. New selection invalidates the previous review and leaves the attempt ledger alone.

## Verification and screenshots

The before and after captures use Edge and an isolated fixture account. The original and refined workspaces were exercised at 1920×1080, 1440×900, 1366×768, 1280×800, 1024×768, 820×1180, 390×844, 320×568 and 780×360. Captures are under `coverage/mf01-pavilion-p1`. The viewport with a shortened mobile composer approximates keyboard occlusion. Physical-device input and physical ring calibration are outside this verification.

`MEMORA-P1-before-after.zip` contains 51 decoded PNGs and two browser manifests. The `before` and `after` filenames group entry, study, all three metal appearances, gemstones, active placement, size, personalization, review, the short settings panel, mobile, landscape, draft save/resume, and fixture loading/error states. The refined version also includes the shortened mobile composer.

- Focused ESLint, TypeScript and the final production Webpack build passed. The repository suite passed all 653 tests, including the account-scoped cursor round trip, wrong-revision rejection and preference-only revision handoff.
- Browser checks passed in the refined workspace for draft-save confirmation, exact Ring Size resume, retained engraving intentions, keyboard activation, reduced motion, and rapidly interrupted step transitions. The canvas and camera remained stable across the same revision. Starting placement stopped an active orbit and disabled zoom, reset and auto-rotation while crown placement stayed available.
- The adaptive journey browser flow confirmed locked future steps through failure and first Shape Study, the same mounted ruler and camera during selection, returning and saving on Shape design, reload and browser Back, comparison and second selection, preserved preferences and isolated placements, and keyboard access in the narrow reduced-motion layout. It also informed a fix for returning to Gemstones on mobile with a stale placement mode. The eight journey captures and manifest are in `coverage/mf01-studio-journey/MEMORA-Studio-Journey.zip`.
- The shared hydration warning referenced `RouteReveal` in the baseline and the adaptive-journey direct-route and history checks. The affected pages recovered and continued the verified flow. The shared storefront code was outside this phase and the warning remains intermittent.
- The five read-only Product Detail, Signature Atelier, Preset Studio and Checkout regression scenarios passed again after the adaptive ruler change. The SoundWave Classic request that returned HTTP 502 in P0 returned HTTP 200 in the final regression. No engraving proxy or catalog code changed.

## Editorial Medium typography refinement

- The desktop ruler uses the existing Cormorant Garamond 500 and 600 faces at 25–28 px and 28–32 px respectively across the requested large-screen range. The Manrope step numbers use 500 at 13–14 px. The mobile ruler retains a consistent label width when the current step changes.
- Navy and slate differentiate the labels, and the completed check, available dot and locked dash distinguish step eligibility. The ivory gradient fades across the ruler and into the photograph. Supporting copy uses role-based type sizes, with 19–22 px subtitles at large desktop widths and an unchanged Newsreader hero heading.
- The bronze indicator moves for 320 ms with the existing enter easing. The ruler samples an interrupted movement from its current rendered position, and reduced motion snaps directly to the destination. Label color transitions use 220 ms. The workbench and its 3D canvas keep their existing composition.
- The browser checks cover 1366×768, 1920×1080, 2560×1440, 3840×2160, 1366×600, 390×844 and 320×568. A Chromium tab used actual browser zoom at 125% and 200%. Edge verified the loaded font faces, step interruption, keyboard navigation, reduced motion and canvas identity using a local fixture account and ring.
- Contrast sampling uses rendered text rectangles and the composited background with the glyphs hidden. The sampled ruler, subtitle, placeholder, reference action, composer notes and visible workbench panel copy reached at least 4.94:1. The desktop marker uses a darker bronze over the photo and measured at least 3.12:1 against its adjacent background. [WCAG 2.2 text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) · [WCAG 2.2 non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast)
- The [evidence archive](../../coverage/mf01-editorial-ruler/MEMORA-Studio-Editorial-Ruler.zip) includes entry and workbench before/after pairs at 1366×768 and 1920×1080, plus 1440p, 4K, mobile, short viewport, zoom and Vietnamese glyph captures. The checks used browser-rendered screens at the requested pixel dimensions. Physical projector output depends on the display and room light.
- Focused ESLint and TypeScript passed.

## Remaining contracts

| Gate | Dependency |
| --- | --- |
| G01 | Authoritative metal and size catalog, physical units, calibrated geometry and supported combinations. |
| G02 | Verified placement regions, exact revision validation, compatible stones and inventory/hold semantics. |
| G03 | Approved engraving combinations, zones, source and consent versions, and exact preview confirmation. |
| G04 | Verified identity and checkout evidence for release paths, including eligible guest preset purchases. |
| G05 | Durable owned Custom submissions, Jeweler assessment, Manager quotation and exact customer acceptance. |
| G06 | Authoritative price, quote expiry and stock revalidation tied to eligible configurations. |
| G07 | Owned shape-only generation, approved quota/retry semantics, versioned artifacts and provider integration. |

P2 can address cross-origin shape sessions, provider lifecycle, revision comparisons and formal configuration contracts when authorized. P1 keeps those contracts and the existing fixture workflow.

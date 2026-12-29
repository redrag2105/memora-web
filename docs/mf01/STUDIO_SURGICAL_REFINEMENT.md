# Studio Surgical Refinement

## Paired entrance and optional Studio sound

Two masked panels open together over the lobby. A shared camera settles in 1.65 seconds. The portal links remain interactive during arrival. Pointer entry or keyboard focus prepares the selected film unless reduced motion, data saving or a slow connection rules it out. Playback targets three seconds, followed by a 1.08 second reveal. Cold decoding can take up to 2.4 seconds before navigation proceeds without the film.

The speaker switch loads three local MP3s on demand. A 60 second instrumental loop accompanies a soft touch cue and a silk sweep for chapter changes and the start of playback. The mix fades out on mute, document hiding, leaving Studio or opening SoundWave audio input. It starts off on a fresh document. The audio player does not access microphone data or change recording consent.

Local Edge checks used an isolated account and a sample GLB. The sizing-to-Studio link, reduced motion, both playback rates, sound toggle and retention on entry to the original editor were checked. The Material and Gemstones layouts were inspected at 1534, 1024, 390 and 320 CSS pixels. The compact layout anchors the assistant to the lower right of the viewer where CSS anchor positioning is supported. See the external Studio QA workspace under `runtime/balance-*.png` and `runtime/gate-trace.png`. Earlier measurements below describe previous iterations. Physical speaker volume, real recording and device-specific decoding still require device checks.

This follows the approved Surgical Refinement reference and the Phase 00 source and runtime audit. The existing B + A composition continues to use the two-door entrance, 57/43 desktop workbench, left-side viewer selector, horizontal journey and ivory Review ticket. Studio keeps the existing account, draft, catalog, fitting and placement paths.

| Phase | Changes and decisions |
| --- | --- |
| 01 Shared shell | Normalize design names for display and confirmation, add a keyboard-visible step indicator and an overflow cue, and keep the Back control reachable on mobile. Align short bodies and their actions using the shared layout and keep long bodies scrollable. Wrap the mobile controls independently of the stage and reserve space for the existing assistant in the header. |
| 02 Entrance and shape dialogue | Start route navigation on click using shared storefront feedback. Keep one composer mounted through the first send with a reserved desktop dock. Animate the new turn only. Identify deferred configuration in prompt review. |
| 03 Material and fitting | Keep the material swatches and renderer. Tighten spacing and fit cutout portraits inside the existing stage. Reveal after the requested asset is ready. The master portrait images both end at the subject’s hairline and lower shoulders. Improving that cut needs a new calibrated portrait source. |
| 04 Gemstones | Strengthen existing outline boundaries and provide current placement reasons near the relevant action. Keep requested size, saved preference and committed placement distinct. |
| 05 Size | Bring the ruler, measurements and actions closer together. Strengthen the size guide table and controls. Keep the canonical MEMORA size chart and save rules. |
| 06 Personalization | Keep independent Text, Fingerprint and SoundWave selections. Clarify setup and sample status and refine the shared option boundaries in Studio. Keep the existing controls for supported sources, permission, consent and verified order intake. |
| 07 Pending edits | Compare NFC-equivalent engraving text as the same value. Keep the existing transaction scope, revision checks, focus return and commit-before-navigation behavior. Show the actual prerequisite for incomplete edits. |
| 08 Review and Preset | Clarify concept source, engraving plan and remaining requirements inside the ivory ticket. Keep the catalog-backed Preset reference and existing purchase verification. Place the Preset action row after the content on short and narrow screens so it does not cover the shape reference. The Draft and Quote pathways still depend on the existing commerce contract. |
| 09 Regression | Run the same source against the local QA session and GLB fixture, with read-only published Preset catalog access. Keep production scope limited to Studio. |

## Verification and evidence

The browser evidence is under `.workspace-artifacts/Memora-Customer-QA/Memora-Customer-QA` beside the checkout. See `studio-surgical-qa/index.html` for the 22 reference states and paired before/after frames where available. The Before column uses runtime screenshots from the prior QA audit. The After column uses the current Studio with an isolated QA account and synthetic design state. Both columns use the application, with no prototype stylesheet injected.

The 1920 × 1080 Material capture kept the canvas at approximately 888 × 832 px. The main CTA moved from y≈839 px to y≈656 px as the Material panel switched to content-fit spacing. The gallery includes 62 baseline captures and 88 current captures. All 22 reference states have a current frame at 1920, 1534, 390 and 320 px. Browser decoding and the screenshot manifest verified every current frame. The captures reported zero page-level horizontal overflow.

Computed primary button colors in the browser give approximately 14.49:1 contrast in light and 12.28:1 in dark. The control boundary tokens against the solid field give 5.29:1 and 3.94:1 respectively. These measurements apply to those color pairs.

| Reference states | Browser result |
| --- | --- |
| 01–04 Entrance, Inspiration, Dialogue and Prompt | Pass for the two-door layout, opening Original without a video, sending and retaining focus, and removing metal and gemstone preferences from the generated shape prompt. At 1920 px the composer was x=144, y≈652, width=672 px on both sides of Send. Live AI generation, failure and retry require a live provider. |
| 04a–05b Choose shape, Material, On Hand and On Model | Pass for the sample GLB, material selection, photo mode isolation and return to the same canvas instance. At 320 px the five 3D controls fit one row. The original portrait cut remains visible at the top. |
| 06–07 Options, placement and pending edits | Pass for selecting and placing a sample Ruby, scrolling the 1534 × 720 panel to the size control with the CTA visible, and discarding an unplaced stone edit. Untouched Text closes directly. Invalid Text offers Keep or Discard with an explanation. Valid Text applied and reached Review. An injected local storage failure retained the active edit and retry succeeded. |
| 08–09 Ring size and guide | Pass for selecting a size, opening the size guide, scrolling to the last row by keyboard at 320 px, opening the detailed guide in a new tab and restoring focus on Escape. The selected size stayed the same while browsing the guide. |
| 10–11b Personalization and three editors | Pass for independent Text, Fingerprint and SoundWave selection, opening each editor and entering valid Vietnamese Text. Authorized order-bound audio and fingerprint workflows remain outside this QA session. |
| 12–14 Review and dark mode | Pass for the ivory ticket in both themes, readable Edit actions and stable WebGL canvas during step and theme changes. A Vietnamese title saved silently and reloaded on Review. The unavailable quotation state offered Save design. |
| 15 From Preset | Pass for a real published catalog reference rendered in Edge. On 390 and 320 px the CTA begins after the panel body. The fixture lacked verified material availability, so this run did not exercise a real Add to bag or quotation submission. |

Scoped ESLint and `git diff --check` passed. The 87 focused tests passed on Node 22 with `--experimental-strip-types`. The full suite passed 744 of 745 tests with TypeScript stripping enabled. The remaining guest-session assertion expects only `ready` while the route already returns `cartSession` as well. Both files were unchanged from the initial commit. Landing, Collection, Shopping Bag, Orders, My Designs and Profile returned HTTP 200 in route smoke checks. Authenticated order history and customer-owned jewelry data were outside that smoke run.

## Integration limits

- The QA account, local draft and sample GLB support browser checks without live writes. Live external AI generation, verified quote submission, bank/deposit actions and order-bound engraving intake require their corresponding approved backend state.
- Preset purchase still follows catalog eligibility, verified configurations and the existing cart mutation. Custom designs use the existing draft and quotation pathway. A published Preset page rendering alone cannot confirm purchase readiness.
- Local draft selection state is separate from authorized order engraving sources and Digital Memory association.
- The production build succeeded. Starting the deployed server locally requires the configured HTTPS public and account API bases, the HTTPS account origin and the account session secret. Production runtime and live transactions were not verified.

## Follow-up · Centered settings and light palette

The shared desktop workbench centers short settings content and its actions vertically. Longer settings keep the internal scroll area and visible footer. Mobile keeps the stacked flow. Light mode uses MEMORA navy for heading accents, selected controls and the progress marker, with softer navy mixtures for helper text and control borders. The warm architectural artwork, decorative separators and dark palette retain their existing colors.

Browser checks confirmed balanced top and bottom spacing for Original Material and Preset Shape at 1534 × 864, a scrollable Gemstones editor with its CTA visible at 1100 × 650, and no horizontal overflow or footer overlap at 390 and 320 px. The checks also confirmed the existing champagne accent in dark mode. Evidence is in `studio-surgical-qa/runtime/panel-polish.json`.

## Follow-up · Contrast, size guide and Studio feedback

Studio uses stronger control boundaries, a solid disabled action surface with readable labels, and opaque notices beside the relevant form or action. The explicit draft confirmation follows the local Studio theme and keeps its existing action and dismiss controls. Its mobile position clears the viewer mode selector. The desktop support launcher sits on the viewer side so it clears the settings actions. Autosave keeps its existing quiet behavior.

The size guide uses an opaque sticky heading, a clear indicator on the current size and a 44 px close target. The chart scrolls independently, with the instruction link outside the scrolling table. Opening the guide brings the current size into view when needed and does not change the selected size.

The browser run passed at 1534, 390 and 320 px. It verified keyboard scrolling to the last row, Escape and return focus, the detailed instructions opening in a new tab, the disabled engraving action and reason, successful explicit draft confirmation, an actionable local save failure, and the quotation-unavailable notice with Save design enabled. The tested table heading, selected row and toast text pairs ranged from 9.07:1 to 14.49:1. The disabled engraving action measured 6.90:1 and the local save error 8.14:1. Results and rendered frames are in `studio-surgical-qa/runtime/contrast-refinement.json` and the corresponding PNGs.

## Follow-up · Shape dialogue and motion

### Studio arrival and loading

The [GSAP Showcase](https://gsap.com/showcase/?page=2) informed the use of architectural details as motion cues. The implementation uses [GSAP 3](https://gsap.com/docs/v3/) timelines and DrawSVG for both openings and quickTo for the pointer label. The artwork settles separately from the controls. The panel title, italic accent, guide response and material details use scoped reveals. The step marker stretches slightly during travel and settles to the active label width. All motions have a reduced-motion path.

The loading states use the lobby, Original dialogue, Preset workbench and product reference layouts. Cart editing retains its five-step layout. The Original canvas uses the existing model skeleton until the preview is available. Draft content, customer data and generation results are never guessed by the loading view.

Local Edge checks with an isolated session and delayed account response measured matching lobby, video and handoff rectangles at 1534 × 864, 390 × 780 and 320 × 780. The video reached its final frame in each run. The checks included reload, Back/Forward, keyboard and touch. The dialogue check and sample GLB workbench check covered composer position, the 260 ms indicator, panel scrolling, keyboard size guide and canvas identity. See `studio-surgical-qa/runtime/seams-1534-390-320.json` and `motion-dialogue-chat-workbench.json`. These checks do not verify live account services, generation or every decoder.

### Dialogue baseline

Inspiration, guided responses, prompt confirmation, generation and recovery share the `B_guiding` artwork and the same left-column workspace. The brief keeps its desktop anchor and grows down as fields are added. Chat turns use “You” and “Memora”. The question and suggested choices are the primary content. The composer supports free-form replies directly. Desktop and mobile use a stable composer slot while the dialogue advances.

The settings panel reveals content as one group over 480 ms using scoped GSAP, the step marker glides over 440 ms, and the active markers for viewer modes and theme move within their existing controls. The photo reveal and the persistent WebGL canvas remain in place. A gap separates panel scrollbars from the controls. In the size guide, the header band extends through the scrollbar gutter and the Chromium scrollbar track starts below it.

The Studio palette now supplies the text and field colors for dark-mode feedback, engraving sample captions, preview settings and Preset warnings. The same danger color applies to inline engraving validation and Studio confirmation dialogs. The Review paper continues to use dark ink and a deeper red on ivory. Browser measurements gave 11.63:1 for the dark pending-edit discard action, 8.37:1 for the selected dialogue option, 11.33:1 for Fingerprint and SoundWave sample captions, and 13.82:1 for the availability notices. Evidence is in the `studio-surgical-qa/runtime/studio-dark-motion-*.json` captures.

The two gateway passages reuse the videos and directional handoff from `b165bd5`. The clips target 3 seconds of movement with a 1,080 ms reveal. The destination loading view can appear while the route is still resolving. Skip, Escape, reduced motion and unavailable-media fallback keep their own paths. Timing covers motion, with media readiness and destination latency measured separately. An Edge check delayed the Collection request by 10 seconds. The recovery link appeared after the feedback timeout. Collection then arrived without mounting a second curtain.

UI motion references. [GSAP React cleanup](https://github.com/greensock/react/blob/main/README.md), [Vercel Web Interface Guidelines](https://vercel.com/design/guidelines), [Linear design refresh](https://linear.app/now/behind-the-latest-design-refresh).

Browser checks at 1534, 390 and 320 px covered the dialogue artwork and composer position, the growing brief, prompt editing and a sample GLB preview. They also exercised the workbench step marker, panel scroll and sticky size header, both gateway videos, a mobile passage, Skip and reduced motion. Evidence is in the `studio-surgical-qa/runtime/motion-dialogue-*.json` captures.

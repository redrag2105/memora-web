# Renaissance milestone QA

## Renaissance V4 · 2026-12-13

The baseline was captured from the clean `dev` checkout at `d1d9c4794a036bbb3b7965a83b5f0148591b75ed`. The original recording named in the brief was absent from the supplied attachment. A new recording from that revision reproduces the double exposure and the isolated fingerprint. V4 is in the same working tree. [Visual decisions, asset provenance and storyboard](ART_DIRECTION.md)

[V3 reproduction](../../../memora-renaissance-evidence/v4-before/v3-reproduction.webm) · [V4 continuous scroll](../../../memora-renaissance-evidence/v4-after/silk-reveal-scroll.webm) · [Recording verification](../../../memora-renaissance-evidence/v4-after/video-verification.json) · [Campaign studies](../../../memora-renaissance-evidence/v4-after-studies-sheet.png)

[Before desktop](../../../memora-renaissance-evidence/v4-before-desktop-sheet.png) · [Before phone](../../../memora-renaissance-evidence/v4-before-mobile-sheet.png) · [After desktop](../../../memora-renaissance-evidence/v4-after-desktop-sheet.png) · [After phone](../../../memora-renaissance-evidence/v4-after-mobile-sheet.png) · [Other viewport sizes](../../../memora-renaissance-evidence/v4-after-sizes-sheet.png) · [Verified PNGs](../../../memora-renaissance-evidence/v4-after/png-verification.json)

```powershell
node scripts/quality/capture-renaissance.mjs http://localhost:5176 ../memora-renaissance-evidence/v4-after flagship-v4
```

- Browser verification covered 11 viewports and 37 screenshots. Desktop and phone were paused at every 10% increment. In the new desktop sequence, the silver demonstration follows the warm campaign in its own stage while the gold ring leaves in the original photograph. The paused frames show a continuous editorial composition, with the CTA leaving only after the next heading and stage enter. On phones, the independent crop holds the signet lower in the frame and Trace enters beneath the content group. The expanded menu uses a matching campaign still life. [Browser manifest](../../../memora-renaissance-evidence/v4-after/manifest.json) · [Expanded menu](../../../memora-renaissance-evidence/v4-after/1440x900-navbar-expanded.png)
- Computed navbar radii followed 0 → 32 → 24 → 32 → 0 at 1440 and 390 px. The drawer reversed during opening and reopened during closing. A frame-by-frame desktop probe measured a maximum sampled radius change of 1.00 px and verified Escape focus restoration. Signed-in controls and unread notifications were verified with isolated read fixtures. [Runtime checks](../../../memora-renaissance-evidence/v4-after/runtime.json)
- Fast and reverse scroll, mouse wheel, small pixel wheel input that approximates trackpad deltas, an emulated touch gesture, direct anchor reload, Back/Forward and resize passed. Live reduced motion removed the owned trigger and retained the hero height. Two trips to Collection removed the trigger on departure, and each return restored one. Slow and failed media left the CTA and the layout stable. The JavaScript-disabled campaign and native anchor worked. Trace's keyboard range and touch selection remained usable. All six menu links were visible and Escape restored focus at 320 × 760, 844 × 390 and 1440 × 480. [Compact menu and touch checks](../../../memora-renaissance-evidence/v4-after/compact-and-touch.json)
- Axe reported 27 checks passed and zero violations in the flat and expanded presentations at both widths. Image-background contrast required manual review. Moving-frame hero text samples across both widths measured at least 11.33:1. Rendered Impeccable scans and manual critique assessed the two studies and frame sheets. The scans retained the brief's italic accent and uppercase eyebrow, the warm palette and an existing Journey wrap. [Axe and contrast](../../../memora-renaissance-evidence/v4-after/accessibility.json) · [Desktop detector](../../../memora-renaissance-evidence/v4-after/impeccable-1440x900.json) · [Phone detector](../../../memora-renaissance-evidence/v4-after/impeccable-390x844.json)
- Local Edge lab desktop LCP was 1.51 s before and 1.70 s after, with CLS 0.0006 → 0.0007. Mobile LCP was 0.68 s before and 0.79 s after, with CLS about 0.0005 in both runs. The continuous scroll recording also logged browser animation-frame intervals, with a 16.7 ms median and 34.3 ms p95 over 300 samples while recording. This evidence describes the local browser with capture overhead. Production timing, physical trackpad and live authenticated Gateway coverage remain open.
- Scoped lint, TypeScript and 12 navigation and account-client regression tests passed. The change touches the active hero, its motion and CSS, the incoming Trace spacing, homepage navbar styling, campaign WebPs and the existing QA capture profile. The logo artwork and engraving controls use their established code and data. [Regression log](../../../memora-renaissance-evidence/v4-regression.log) · [Webpack build](../../../memora-renaissance-evidence/v4-webpack.log)

## Renaissance V3 · 2026-12-13

Baseline `4aa202674b049c8bab8b5a1d3f77b846f147de3e` was captured from the clean `dev` checkout. V3 remains in the same working tree. [Art direction and adaptive brand](ART_DIRECTION.md) record the two studies, type and spacing, official logo treatments, assets and scroll score.

[Baseline evidence](../../../memora-renaissance-evidence/v3-before/manifest.json) · [V3 browser manifest](../../../memora-renaissance-evidence/v3-after/manifest.json) · [Logo contact sheet](../../../memora-renaissance-evidence/v3-after/logo-contact-sheet.png) · [Composition studies](../../../memora-renaissance-evidence/v3-after-studies-sheet.png)

[Before](../../../memora-renaissance-evidence/v3-before-baseline-sheet.png) · [Desktop](../../../memora-renaissance-evidence/v3-after-desktop-sheet.png) · [Phone](../../../memora-renaissance-evidence/v3-after-phone-sheet.png) · [Other viewports](../../../memora-renaissance-evidence/v3-after-viewports-sheet.png) · [PNG verification](../../../memora-renaissance-evidence/v3-after/png-verification.json)

```powershell
node scripts/quality/capture-renaissance.mjs http://localhost:5176 ../memora-renaissance-evidence/v3-after flagship-v3
```

- The capture covers 11 viewports, initial and settled art, desktop match-cut timing, the short phone cut, compact and expanded navigation, Trace entry and footer branding. Manual inspection moved the mobile macro focal point lower, kept the wordmark at 390 px and saved the symbol-only treatment for the narrowest header. The first desktop anchor reload restored the extended hero's prior scroll coordinate. The rerun resolves the actual chapter with the 84 px offset. The capture harness preserves caret styles during early frames to avoid adding attributes to inputs while React hydrates.
- Browser-only ScrollTrigger instrumentation recorded one instance on Home and zero on Collection across three round trips. Browser Forward/Back, delayed route pending, resize to portrait and landscape, live reduced motion, still-image fallback, failed and delayed macro, JavaScript-disabled navigation and a failed symbol image all ran. Frame intervals in the Edge development probe had a median of about 16.5 ms over 24 scroll steps. The homepage created zero canvases. [Lifecycle and fallback evidence](../../../memora-renaissance-evidence/v3-after/runtime.json)
- The signed-in 320 px browser fixture checked Profile, Cart, unread count, notification dialog and Escape with controlled read responses. The actual local account session returned HTTP 503 with the Gateway unconfigured. [Browser console](../../../memora-renaissance-evidence/v3-after/console.json)
- Narrow and low-height expanded menus kept all six links reachable at 320 × 760, 844 × 390 and 1440 × 480. Escape restored focus, and the browser served the 16, 32 and 48 px favicon frames. [Navbar and favicon checks](../../../memora-renaissance-evidence/v3-after/logo-nav.json)
- Axe reported zero violations on flat and expanded menus at 1440 and 390 px and requested manual color review on image backgrounds. Spot checks across the moving hero measured 13.40:1 or higher for the sampled text and CTA. Porcelain on the lightest navbar stop measured 8.64:1, Flat Gold on Deep Ocean 5.11:1, and Deep Ocean on Glacier 11.37:1. These spot checks supplement the rendered review. [Axe results](../../../memora-renaissance-evidence/v3-after/accessibility.json) · [Contrast samples](../../../memora-renaissance-evidence/v3-after/contrast.json)
- The Impeccable method used manual visual review and rendered detector scans at both main viewports. The detector retained the brief's Newsreader accent, eyebrow and warm palette, and reported a narrow heading in the existing Journey chapter. The art review compared the importance of the ring, face, caption placement and CTA between the two photos. [Desktop detector](../../../memora-renaissance-evidence/v3-after/impeccable-1440x900.json) · [Mobile detector](../../../memora-renaissance-evidence/v3-after/impeccable-390x844.json)
- Scoped ESLint, TypeScript and 12 focused storefront and account-client tests passed. [Regression log](../../../memora-renaissance-evidence/v3-regression.log) · [Webpack build](../../../memora-renaissance-evidence/v3-webpack.log)
- Individual unthrottled Edge development runs measured desktop LCP at 1.21 s before and 2.18 s after, with CLS 0.0010 → 0.0006. Phone LCP was 1.18 s before and 1.24 s after, with CLS 0.0031 → 0.0005. The extra desktop scroll space begins beyond the initial viewport. These runs are local lab samples.

The changed runtime files cover the First Encounter component, its scoped motion and CSS, the shared synthetic Fingerprint paths, the Home presentation of the existing navbar, the reusable logo, favicon, local imagery and the footer signature. The capture profile and design handoff record this revision. The milestone does not require new backend fields. Production performance, field CWV, screen-reader coverage and authenticated service acceptance remain separate checks.

## Renaissance V2 · 2026-12-13

V2 was implemented in the `dev` working tree at baseline `84bfcd4676bccd8668a39d214ef704e4bbba89b3`. The [scene plan](V2_SCENES.md) records the seven scenes and their destinations. [Art direction](ART_DIRECTION.md) records asset provenance and the implementation choices. The [backend handoff](BE_HANDOFF.md) covers the existing routes and data required for a future live preview.

### Browser evidence

Local Microsoft Edge ran against `http://localhost:5176`. The adjacent evidence directory contains [10 baseline PNGs and their manifest](../../../memora-renaissance-evidence/v2-before/manifest.json) and [54 V2 PNGs and their manifest](../../../memora-renaissance-evidence/v2-after/manifest.json). The V2 images include first and settled hero, three desktop scroll positions, trace stages and both modes, all collection selections, Atelier finishes, Journey, Memory Lens, footer and the expanded menu. The [PNG verification index](../../../memora-renaissance-evidence/v2-after/png-verification.json) records the decoded sizes.

[Baseline contact sheet](../../../memora-renaissance-evidence/v2-before-sheet-1.png) · [Desktop scenes](../../../memora-renaissance-evidence/v2-after-sheet-1.png) · [Desktop motion and chapters](../../../memora-renaissance-evidence/v2-after-sheet-2.png) · [Phone scenes](../../../memora-renaissance-evidence/v2-after-sheet-3.png) · [Phone motion and chapters](../../../memora-renaissance-evidence/v2-after-sheet-4.png) · [Viewport and landscape checks](../../../memora-renaissance-evidence/v2-after-sheet-5.png)

```powershell
node scripts/quality/capture-renaissance.mjs http://localhost:5176 ../memora-renaissance-evidence/v2-after flagship-v2
```

- All 11 viewports returned HTTP 200 with zero horizontal overflow, page exceptions or hydration errors. Desktop and phone runs verified the engraving anchor, keyboard and touch reveal, all four collection selections, Atelier finishes, native Memory Lens details, menu focus restoration and Collection Back. [Route checks](../../../memora-renaissance-evidence/v2-after/routes-and-contrast.json) also verified the four collection destinations, Studio entry, My Memories and order-support entry. The local account session endpoint returned HTTP 503 with the Gateway unconfigured.
- Fast and reverse scroll and three Home → Collection → Home cycles passed. Browser instrumentation counted one owned desktop ScrollTrigger on Home and zero on Collection, at tablet width and with reduced motion. Returning home, widening the viewport and restoring motion each recreated one trigger. The homepage created zero canvases. [Runtime probe](../../../memora-renaissance-evidence/v2-after/runtime.json)
- Returning to an anchor, Back/Forward and the static presentation without JavaScript passed. Forced image failures verified the eager hero's photographic fallback and the engraving sequence's readable alternative. An artificially delayed and aborted showroom request preserved the previous collection and recovered on retry. Model-load failure applies to a future 3D Atelier. The current Atelier uses the photographic finish demo.
- Manual review caught copy overlapping the stone near 1024 px, the clipped landscape ring and a cramped short-viewport menu. The revised crop, grid placement and menu spacing were recaptured. The gallery captures wait for the selected plate to finish revealing. Impeccable's rendered review retained the Newsreader italic and warm palette heuristics, both part of Luminous Identity. [Rendered critique](../../../memora-renaissance-evidence/v2-after/impeccable.json)
- Axe reported 27 passes and zero violations at 1440 and 390 px, with image-background contrast marked for manual review. Palette spot checks for hero and Memory text and the primary CTA yielded ratios of 8.85–15.94. The signed-in read fixture verified Profile, unread notification, inbox, Escape and Cart. [Accessibility evidence](../../../memora-renaissance-evidence/v2-after/accessibility.json)

### Build, local performance and open checks

- Scoped ESLint passed. The production build and its TypeScript pass completed with 103 generated routes. Turbopack warned about the existing gated WebAR target's broad file pattern. The existing domain and BFF suite passed 581 tests. [Production build](../../../memora-renaissance-evidence/v2-production-build.log) · [Test log](../../../memora-renaissance-evidence/v2-domain-tests.log)
- In unthrottled Edge development, desktop LCP moved from 3.47 s to 1.34 s and CLS from 0.0033 to 0.0009. Phone LCP moved from 1.18 s to 1.24 s and CLS from 0.0045 to 0.0031. The baseline desktop sample includes cold compilation. These are individual development timings. Hero crops are 142 KB and 81 KB, below-fold media is lazy and the Atelier adds no WebGL work to the homepage.
- The standalone production guard rejected startup because the HTTPS Gateway bases, account origin and session secret are missing in this environment. Production lab measurements, field LCP/INP/CLS, authenticated checkout and write workflows, screen-reader testing and physical-ring WebAR remain open. Local fixtures were isolated to the browser checks. [Startup check](../../../memora-renaissance-evidence/v2-production-start.log)

## Renaissance V1 archive

Scope is the Luminous Identity foundation and flagship homepage on `dev`, based on `13b523a`. The redesign covers Home and its shared-navbar treatment. Collection, Product, Studio and the protected surfaces follow the phase order in [the route inventory](ROUTE_INVENTORY.md). [Art direction and asset provenance](ART_DIRECTION.md) document the selected composition.

## Evidence

Screenshots and browser manifests are stored in the adjacent `memora-renaissance-evidence` folder, outside Git. Baseline was captured from detached commit `13b523a`. The flagship was captured from a QA checkout with the application files from `dev`. Both temporary checkouts were removed during cleanup. The current `dev` server uses port 5176.

[Baseline contact sheet](../../../memora-renaissance-evidence/before-contact-sheet.png) · [Flagship contact sheet](../../../memora-renaissance-evidence/release-candidate-contact-sheet.png) · [PNG verification index](../../../memora-renaissance-evidence/png-verification.json) · [Browser run](../../../memora-renaissance-evidence/release-candidate/manifest.json) · [Typography specimens](../../../memora-renaissance-evidence/release-candidate/type-specimens.png)

The verification index covers 22 baseline and 24 final PNGs. Four intentionally retained startup frames show the old black curtains. The revised frames decoded successfully and showed no blank views.

```powershell
node scripts/quality/capture-renaissance.mjs http://localhost:5176 ../memora-renaissance-evidence/current flagship
```

The old desktop startup captures show the GSAP curtain covering the viewport. A warm retry captured the [settled desktop homepage](../../../memora-renaissance-evidence/before/home-1440-settled.png). The desktop and mobile baselines show widely tracked metadata, a darkened ring and long scroll scenes. Orders and My Memora show their service-unavailable state in the local no-Gateway setup. Desktop baseline captures include public routes, redirect and error shells. The broader mobile baseline timed out on Collection and Cart. Protected record captures remain open.

## Checks

- Existing domain and BFF suite passed 581 tests with Node 22.17 and TypeScript stripping.
- Application TypeScript and focused ESLint passed. The first TypeScript run included unrelated third-party QA sources under the Git-ignored `coverage/` directory. TypeScript and ESLint now exclude that generated directory and the project skill files.
- The final [Webpack production build](../../../memora-renaissance-evidence/webpack-current.log) completed on `dev`, including TypeScript, static generation and postbuild.
- Edge rendered the homepage across nine widths from 320 to 1920 px with zero horizontal overflow and no page exceptions. At 1440 and 390 px it opened the engraving anchor, switched samples, verified keyboard reveal endpoints and returned from Collection with browser Back. At 390 px it also verified touch selection and range input, reduced motion and static rendering without JavaScript. At 320 px Escape closed the keyboard-opened menu and restored focus.
- The [motion and links probe](../../../memora-renaissance-evidence/release-candidate/motion-and-chapters.json) verified Aurelia and Nocturne destinations, fast and reverse scroll, a live reduced-motion change and the 768 px crop after resize. The first compiled media query suppressed desktop motion. The conventional `min-width` query fixed it, and the final browser measured the photo plane transform at 380 px.
- Impeccable 0.1.46 reported zero findings on the scoped source scan. That scan uses regex mode. The rendered desktop axe scan reported 21 passes, zero violations and manual contrast review on image backgrounds. Manual inspection caught a cropped portrait ring on mobile and tablet, a tight desktop headline-to-object gap, and a low-resolution Collection image. The revised layout separates the product from the copy on narrow screens and uses original Collection plates.
- The [Impeccable browser rerun](../../../memora-renaissance-evidence/release-candidate/impeccable-browser.json) confirmed the small-control and single-word line findings cleared after a typography pass. It retained three appearance heuristics for the two deliberate Newsreader accents and the existing warm light ground. The Luminous Identity palette and serif pairing govern this surface.
- Three type pairings were rendered with Vietnamese and `₫`. Edge DevTools identified Manrope SemiBold and Newsreader Medium Italic on the full sample strings, with no fallback family in the two chosen samples.
- Public campaign images and engraving examples are local. The new surface adds no dependency, API contract or live write. Active catalog and protected business paths keep their established boundaries.

## Local performance and self-assessment

The final unthrottled Edge development run measured LCP 2.76 s and CLS 0.036 at 1440 px, compared with LCP 1.08 s and CLS 0.006 at 390 px. Native scroll keeps the photographic layer unpinned. Gallery and chapter images load below the first view. The desktop lab sample exceeds the 2.5 s target. A production trace and field data are needed for performance acceptance.

Provisional flagship rubric gives Design 8.0, Usability 7.8, Creativity 7.5 and Content 7.8. Weighted score is 7.82/10. Image composition and typography drive design. Accessible controls and browser regression support usability, with screen-reader and live Gateway acceptance still open. The engraving reveal carries the creative concept, while the collection route and campaign copy provide a clear next action. This is an internal review.

## Remaining acceptance

- Measure field LCP, INP and CLS with real traffic. Development timings and local lab evidence do not establish p75.
- The local production startup guard reports missing HTTPS Gateway bases, account origin and session secret. An authorized runtime configuration is needed for a production smoke test.
- Verify authenticated checkout, deposits, quotes and order writes against authorized test sessions. Continue with scoped Fingerprint and SoundWave permission, design submission and Manager review, handover QR, claims, Memory media/PIN and physical WebAR acceptance. Published template data and an authorized test Gateway are required.
- Rebuild the collection and product showroom next. Proceed to Studio, then commerce and the protected routes. The current evidence does not establish a system-wide redesign score or Awwwards recognition.

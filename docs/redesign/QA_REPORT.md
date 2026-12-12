# Renaissance milestone QA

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

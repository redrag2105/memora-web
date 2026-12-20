# The O Reveal

The homepage intro uses the masked letter rise, split word and stacked image cuts from the Willem reference. The opening wordmark uses the existing Manrope face and Luminous porcelain and ink tokens. [Willem GSAP reference](https://osmo-loading-animation-willem.webflow.io/)

## Sources and integration

- `app/page.tsx` and `luminous-home.tsx` identify the homepage and its chapter order. `first-encounter.tsx`, `first-encounter.module.css` and `flagship-motion.tsx` own the Hero, the responsive picture and the scroll-driven silk reveal. The intro replaces the former portrait and heading entrance in `flagship-motion.tsx`.
- `storefront-frame.tsx`, `lunar-campaign.tsx`, `route-reveal.tsx` and `page-transition-layer.tsx` supply the page chrome, route transitions and anchor behavior. The intro uses the existing dialog scroll lock and Lenis bridge, alongside the shared GSAP setup and reduced-motion query.
- `home-opening.tsx` owns the one timeline and its temporary modal. `home-opening.module.css` scopes the wordmark, letter masks and aperture. `first-encounter.tsx` provides animation targets on the actual Hero description, actions and jump link.

## Timeline

| Time | Stage |
| --- | --- |
| 0–1.375 s | Letters rise behind individual masks over 1.25 s with a .025 s stagger. |
| 1.375–2.225 s | The O rises out. Its measured slot widens by .34 em, moving MEM and RA apart and opening the image aperture. |
| 2.375 and 2.875 s | Two .08 s cuts uncover Nocturne and then the Hero portrait. |
| 3.08–4.70 s | The aperture and photographic stage expand together with `expo.inOut`. |
| 4.54–5.125 s | The actual title, description, actions and jump link settle with `expo.out`. |

The stack uses `/showcase/gallery/aurelia-view.webp` and `/showcase/gallery/nocturne-view.webp` in that order. The bottom image reads `currentSrc` from the decoded Hero picture. The existing options are `/showcase/first-encounter-daylight.webp` and `/showcase/first-encounter-daylight-mobile.webp`.

The temporary media copy inherits the Hero's picture crop and stage gradients. It expands at a uniform scale while the aperture interpolates to the measured visible photo rectangle. The final offsets account for the portion of the photo covered by the navbar and Lunar Marquee. The copy fades once it aligns with the original. The original Hero supplies all copy and links.

The intro plays on a direct homepage navigation at the top, once per tab session. Internal returns, reloads, history restores, deep links and reduced motion go directly to the page. The initial HTML covers eligible visits in porcelain before hydration. The existing Hero becomes visible if React has not claimed the cover within 2.2 s in production or 4.5 s in development. On the local development server, open `/?intro=1` directly or refresh it to replay the intro. Reduced motion still takes precedence.

Skip and Escape settle immediately. Resize, orientation change, navigation, visibility loss and a changed motion preference release the dialog and scroll lock. The asset deadline is 3 s. Ready optional images can still play if one product image misses the deadline. If the primary photo cannot decode in time, the original Hero takes over. The tab records the intro as viewed after completion or an explicit skip.

## Local browser evidence

- Chrome rendered the opening and settled Hero at 1440 × 900 and 390 × 844. Checks also covered the wordmark at 768 × 1024 and the skip and scroll lock at 320 × 700. [Desktop recording](../../coverage/o-reveal/opening-desktop.webm) · [Mobile recording](../../coverage/o-reveal/opening-mobile.webm)
- The settled mobile capture matched the baseline pixel for pixel outside the animated Lunar Marquee. On desktop, 90 pixels differed outside the marquee, by at most one RGB level. [Desktop comparison](../../coverage/o-reveal/comparison-desktop.png) · [Mobile comparison](../../coverage/o-reveal/comparison-mobile.png)
- Browser checks exercised both Hero CTAs, Collection and Studio returns, refresh, Back during the intro, Skip, Escape, reduced motion, resize and orientation change, an unavailable ring image, and slow and failed primary Hero loads. Discover how it works reached Chapter II. Returning from About to the Chapter II deep link restored 750 px. [Scroll restoration](../../coverage/o-reveal/scroll-restoration.json)
- At the final handoff the temporary media box and original stage matched in x, y, width and height on both viewport sizes. [Desktop measurement](../../coverage/o-reveal/handoff-desktop.json) · [Mobile measurement](../../coverage/o-reveal/handoff-mobile.json)
- Blocking client JavaScript exposed the ordinary Hero after the initial cover deadline. Reduced motion bypassed both the HTML cover and the modal.
- Focused ESLint, TypeScript and the Webpack production build passed. The unit suite passed 611 tests with `NODE_OPTIONS=--experimental-strip-types` on Node 22.17. [Build log](../../coverage/o-reveal/build-release.log) · [Unit test log](../../coverage/o-reveal/unit-retry.log)
- Desktop and mobile capture used Chrome viewport emulation. Physical device and Safari playback remain unverified.

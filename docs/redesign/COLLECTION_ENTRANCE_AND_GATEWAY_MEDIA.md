# Collection entrance and Gateway media

## Source audit

The checked-out `dev` renders the Collection Cabinet at `/collection`. The Cabinet had a staggered GSAP arrival for exhibits and scroll-driven chapter motion. The shared storefront also mounted a loading Cabinet with a reserve, then faded that reserve out. The active Collection route contained no door-opening component or first-visit flag. The new entrance belongs to that route and uses the existing GSAP setup and Collection color tokens.

## Entry lifecycle

- The shared navigation provider recognizes a fresh visit, an existing history entry, and a handoff from the Studio Gateway. A fresh entry and a browser reload run the 1.2-second double-door animation. An existing browse entry or deep link skips it.
- Collection can stream its heading and status. The Studio entrance now shows the lobby photograph with two sets of placeholder captions. When the gate is interactive, a scoped GSAP timeline traces both doorways at once.
- The panels are decorative and accept no pointer events. GSAP tears down the scoped timeline and listeners when the route changes. Wheel, touch scrolling, keyboard navigation, Escape and a change in reduced-motion preference can settle the entrance early.
- Before leaving a Cabinet or Salon through an existing storefront link, the provider records the page's scroll position and full URL on that history entry. A matching Back or Forward restores the saved position once the view can accommodate it. Chapter anchors retain their existing behavior.

## Gateway media

| Entrance | Source filename | Web asset |
| --- | --- | --- |
| Left · Collection Gallery | `Walkthrough_8bc113c8_1080p.mp4` | `collection-passage.mp4` |
| Right · Design Atelier | `Walkthrough_048dbf3a_1080p.mp4` | `atelier-passage.mp4` |

Both videos are H.264 MP4 at 1920 × 1080, 24 fps and five seconds at normal playback speed. They use fast-start metadata and contain no audio. The common lobby poster comes from the left clip. For the right clip, frame 0 uses the same lobby. Frames 1–9 register that image to the moving camera using optical flow and ease back to the source footage. Frame 119 uses the existing Atelier still. The player shows the decoded frame without overlaying moving architecture on a static poster. Only playback completion can activate the final still. A stalled or unavailable video falls back to navigation.

For the Atelier comparison, FFmpeg decoded both clips to BGR24 with accurate rounding and full chroma interpolation. The mean absolute channel difference against the same stills at 416 × 234 fell from 4.26 to 0.66 at the start and from 1.36 to 0.94 at the end on a 0–255 scale. These measurements describe decoded frames. They do not measure frame pacing on a device. The revised asset is 5,771,489 bytes, up from 4,306,650 bytes. The entrance requests it only after the visitor selects that doorway.

## Components

- `collection/exhibition-interaction.tsx` and `collection-exhibition.module.css` own the new Collection entrance.
- `page-transition-layer.tsx` owns entry intent and browsing restoration. `storefront-frame.tsx` and `storefront-route-loading.tsx` supply the Studio loading view and retain the Gateway handoff.
- The Collection page waits for the actual published Cabinet and uses the existing unavailable and empty states for catalog responses.
- Studio Gateway reuses the same media player, hotspots and routing with the updated local files and AVIF frames.

## Directional handoff

The shared storefront keeps the end frame across route commits. Both doorways use a 3 s playback target and a 1,080 ms directional reveal over the destination or its skeleton. The same stage sizing and mobile crop apply to the photo, video and final still. The Atelier link retains the server redirect for ordinary anchor navigation. The enhanced passage allocates one design UUID at navigation time and reuses it for recovery. The destination still checks access. Reduced motion and Skip bypass the film. Escape cancels playback before navigation.

Edge exercised the Collection shell under slow data, the signed-in Atelier and the signed-out sign-in redirect. In all three cases the mask began with a destination surface present and the overlay was removed afterward. The reduced-motion path skipped the overlay. [Runtime trace](../../coverage/house-of-memora/directional-handoff/runtime.json) · [Collection recording](../../coverage/house-of-memora/directional-handoff/collection.webm) · [Atelier recording](../../coverage/house-of-memora/directional-handoff/atelier.webm)

## Browser verification

- Edge played the Collection entrance on three successive entries from Home and on refresh. A Product Detail Back restored the Salon to 652 px and another Back restored the Cabinet without replay. Chapter links, a same-page query change and clicking the active Collection navbar link left the doors idle. The Cabinet has no filter or sort controls.
- Edge interrupted the opening by leaving for About, returned to a fresh opening and then scrolled the Collection. Reduced-motion and responsive checks covered 390 px and 320 px.
- Both Gateway clips played at 1080p and 1×, reached their expected destinations and retained their corresponding endpoint through the handoff. The Collection doorway did not trigger the double-door animation. Browser capture used the local dev server and published catalog, with signed-out account state isolated in Playwright.
- The full Webpack build passed. A separate Webpack production compilation, TypeScript and scoped ESLint passed after the final lightweight Collection arrival view was added. [Full build](../../coverage/house-of-memora/updated-passage/build-final.log) · [Final compilation](../../coverage/house-of-memora/updated-passage/compile-final.log)
- [Three entries and Product Detail Back](../../coverage/house-of-memora/updated-passage/collection-repeat-and-back.webm) · [Opening frame](../../coverage/house-of-memora/updated-passage/doors-opening.png) · [Gateway results](../../coverage/house-of-memora/updated-passage/gateway-runtime.json) · [Motion checks](../../coverage/house-of-memora/updated-passage/motion-runtime.json)

# Collection entrance and Gateway media

## Source audit

The checked-out `dev` renders the Collection Cabinet at `/collection`. The Cabinet had a staggered GSAP arrival for exhibits and scroll-driven chapter motion. The shared storefront also mounted a loading Cabinet with a reserve, then faded that reserve out. The active Collection route contained no door-opening component or first-visit flag. The new entrance belongs to that route and uses the existing GSAP setup and Collection color tokens.

## Entry lifecycle

- The shared navigation provider recognizes a fresh visit, an existing history entry, and a handoff from the Studio Gateway. A fresh entry and a browser reload run the 1.2-second double-door animation. An existing browse entry or deep link skips it.
- Collection can stream its heading and status. The Studio entrance retains the previous view until the static gateway mounts. Its two signs and actions ship with the page. A scoped GSAP timeline settles the lobby camera and shade.
- The panels are decorative and accept no pointer events. GSAP tears down the scoped timeline and listeners when the route changes. Wheel, touch scrolling, keyboard navigation, Escape and a change in reduced-motion preference can settle the entrance early.
- Before leaving a Cabinet or Salon through an existing storefront link, the provider records the page's scroll position and full URL on that history entry. A matching Back or Forward restores the saved position once the view can accommodate it. Chapter anchors retain their existing behavior.

## Gateway media

| Entrance | Source filename | Web asset |
| --- | --- | --- |
| Left · Collection Gallery | `Walkthrough_8bc113c8_1080p.mp4` | `collection-passage.mp4` |
| Right · Design Atelier | `Walkthrough_048dbf3a_1080p.mp4` | `atelier-passage.mp4` |

The silent H.264 clips use fast-start metadata. Collection retains its five-second 24 fps source and its three-second playback target. Atelier plays at native speed for three seconds, with 180 frames at 60 fps. The browser selects `atelier-passage-mobile.mp4` (960 × 540) at up to 600 CSS pixels in the narrow layout and `atelier-passage.mp4` (1920 × 1080) elsewhere.

The former Atelier file contained a dissolve between incompatible views of the desk, lamp and rear windows. The replacement uses the continuous opening through frame 46 of the file at `a86e8ad`. Bidirectional motion estimation interpolates the shot while a separate eased crop moves the view into the right room. The lobby supplies the first frame. The decoded last frame supplies `atelier-end.avif`. Keep the clip and still together when replacing this shot.

Hover, focus or selection can prepare the media. Playback waits for playable frames. The last still is reserved for a completed passage. Skip or failed playback takes the direct route.

## Components

- `collection/exhibition-interaction.tsx` and `collection-exhibition.module.css` own the new Collection entrance.
- `page-transition-layer.tsx` owns entry intent and browsing restoration. `storefront-frame.tsx` and `storefront-route-loading.tsx` exclude the static Studio entrance from route covers and retain the Gateway handoff.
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

# The House of MEMORA · Phase A1

Phase A1 updates the Studio Gateway at `/design` on `dev`. The existing route reserves the first 64 px for the shared storefront navbar. The previous gateway used a Three.js scene and a locally animated camera. The new gateway uses the supplied architecture footage, standard destination links and the existing navigation provider.

| Entrance | Supplied clip suffix | Existing destination |
| --- | --- | --- |
| The Collection Gallery · left | `923367e2` | `/collection` |
| The Design Atelier · right | `9af9e67c` | `/design/new`, which allocates the existing original-design URL and checks account access |

The catalog route can be prefetched on intent. Original Design is requested on activation because its entry route allocates an ID. The existing Landing, Collection and Product Detail entry links retain their storefront destinations.

## Components and media

| Source | Role |
| --- | --- |
| `studio-gate/gateway-portals.ts` | Shared entrance labels, route references, clip paths and endpoint paths |
| `studio-gate/studio-gate.tsx` and `studio-gate.module.css` | Single photo composition, doorway hit regions, focus states, cursor and permanent signage |
| `studio-gate/use-gateway-passage.ts` | Media readiness, navigation lock, playback, skip, cancellation and fallback |
| `studio-gate/gateway-drafts.tsx` | Shared Sheet and owner-scoped Original Design persistence |
| `page-transition-layer.tsx` and `storefront-frame.tsx` | Scoped handoff frame across a route change and the existing destination focus behavior |

The Three.js camera entry point was removed from the active gateway. The earlier boutique scene source and its assets were already present in the working tree and were retained.

| Asset in `public/showcase/studio-gateway` | Bytes |
| --- | ---: |
| `gateway-lobby.avif` | 81,804 |
| `collection-passage.mp4` | 2,153,651 |
| `atelier-passage.mp4` | 2,196,136 |
| `collection-end.avif` | 70,146 |
| `atelier-end.avif` | 67,331 |

Each clip is 1280 × 720 at 24 fps and runs for 8.00 seconds at its source speed. The production copies use H.264, MP4 fast-start and no audio. The lobby is the first decoded frame from the Collection clip. The other clip uses the same architectural composition with minor source-pixel differences. SSIM across the optimized first frames measured 0.911. The endpoint images are from the last decoded frame of each optimized clip. The source clips remain in Downloads.

## Geometry and interaction

The still, video and hotspot polygons share a centered 16:9 coordinate plane. Each polygon is measured in percentages from the source frame, so clipping the plane also clips the corresponding hit region. Signage and the opening belong to the same semantic link. A mouse reveals restrained lighting within that polygon, a slightly advanced arrow and a contextual cursor. Hover only warms the eligible route. Keyboard focus remains visible and mobile exposes the same descriptive text and one-tap links.

The lobby appears immediately. A valid activation moves from idle to preparing, plays the selected clip after a decoded frame is available, then retains its endpoint during destination navigation. The existing storefront cover is bypassed for this handoff. The endpoint fades over the destination for about 340 ms. The signed-in browser trace measured about 4.59 seconds of Gallery playback and 4.62 seconds of Atelier playback at 1.75×. Route readiness and account checking can add time.

The preparation deadline is 1.25 seconds. Playback errors, a stalled clip, Skip and a reduced-motion change continue to the selected route. Escape cancels before navigation and returns focus to the entrance. Browser history restores the lobby. Completed passages are remembered within the tab so repeat clicks have a direct path. Portrait layouts preserve both openings in one cropped still, align signage in shared rows and navigate directly. Reduced motion and Data Saver also use direct navigation. A slow route offers a visible navigation recovery link.

## Verification

- Edge checked desktop at 1920 × 1080, 1440 × 900, 1366 × 768 and 1280 × 720, tablet at 1024 × 768 and 768 × 1024, and mobile at 390 × 844, 360 × 800 and 320 × 640. The screenshot set uses the shared navbar and real gateway routes.
- The browser exercised physical-door and keyboard activation, the wall between openings, hover, Escape, Skip, repeat activation, Back, reduced motion, portrait touch, rejected media and delayed media. The signed-out Atelier path returned to sign-in with the new design URL. A signed-in session fixture opened the Original Design editor, saved a draft and resumed the identical design ID and prompt. The fixture supplied account identity only.
- Scoped ESLint and TypeScript passed. On Node 22.17.0 the default test script needs `--experimental-strip-types` to load the repository’s TypeScript modules. With that runtime flag all 611 tests passed.
- The Webpack production build passed and generated all 106 static pages. The signed-in recording was decoded through its end at 1440 × 900. [Build log](../../coverage/house-of-memora/phase-a1/build-final.log)
- [Desktop idle](../../coverage/house-of-memora/phase-a1/desktop-1440.png) · [Mobile idle](../../coverage/house-of-memora/phase-a1/idle-390.png) · [Saved draft](../../coverage/house-of-memora/phase-a1/saved-original.png) · [Signed-in walkthrough](../../coverage/house-of-memora/phase-a1/studio-gateway-signed-in.webm)
- [Browser results](../../coverage/house-of-memora/phase-a1/results.json) · [Final responsive bounds](../../coverage/house-of-memora/phase-a1/responsive-final.json) · [Signed-in interaction trace](../../coverage/house-of-memora/phase-a1/signed-in-results.json) · [Both endpoint fade traces](../../coverage/house-of-memora/phase-a1/handoff.json)

## Current limits

Saved designs lists original drafts that the existing device storage can resume directly by ID. Preset working drafts stay in their existing product-specific recovery flow. Physical iOS and Android browsers were outside the Edge verification.

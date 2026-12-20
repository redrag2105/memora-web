# The House of MEMORA · Phase A Revision

Scope `/design` on `dev`, based on `87163ad`. The storefront owns the reserved navbar. The boutique consumes the remaining dynamic viewport and can grow for zoomed content. Its heading is available to assistive technology. The two destination signs and their links stay in HTML.

## Component and asset ownership

| Source | Responsibility |
| --- | --- |
| `studio-gate.tsx`, `studio-gate.module.css` | Wall-to-wall scene and responsive signs, two standard navigation targets, status and fallback. |
| `gateway-portals.ts` | Shared space labels, routes and scene centerlines. |
| `boutique-environment.tsx`, `gateway-scene.tsx` | One demand-rendered R3F room with floor, walls, soffit, foreground columns and two open corridors. Gallery furnishings use glass surfaces, stone bases and real catalog models. The atelier has a desk, an existing inspiration image, loose stones and an open brass study. Pale matte architecture uses diffuse lighting. Metal and glass retain physical materials and directional environment reflections. The directional shadow map is fixed during movement. |
| `gateway-drafts.tsx` | Shared Radix `Sheet` as a desktop drawer and mobile bottom sheet. Titles, draft state and dates come from existing owner-scoped records. Resume opens the saved UUID directly. |
| `use-gateway-passage.ts`, `storefront-frame.tsx` | Retain duplicate-click prevention, Escape, history handling and destination focus. During route preparation the view stays in the boutique with one status. The gateway opts out of the redundant storefront cover. |

The two GLBs in `public/showcase/atelier/house-*.glb` match the published `BAR_001_SW` and `SIGNET_002_FP` model bytes. They use the existing ring preparation and normalization utility. Display-only finishes and mounting poses are local to the gallery. The two desktop and portrait WebPs are captures of the same room. Desktop model assets are loaded only after the shared scene is eligible. The repository contains no ready-made, licensed boutique interior with the two required passages. This revision uses an authored modular scene. A higher-detail interior would require a project-owned optimized room GLB with a clear aisle through each doorway, a pale-stone material set and baked lighting or a lightweight lightmap package.

## Camera and routing

Each centered rail runs from the aspect-fitted lobby through an approach point at `z=4.3`, a threshold sample at `z=.22`, and into the clear aisle to `z=-4.1`. The view ends facing the inside aisle while the rear wall sits at `z=-13`. The showroom cases and bench sit to either side of the centerlines. Both rails use the same fixed FOV, easing and render scale. The target phase hands off at about 750 ms when rendering keeps pace. The Collections link uses the current `/collection` flow. The original link keeps `/design/new` unprefetched, allocates once on activation, and uses the existing sign-in continuation. A stalled destination retains the boutique and exposes a reload control.

## Browser evidence

- [Live desktop](../../coverage/house-of-memora/live-1440.png) · [Both portal journeys](../../coverage/house-of-memora/both-journeys.webm)
- [1920 × 1080](../../coverage/house-of-memora/viewport-1920.png) · [1440 × 900](../../coverage/house-of-memora/viewport-1440.png) · [1366 × 768](../../coverage/house-of-memora/viewport-1366.png) · [1280 × 720](../../coverage/house-of-memora/viewport-1280.png)
- [768 × 1024](../../coverage/house-of-memora/viewport-768.png) · [390 × 844](../../coverage/house-of-memora/viewport-390.png) · [375 × 667](../../coverage/house-of-memora/viewport-375.png) · [320 × 640](../../coverage/house-of-memora/viewport-320.png)
- [Saved designs drawer](../../coverage/house-of-memora/drawer-1440.png) · [Mobile sheet](../../coverage/house-of-memora/sheet-390.png) · [CTA bounds and interaction results](../../coverage/house-of-memora/browser.json)
- [WebGL disabled](../../coverage/house-of-memora/webgl-disabled.png) · [Delayed navigation](../../coverage/house-of-memora/stalled-navigation.png) · [Fallback results](../../coverage/house-of-memora/resilience.json)

Edge checked both CTA bounds, no horizontal overflow, signed-out return URLs, rapid double activation, Escape, Back, refresh, same-ID resume and different-account isolation. The recording decoded at 1440 × 900 and keyboard activation moved focus into the destination. The published PDP returned Buy Now, Add to bag and the correct Make it truly yours link. Tests used a fixture for account identity, published catalog data and the actual application routes. Physical-device rendering and live payment were outside this run. [Recording and focus verification](../../coverage/house-of-memora/recording-and-focus.json) · [Product Detail response](../../coverage/house-of-memora/product-entry.json)

In unrecorded Edge on the workstation’s Intel GPU, the camera handed off after 780 ms. The median frame interval was 17 ms across 42 samples, and the canvas issued zero WebGL clears during a 450 ms idle measurement. The stable 0.75 DPR produced 1080 × 627 render pixels at 1440 × 900. These measurements cover the camera passage. The destination URL also depends on the live catalog and authentication responses. [GPU measurements](../../coverage/house-of-memora/performance-gpu.json)

Focused ESLint and TypeScript completed successfully. All 611 automated tests passed. [ESLint](../../coverage/house-of-memora/lint.log) · [TypeScript](../../coverage/house-of-memora/typecheck.log) · [Test log](../../coverage/house-of-memora/unit.log)

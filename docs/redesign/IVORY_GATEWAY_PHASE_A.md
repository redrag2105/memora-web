# The Ivory Gateway · Phase A

Implemented on `dev` over `967fcfd` and the local Phase 02C changes. The entrance is scoped to `/design`.

## Implementation

| Source | Ownership |
| --- | --- |
| `app/(marketing)/design/page.tsx` and `studio-gate/studio-gate.tsx` | Render both route choices as HTML links with the existing sculptural buttons and medallions. The page loads a shared decorative canvas on eligible desktops. The scene and its still share the same stage dimensions. |
| `studio-gate/gateway-scene.tsx` | Three.js and React Three Fiber render one facade with two shaped openings, layered jambs, rooms, pedestals and an illuminated stone floor. The left exhibit uses the verified MEMORA catalog Signet image on a plane. The right exhibit is an abstract study built from two open curves. It represents a creative starting point. The camera moves through the extruded opening toward the room behind it. |
| `studio-gate/studio-gate.module.css` and `public/showcase/atelier/ivory-gateway.webp` | Luminous type, ivory backgrounds and responsive editorial layout. The fallback is a WebP capture of the shared 3D scene and retains both entry points. |
| `studio-gate/use-gateway-passage.ts`, `page-transition-layer.tsx` and `ui/storefront-frame.tsx` | A local activation lock and timed camera passage hand off to the existing storefront router, ivory route feedback and destination focus. |
| `studio-gate/gateway-drafts.tsx`, `lib/catalog/original-design-draft.ts` and `original-design-workspace.tsx` | The entrance reads validated records for the current owner. It uses the saved title, a bounded note excerpt or Untitled original design. Dates come from the stored `updatedAt`. Existing workspaces and draft storage retain their original behavior. |
| `ui/design-from-scratch-link.tsx` | The original-entry path is shared with the direct landing and Collections links. |

## Navigation and recovery

- **Explore collections** opens `/collection` and creates no draft. Product Detail and Preset Studio continue through their existing routes.
- **Design an original ring** opens `/design/new` once. That route owns ID allocation. A signed-out customer is sent to the existing sign-in page with the exact new ID in the return URL. No preset or configuration is passed. Resume opens `/design/new/[designId]` for the actual owner-scoped record.
- The live passage starts with camera approach and enters an ivory threshold fade at about 500 ms. It hands off at about 650 ms. The shared route cover handles slower routes. Escape cancels before dispatch, and a stalled route exposes a focused reload control. Back, refresh, resume and direct links do not run the portal camera.
- Narrow screens, reduced motion, data-saver mode, and an unavailable or lost WebGL context use the same content and direct navigation. The live scene caps idle DPR at 1.2, lowers it to .72 during passage, uses demand rendering and computes the directional shadow map once. Matte architectural geometry uses a lightweight diffuse material. The satin jewelry studies keep their environment reflections.

## Browser evidence

| Surface | Evidence |
| --- | --- |
| Phase 02C reference | [Before · studio entrance](../../coverage/atelier-02c/after/entry-1440.png) |
| Live architecture | [1440 px](../../coverage/ivory-gateway/desktop-1440.png) · [Scene study](../../coverage/ivory-gateway/visual-study.png) |
| Responsive fallback | [320 px](../../coverage/ivory-gateway/fallback-320.png) · [375 px](../../coverage/ivory-gateway/fallback-375.png) · [768 px](../../coverage/ivory-gateway/fallback-768.png) · [1024 px](../../coverage/ivory-gateway/fallback-1024.png) · [1440 px](../../coverage/ivory-gateway/fallback-1440.png) · [1920 px](../../coverage/ivory-gateway/fallback-1920.png) |
| Both camera passages | [Browser recording](../../coverage/ivory-gateway/both-portals.webm) |
| Saved design | [Owner-scoped draft row](../../coverage/ivory-gateway/saved-draft.png) |
| Fallback and delayed route | [WebGL disabled](../../coverage/ivory-gateway/webgl-disabled.png) · [Stalled navigation recovery](../../coverage/ivory-gateway/stalled-navigation.png) · [Results](../../coverage/ivory-gateway/resilience.json) |

## Verification and performance

- Edge verified both actions fit the six required viewports, keyboard focus and Escape cancellation, Back and refresh without replay, and no original-entry request on hover. Two rapid activations issued one original-entry request. The same design ID survived the sign-in return and draft resume. A different account fixture could not see that draft in the same browser storage. Pressing Enter moved focus to the destination content. The 1440 × 900 recording decoded in Edge and runs 12.6 seconds. [Browser results](../../coverage/ivory-gateway/results.json) · [Recording and destination focus](../../coverage/ivory-gateway/recording-and-focus.json)
- In an unrecorded 1440 × 900 run, the live canvas was 1285 × 479 before approach and issued zero WebGL clears over 450 ms at rest. The measured approach-to-router handoff was 701 ms. Software rendering recorded a 50 ms median animation-frame interval, with a 133 ms outlier. The compressed fallback is about 20 KB. [Performance results](../../coverage/ivory-gateway/performance.json)
- All 611 automated tests passed. Focused ESLint and TypeScript exited cleanly. The production Webpack build completed, including postbuild. [Test log](../../coverage/ivory-gateway/unit.log) · [ESLint](../../coverage/ivory-gateway/lint.log) · [TypeScript](../../coverage/ivory-gateway/typecheck.log) · [Build log](../../coverage/ivory-gateway/build.log)

The browser harness uses local Edge and software WebGL. Account-session responses use an isolated fixture. The actual Collection route, server original-entry redirect and client draft persistence are exercised. Motion was not benchmarked on a physical GPU or phone. Live sign-in and production purchase were outside the browser run.

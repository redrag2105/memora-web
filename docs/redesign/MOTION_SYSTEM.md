# MEMORA customer motion system

Movement gives a piece of jewelry weight, shows a change of state or confirms an action. Home allocates time to material and craft. Discovery ties motion to the item the visitor is browsing. Studio, account and checkout prioritize immediate feedback, stable geometry and understandable state.

## Scroll ownership

| Policy | Routes and surfaces | Behavior |
| --- | --- | --- |
| Showcase | Home and its sections | Wheel inertia through Lenis. Curtain and assembly own independent, reversible GSAP timelines. Native touch, keyboard and scrollbar. Static storyboard for reduced motion and short viewports. |
| Discovery | Collection chapter index, chapter and piece detail, About, Blog, Sizing | Responsive wheel profile. Vertical document flow. The chapter design gallery has a native horizontal rail, visible controls and normal tab order. |
| Precision | Ring Studio, recovery/edit and shared model preview, personalized order editor, WebAR demo | Native page and panel scrolling. Model canvas handles evidenced local drag, zoom, pinch and keyboard commands. Identity and selection remain with the published catalog and existing editor. |
| Transaction | Cart, checkout, identity, guest verification, Orders, delivery, claims, My Memories, invitation, consultation, privacy and unknown routes | Native scrolling with immediate input and navigation, short local feedback and content-matched loading. Access gates and route redirects remain server-owned. |

`lib/motion.ts` decides the active policy. `MarketingScrollProvider` in the root layout owns Lenis setup and teardown. Lenis writes to the real document scroller. GSAP subscribes through its native ScrollTrigger integration. One GSAP ticker advances the Lenis instance. Overlay content, nested scrollers and product canvases declare local input ownership. Reduced motion disables Lenis and hands scroll to the document. Use a single measurement refresh when the route or motion policy changes.

Next and the browser retain history placement. Link actions begin navigation immediately. Same-page hashes preserve URL and useful focus, then use the shared anchor bridge. Home's existing no-hash hard-reload reset leaves history traversal and direct hashes intact.

Home and discovery use lerp `.10` and wheel multiplier `.90`. Only Home uses the .15 s curtain and .30 s assembly scrub. The browser comparison selected the responsive document input after small deltas reached the first visible frame faster and settled sooner. Lenis stays lerp-only in production. [Profile measurements](QA_REPORT.md)

## Tokens

| Token | Time | Usage |
| --- | ---: | --- |
| Press | 100 ms | Button compression and dismissal of small overlays. |
| Micro | 150 ms | Focus/selection and dialog exit. |
| Fast | 190 ms | Local replacement, menu surfaces and the discovery route reveal. |
| Normal | 270 ms | Dialog enter, toolbar and content expansion. |
| Expressive | 340 ms | Sheet enter and navbar menu geometry. |
| Cinematic | 610 ms | Navbar compact morph and exceptional visual transitions. |

| Easing | Curve | Usage |
| --- | --- | --- |
| Standard | `cubic-bezier(.25,.1,.25,1)` | Updates that preserve material or surface continuity. |
| Enter | `cubic-bezier(.22,1,.36,1)` | Brief visual orientation. |
| Exit | `cubic-bezier(.46,.03,.75,.48)` | Controlled release. |
| Precise | `cubic-bezier(.2,.72,.24,1)` | Direct manipulation feedback. |
| Settle | `cubic-bezier(.22,.83,.31,1)` | Sheets, dialogs and subtle depth changes. |

Use `app/motion.css` for CSS and `lib/motion.ts` for TypeScript. Keep press scale around .985 for ordinary controls, 2.5% image scale for hovered discovery artwork, 5–8 px for floating small surfaces, and 24–26 px for sheet entry. A new local curve should correspond to a specific physical object or gesture.

## Patterns

Chapter III starts inside the sticky assembly score, then continues in normal document flow. The same score publishes the handoff to the actual showroom. Raw scroll, settled score, 3D model pose and exhibit masks own separate properties. Use the art wrapper for the directional reveal, the inner image for hover scale, and the label for direct navigation. Leave product images and links usable in their static layout for reduced motion, keyboard, touch and loading failure.

- Use the existing shared slots (`button`, `dialog-content`, `sheet-content`, `select-content`, and similar). Keep the primitive's state and focus behavior, and define motion through the slot styles. Radix controls its own focus and scroll lock. Use `useDialogScrollLock(open)` for the custom menu or a custom modal with a separate focus owner. The shared lock supports overlap and a Lenis instance created during an open lock.
- Use `StorefrontLink` for route changes and ordinary destination anchors for meaningful same-page scroll. Leave route forms and actions stable during loading, retain useful content, render the actual async state and use matched skeleton dimensions. Set `data-loading-region` and `data-loaded-region` on discovery content when crossfading a known region.
- Keep the scroll handler lightweight and scoped. Design rails use native overflow and proximity snap. Canvas and inner scroll regions own only their gestures. Preserve browser zoom and keyboard movement.
- Keep price, forms, errors and confirmations readable on the first frame. Selections are immediate. A state animation can acknowledge existing local or server state without controlling when it changes.
- Keep different object weights legible in Home. The ring and stone have anticipation, contact and a hold. Fingerprint and SoundWave stay fixed to their ring surfaces. Keep the available box cavity, ring seat, lid clearance and cargo volume consistent through placement, load, close and departure. Position annotations against the identified object contact and fade after its hold. The showroom is the next region of the same scroll.
- The primary fabric pose comes from scroll progress. Bounded input velocity adds a small secondary deflection and settles on idle. Camera angles and stage placement come from the assembly score. Reversing scroll runs the same poses in reverse.

## Accessibility and performance

Support visible focus, keyboard navigation, native touch, readable captions at narrow sizes, Escape and focus return. Ensure static media and controls cover the reduced-motion paths. Keep navigable content rendered before enhancements. Avoid animation-dependent clicks, forced vertical snapping, waiting for a transition before routing, unbounded velocity, broad permanent `will-change`, continuous offscreen 3D and per-frame full-screen effects.

Target input onset within the first two rendered frames on capable hardware, controls responding within 100 ms, 190 ms or shorter discovery replacement, and no movement of checkout or Studio controls during data updates. Track the browser's actual frame intervals, long tasks, CLS and LCP independently of recording frame rate. Track trigger count and stable scene memory after repeated navigation. The release budget follows the Core Web Vitals goals of LCP ≤2.5 s, CLS ≤.1 and INP ≤200 ms at the 75th percentile when field data is available.

## QA

Use the same inputs for profile comparisons. Check wheel pulses, trackpad-like pixel deltas, reverse and stop, keyboard, scrollbar and native touch. Exercise rapid toggle, resize, reduced-motion change, route exit, Back/Forward and no-JS content. Confirm a public Home → Collection → Piece → Studio path and accessible guest Cart, Checkout and Orders states. Use authorized synthetic data and approved integrations for the protected states. Use screen recordings and intermediate frames, plus focused lint, TypeScript and relevant regression tests.

Run `node scripts/quality/capture-global-motion.mjs http://localhost:5176 <output> all` for the route and motion audit. Run `node scripts/quality/capture-renaissance.mjs http://localhost:5176 <output> flagship-v7` for the chapter score and fallbacks. See [the verification results](QA_REPORT.md).

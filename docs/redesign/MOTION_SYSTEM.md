# MEMORA customer motion system

Movement gives a piece of jewelry weight, shows a change of state or confirms an action. Home allocates time to material and craft. Discovery ties motion to the item the visitor is browsing. Studio, account and checkout prioritize immediate feedback, stable geometry and understandable state.

## Continuity across states

Treat every visible change as a motion state. Cover hover, focus, press, status, tab and panel changes, text and value replacements, layout, image and 3D model changes in both directions. Prefer a smooth morph like the Orders list. Keep shared elements mounted, interpolate position and scale, and crossfade distinct content with shared motion tokens. Allow immediate input and retarget interrupted transitions. Preserve keyboard focus and apply the final state immediately for reduced motion. Verify intermediate frames, rapid reversal and the settled layout in the production build and preview.

## Account Orders

Use a single interactive ring canvas for the stage and search. Translate and scale its parent while the search surface enters from the right on desktop or below on phones. Measure the code, individual title lines, configuration and controls before and after the change. Animate their transforms from the painted position over the same 800 ms curve. Closing during the move uses the current pose. Reduced motion goes straight to the target layout. Scope dragging to the canvas and carousel and allow native vertical scrolling.

## Scroll ownership

| Policy | Routes and surfaces | Behavior |
| --- | --- | --- |
| Showcase | Home and its sections | Wheel inertia through Lenis. Curtain and assembly own independent, reversible GSAP timelines. Native touch, keyboard and scrollbar. Static storyboard for reduced motion and short viewports. |
| Discovery | Collection anthology, chapter and piece detail, About, Blog, Sizing | Responsive wheel profile, vertical document flow and normal tab order. Collection animates local artwork inside fixed gallery frames. |
| Precision | Ring Studio, recovery/edit and shared model preview, personalized order editor, WebAR demo | Native page and panel scrolling. Model canvas handles evidenced local drag, zoom, pinch and keyboard commands. Identity and selection remain with the published catalog and existing editor. |
| Transaction | Cart, checkout, identity, guest verification, Orders, delivery, claims, My Memories, invitation, consultation, privacy and unknown routes | Native scrolling with immediate input and navigation, short local feedback and content-matched loading. Access gates and route redirects remain server-owned. |

`lib/motion.ts` decides the active policy. `MarketingScrollProvider` in the root layout owns Lenis setup and teardown. Lenis writes to the real document scroller. GSAP subscribes through its native ScrollTrigger integration. One GSAP ticker advances the Lenis instance. Overlay content, nested scrollers and product canvases declare local input ownership. Reduced motion disables Lenis and hands scroll to the document. Use a single measurement refresh when the route or motion policy changes.

New route and semantic screen entries reset the document and ScrollTrigger's measurement position before the next refresh. The shared navigation provider remembers known client history entries. Cross-document history and unknown entries use browser restoration. Same-page hashes preserve URL and useful focus, then use the shared anchor bridge. Reloading Home clears the section hash and starts at the campaign. Inner-page reloads preserve explicit anchors and otherwise start at the top. [Scroll placement policy and browser evidence](SEAMLESS_EXPERIENCE.md#scroll-intent)

Home uses lerp `.085` and wheel multiplier `.90`. It softens wheel deltas above 110 px before Lenis applies the multiplier. Discovery keeps lerp `.10` and multiplier `.90`. Home's silk follows document position directly, with local tension and hem follow preserving the fabric response. Assembly uses a .28 s scrub. Lenis wheel input stays lerp-only in production.

User-initiated anchor and exhibit navigation use the scroll bridge with an explicit easing and a bounded duration. Wheel, pointer and navigation input can cancel the programmatic movement. Immediate restoration and initial geometry correction remain separate. Reference-counted dialog locks tolerate repeated release and lock the document root to preserve sticky stage geometry. The route provider and showcase geometry changes coalesce explicit global refresh requests onto one animation frame.

## Route arrivals

| Surface | Motion already in place |
| --- | --- |
| Landing | First-visit opening and scroll-led chapters. Returning to Home has no loading cover. |
| Collection Cabinet and Salon | Cabinet entrance, chapter artwork and Salon hero/media reveals. The Intro and Studio gateways can own their complete handoff to the destination. |
| Product Detail, About, Blog and Sizing | Discovery route reveal and data-matched loading where present. Product Detail retains its local image and estimate handoff. |
| Cart, Checkout, Profile and Studio | Local Cart reveal, Checkout steps, Profile workspace sections, and Studio chapters and settings already have their own motion. |

Client-side arrivals use one reveal. A pending navigation shows its opaque destination skeleton immediately and fades that cover out over the fully opaque page after commit. A ready route without a cover can use the shared 190 ms opacity reveal. The reveal lives outside the streamed content boundary, so a later Suspense commit cannot restart it. Local placeholder crossfades require a named matching content region. Orders, Claims and Memory use their semantic screen keys. Profile uses its own section motion. Reduced motion presents the ready screen immediately.

Collection uses one pair of closed doors from the navigation request through the Cabinet commit. The first rendered frame with the Cabinet keeps the doors closed. The existing opening score then reveals the Cabinet. The Studio passage can supply its own cover, and history and direct chapter links keep their scroll placement.

Digital Memory gives the spread a longer section of scroll travel. The nearer prints open first. The outer pair follows on the same scroll score. Scroll changes settle over a short easing window, and CSS gallery transitions begin once the spread has landed. The four neighbouring images decode on approach. Touch uses the envelope button and the drawer retains its own score.

## The Moving Anthology

The Cabinet settles the product posters in 720 ms with 80 ms between objects. Hover and keyboard focus raise the selected ring and shift its arrow. The same-page index uses the shared anchor bridge and moves focus to the destination chapter. Its outgoing history entry records scroll position and keyboard focus so an interrupted scroll can return to the previous reading point. The shared route owner handles Explore and browser history.

Each chapter owns one reversible ScrollTrigger spanning its own passage through the viewport. Arrival opens at the 91% viewport line. The image planes settle in roughly the first 28% of the score, hold through 77%, then travel a smaller distance in the opposite direction. Aurelia moves vertically with its champagne fold. Nocturne moves across a panorama as its ocean-blue crest drifts right. Roseraie reverses direction with its rose-gold fabric. The .30 s scrub follows the shared Lenis document. Mobile reduces displacement, and reduced motion keeps the same artwork and controls in their settled positions. The wide score has no pin, extra scroll runway or separate ticker.

The chapter wrapper owns its match-media context and reverts inline transforms and triggers when the route or preference changes. Font readiness requests one geometry refresh. The Cabinet and gallery share offline image assets, so the anthology releases with no GPU scene.

## Storefront navbar

The signature Storefront Menu follows the timeline approved at `2f0a77d`. Width uses its original CustomEase for 610 ms. The 500 ms drop starts with width. Height starts at 150 ms and runs for 870 ms with its own original CustomEase. At 210 ms the masked links start their 50 px rise, with 360 ms per link and 50 ms spacing. The aside moves horizontally by 20 px over 500 ms from the same offset. The total duration is 1,020 ms, with both directions at 1× and reversals beginning at the current playhead. Preserve this score unless a replacement has visual approval.

The Luminous shell interpolates its header between 64 and 52 px, its radius between 0 and 26 px, and the emblem, wordmark and padding with the same compact progress. Compact width follows the intrinsic action row, measured when its width or the viewport changes, and is capped by the available viewport. The expanded shell has a 24 px radius. Panel focus becomes available at the open boundary. Ordinary dismissal retains the shared scroll lock through reverse completion. A navigation action releases its lock before starting the destination. Reduced motion applies the destination immediately. [Comparative verification](QA_REPORT.md)

## V8 showcase choreography

The curtain samples primary scroll once per GSAP tick. The opening blends from its current transform into the canonical pose when scroll takes over. After that, the curtain travels slowly while the fold forms, gathers speed across the center and meets the stage on one continuous curve. Tension and trailing hem settle at different rates, with bounded movement from velocity. An idle curtain resolves back to the same geometry at any scroll position.

The assembly maps scroll to physical poses through the marks in `assembly-score.ts`. Neighbouring beats share velocity at their boundary. The 700 svh desktop and 600 svh narrow runways give the finished engravings time to read and give the packing actions separate distances. The van rolls in, opens its doors, receives the raised box and closes the doors at a deliberate pace. The departure gets the fast accent. Notes and sample traces follow their pose cues, as do gemstone contact, ring placement and cargo clearance. A note's rule, title and copy share one amount with an 11 px entrance and 8 px exit. Later changes of dock travel over 720 ms. Demand rendering stops when scroll and overlays settle.

The enclosing scroll measures the actual Gallery entry. Its clip uses the structural scroll position, while the product remains on the eased score until the stage reaches its sticky boundary. At release the score reaches its terminal pose, one final frame invalidates the Canvas, and the real Gallery leaves its temporary inert state. Scrolling upward restores the same state in reverse. [Measured geometry and transitions](QA_REPORT.md)

Chapter III uses the assembly's structural clip from the van's departure cue at `.948` to the release at `.988`. The cargo and closed doors remain in view before Gallery starts to rise. The road edge follows one easing curve over that window. The root document and the full-page route loading cover hide their scrollbar indicators through CSS. Horizontal rails, local panel controls and the document's native scroll behavior keep their own affordances.

## Gallery of Identities · Scroll journey

The gallery has a single native sticky viewport and one scoped ScrollTrigger. Assembly writes its incoming reveal to the visual stage inside that viewport. The Gallery trigger starts when the section itself reaches the top, after Assembly has released and the Gallery has arrived. The final Gallery hold flows directly into Atelier as the sticky container ends.

| Three-exhibit score | Normalized travel |
| --- | --- |
| Overview hold | 0–3.5% |
| Architecture opens into Aurelia | 3.5–28.5% |
| Aurelia hold | 28.5–36.9% |
| Nocturne opens | 36.9–59.1% |
| Nocturne hold | 59.1–67.4% |
| Roseraie opens | 67.4–89.6% |
| Roseraie hold | 89.6–98% |
| Natural release | 98–100% |

Three exhibits use 252 svh of vertical travel including the Assembly overlap. The score adapts to the count from the published catalog. ScrollTrigger samples the existing document scroller and Lenis continues as the wheel owner. Manual scrolling interpolates measured rectangles with a bounded cubic curve. In the opening, the featured panel grows throughout while the stacked panels make space to separate and rise. Each overview picture ends at its panel label and stays clipped to its panel as that panel moves. Artwork scales gently inside its crop during reading holds. On rail activation the same renderer takes the currently painted rectangles to the target hold. Lenis supplies the progress and uses the target's original document position. Adjacent and distant selections use 760 ms and 840 ms with the curve `M0,0 C.22,.04 .12,1 1,1`. Editorial content fades as a group gated by the available width. A wheel or keyboard interruption blends the painted geometry back to the document score. Resize cancels the old destination and recomputes the geometry. Focus moves into the story only after the requested hold settles.

Direct navigation computes the destination rectangles once per selection and reuses them throughout the move. The renderer only publishes changed panel properties. A refresh leaves an in-flight selection active when the measured gallery dimensions and trigger range are unchanged. A rejected scroll request releases the direct selection through the existing 320 ms recovery.

The immersive stage starts at `64em` wide and `40em` high for visitors who allow motion. Other sizes and reduced motion see the same stories in normal flow. Only the currently accessible label, rail or story receives focus. [Verification](QA_REPORT.md)

Digital Memory uses 105 svh of pinned travel on eligible desktop viewports. The seal starts lifting while the envelope settles. Continuous pacing gives the flap, poster lift, rotation and final spread their own visible distance. Mobile opens the envelope on tap.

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
## Chapter IV · The Living Atelier

The Gallery releases into the Atelier in document flow. One scoped entrance reveals the copy and sculpture. The Atelier stays interactive without pinning or adding a scroll interval. The next scroll passes a single edge into Customer Journey.

The material radio updates immediately. The 660 ms sweep moves a reflection across the metal, blends color and roughness and settles the small turn back to the chosen view. A new choice starts from the current surface and stops the previous tween. Mouse drag and two rotation buttons share a bounded view angle. Wheel and vertical touch remain available for page scroll.

The scene mounts near the viewport, renders on demand and releases its owned scene on exit or document hide. The matched posters support reduced motion and failed live rendering while retaining the catalog controls and Studio link. With motion enabled, the Assembly retains its scroll timeline through a renderer failure. Its neighbouring stills blend by pose during loading and after the one automatic retry.
## Chapter IV refinement · The Personal Atelier

One demand-rendered canvas owns the prepared model. Form changes keep the current ring visible until the target loads, then seat the new silhouette in the same camera. Metal blends its PBR response under a short light sweep. Gemstones hold their seat while a facet light peaks and settles. Sample engravings reveal through the shared UV relief shader.

Pointer drag and keyboard arrows control an unrestricted azimuth and bounded pitch. A short inertia pass decays after release. Vertical touch and wheel input continue to scroll the page. Reduced motion keeps interaction available with immediate updates. The offscreen observer releases the canvas, and the current preview survives within the browser tab.

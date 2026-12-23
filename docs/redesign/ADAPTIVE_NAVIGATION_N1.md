# Adaptive Navigation N1 · Maison Signature Footer

`dev` and its local `origin/dev` reference matched the reviewed commit `b1e7e4d` at the start of N1. The worktree also contained C3 and Studio edits. The navigation work uses the existing storefront frame, links, scroll owner and menu timeline.

## Policy and ownership

`lib/ui/storefront-navigation.ts` defines the intended header variant, behavior and owner, footer variant and owner, campaign eligibility and immersive handoff. The `render` field records how N1 actually renders each screen. It carries the explicit compatibility presentation for Commerce, Focused and Workspace screens whose migrations follow later. The frame mounts its own header or footer only when the active rendering policy calls for it. In particular, Collection, Salon and Product Detail own their Maison Footer inside the page. Sizing now uses one global header in the reserved slot.

Profile publishes authentication state after the existing session read. Memory publishes editor or showcase state after resolving the card and its edit access. Checkout publishes Complete from its rendered workflow state. The publication is scoped to its mounted route and cleared on exit. The N1 compatibility layout for these stateful routes stays stable during hydration. The policy can accept a confirmed payment-processing state for a subsequent migration. Order tasks presented in a dialog inherit the page chrome. Search parameters continue to identify semantic screen changes independently of access, with local filters and configuration excluded from the route key.

The single navbar supports a scroll-morph switch at the existing GSAP hook. N1 continues to opt the current frame consumers into the approved score. Its width and height curves, stagger, reverse playhead, scroll lock, focus and reduced-motion behavior retain their existing animation owner. Route covers use the same policy for their reserved header offset. The Studio Gateway's doorway media and handoff keep their existing route owner.

## Route inventory

The **N1 rendering** column describes mounted site chrome, including compatibility behavior. Page headings, contextual toolbars, confirmation footers, composers and sticky purchase actions are local UI.

| Route and screen | Page or workspace owner | N1 rendering | Target | Scroll, transition and state |
| --- | --- | --- | --- | --- |
| `/` Landing | `LuminousHome`, Home Opening, Memory Lens | Frame editorial navbar and campaign, page Maison silk | Editorial / Maison silk | Lenis showcase, first-entry opening and editorial pinned sections. Native reduced-motion fallback. |
| `/about` | About marketing page | Frame overlay, campaign, page Maison knockout | Editorial / Maison | Lenis discovery and page-owned silk. |
| `/blog` | Blog marketing page | Frame overlay, page Maison standard | Editorial / Maison | Lenis discovery and shared reveal. |
| `/collection` Cabinet | `CollectionExhibition` | Frame overlay, campaign, page Maison silk | Editorial / Maison | Cabinet entrance, chapter anchors and restoration. Loading shell has no duplicate footer. |
| `/collection/[id]` Salon | `CollectionSalon` | Frame overlay, campaign, page Maison silk | Editorial / Maison | Lenis discovery, catalog skeleton and gallery browsing. Legacy detail view supplies its own knockout to the same footer. |
| `/collection/[id]/[productId]` Product Detail | `ProductDetailPage` | Frame overlay and existing morph, campaign, page Maison standard | Commerce / Maison standard | Native document scroll, sticky product panel and mobile action, catalog skeleton. Configuration changes retain the screen. |
| `/sizing` Ring Size Guide | `SizeGuidePage` | One reserved frame navbar, page Maison knockout | Commerce / Essential | Native document scroll. Size tools are local interactions. |
| `/design` Studio Gateway | `StudioGate` | Reserved frame navbar, no footer | Commerce immersive / None | Existing doorway video, skip, handoff and compatible fallback. |
| `/design/[productId]` Preset Studio | Published Ring Designer / `AtelierShell` | Workspace header, no frame footer | Workspace / None | Precision scroll, sticky editor controls, catalog loading and preserved return intent. |
| `/design/new/[designId]`, `/design/custom/[productId]` Original and Custom reference | Original Design workspace or Custom Design Access | Workspace or contextual access masthead, no frame footer | Workspace / None | Account-gated draft, unsaved work and approved reference states, precision scroll. |
| `/design/edit/[draftId]` | Edit Cart Design / `AtelierShell` | Workspace header, no frame footer | Workspace / None | Verified draft scope, protected editing, exact return path and editor skeleton. |
| `/design/shared` | Shared Design Preview | Frame overlay and frame Maison standard | Focused / Micro | Native read-only preview, Design Code response states, viewer-local controls. |
| `/consultation` | `ConsultationWorkspace` | Reserved frame navbar and frame Maison standard | Workspace / None | Native page and internal conversation. Auth and guest eligibility come from existing flags and session checks. The launcher dialog preserves parent chrome. |
| `/cart` | Cart layout | Reserved frame navbar and frame Maison standard | Commerce / Essential | Native, sticky receipt and mobile dock, guest and account selections. Footer consumes the existing dock reserve. |
| `/checkout` Details and Review | `CheckoutFrame` and Cart checkout | Contextual focused masthead, local action dock, no site footer | Focused / Micro | Native, exact signed review and address/identity states. Browser Back and stage changes retain transaction ownership. |
| `/checkout?deposit=…` Deposit and processing | Checkout Deposit / PayOS UI | Contextual focused masthead and payment UI, no site footer | Focused / Micro, or None footer during processing | Payment state comes from the authorized snapshot. Active processing keeps the existing layout. |
| `/checkout` Complete | `CheckoutComplete` | Page acknowledgement mark, no frame chrome | None / None | Verified completion or isolated preview. The mark is acknowledgement content. |
| `/profile` signed out or signed in | `MemoraAccount`, Auth Form or Account Workspace | Reserved navbar and utility footer in both states | Focused / Micro or Commerce / Essential | Existing session and safe return intent. No session request is added by chrome publication. |
| `/forgot-password`, `/account/reset-password`, `/auth/error` | Password Recovery or Auth Error | Focused brand masthead, no site footer | Focused / Micro | Native form and recovery. Redirect tokens remain with the identity flow. |
| `/profile/guest-orders` | Guest-account linking page | Reserved navbar and utility footer | Focused / Micro | Existing guest proof and signed-in linking state. |
| `/order-status` List, guest tracking, detail and Ring Folio | Orders route and Account/Guest Orders | Reserved navbar and utility footer, local account headers | Commerce / Essential | Native order views, pending skeleton and order/ring semantic key. Pagination and status filters keep the same chrome. |
| `/order-status` quote or payment task | Authorized order task controls | Dialog inherits parent header and footer | Focused / Micro if later presented as a standalone screen | Query intent alone leaves parent chrome in place. Existing authorization and task state remain the authority. |
| `/account/claims` List and Detail | Claims page and Account/Guest Claims | Reserved navbar and utility footer | Commerce / Essential | Native with exact claim view, current guest access and account scope. |
| `/orders/[orderId]/personalize` | `PersonalizationWorkspace`, Soundwave and Fingerprint editors | Workspace chrome only | Workspace / None | Editor-local scroll, version and consent guards, unsaved confirmation and dedicated loading. Invalid or missing selection uses recovery or redirect. |
| `/account/memory` Shelf | `AccountMemoryCards` and Account Page Shell | Reserved navbar and utility footer | Commerce / Essential | Native shelf with protected list loading. Tab and pagination remain local. |
| `/account/memory` Authorized card showcase | Memory Showcase | Reserved navbar and utility footer retained | Focused / None | Resolved active card publishes showcase state. Protected media and WebAR entry remain intact. |
| `/account/memory` Authorized editor | Memory Poster Editor and template tools | Reserved navbar and utility footer retained | Workspace / None | Verified editor capability publishes state. Template picker dialogs keep the parent chrome. |
| `/memory/invitation` | Recipient Invitation | Minimal page identity, no footer | Focused / Micro or None | Token and recipient scope are checked by the existing route. |
| `/demo/webar` | WebAR preview/scanner page | Minimal page identity and scanner controls, no footer | Focused immersive / None | Camera and scanner own local controls. Dedicated demo access is preserved. |
| `/privacy/biometrics`, `/privacy/requests` | Biometric Policy and Privacy Requests | Reserved global navbar and frame Maison standard | Commerce / Essential | Native content and existing identity-scoped request form. |

`/demo/atelier-folio`, `/qa/custom-dossier`, `/qa/geometry` and `/qa/geometry/technical` are isolated views with no global site chrome. These are not customer navigation targets. Product/catalog model endpoints, APIs and static assets do not render the storefront frame. Unmatched pages retain the existing navigation fallback and the route-specific error or recovery presentation.

The following compatibility routes leave chrome with their destination. `/demo`, `/experts` and `/product/[productId]` redirect to Collection. `/collection/catalog` resolves the current Salon or Product Detail destination. `/collection/guest-cart` redirects to Cart. `/design/new` creates the Original workspace path. `/account`, `/account/orders`, `/account/consultation` and `/consultation/guest` forward to the active account, orders or consultation route. `/orders/[orderId]` and `/orders/[orderId]/delivery` forward to Order Status. `/auth/callback`, `/reset-password` and `/memory/redeem` are redirect handlers.

## Design and shared primitives

Maison uses the approved `MemoraBrandLogo` asset in Porcelain, the existing editorial serif, and the shared MEMORA Manrope for links. Navy and Champagne come from the Luminous tokens. The 1440 px maximum width, fluid 20–60 px gutter and 64 px storefront header token are shared foundation values. The four desktop tracks make the brand column wider than Discover, Client care and Privacy. Tablet and phone use two tracks where links fit. The narrowest layout uses one track. Mobile footer links have a 44 px target.

Landing keeps the silk profile with the previous section's color in a shorter, continuous curve. About, Sizing and the legacy Salon use the knockout to retain the existing section surface. Product Detail and frame-owned Maison use a restrained standard edge. Content remains readable before the small once-only reveal and in reduced motion. Back to top uses the existing shared scroll bridge and moves keyboard focus to the content target.

`storefront-links.ts` provides shared destinations for the navbar, expanded menu and both active footer variants. Labels retain their context. Footer links use the live collection, Studio, Memory anchor, story, sizing, orders and privacy routes. Contact appears only when the configured consultation destination is available. The unused `NavbarClient`, `MarketingFooter` and collection-only footer wrapper were removed after the call-site audit. `MemoraLogo` remains as a compatibility primitive on existing task and workspace surfaces. New and migrated brand presentations use `MemoraBrandLogo`.

## Migration status

- **Implemented** · Central policy and render ownership, verified screen state publication, shared links and token foundation, active Maison footer, and removal of the duplicate Sizing header.
- **Compatibility preserved** · Existing frame navbar presentation for Commerce and account routes, current workspace and focused mastheads, Account Utility Footer, and the existing Landing and Gateway motion owners.
- **Prepared for N2** · Stable Commerce scroll behavior on the same navbar, ready for visual rollout and active-state treatment.
- **Prepared for N3** · Essential and Micro policies, shared footer link groups and bottom offsets. Focused tasks and compatibility pages still need explicit visual migration.
- **Prepared for N4** · Workspace-specific and protected Memory and WebAR chrome can migrate when the corresponding authenticated workflows have been verified.

## Verification

The full automated suite passed all 711 tests. Focused ESLint and direct TypeScript passed. The Webpack production build passed in a detached worktree with the pending C3 changes. Repo-wide ESLint reported 10 errors and 7 warnings outside N1, including existing React render rules in Shop 3D and `any` types in `product-types.ts`. [Automated tests](../../coverage/adaptive-navigation-n1/test-final.log) · [Focused lint](../../coverage/adaptive-navigation-n1/lint-final.log) · [Full lint](../../coverage/adaptive-navigation-n1/lint-full.log) · [Webpack build](../../coverage/adaptive-navigation-n1/build-verified.log)

Edge rendered the standalone build at 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768, 768 × 1024, 430 × 932, 390 × 844, 375 × 812, 360 × 800 and 320 × 700. Desktop Maison measured 342–399 px tall in those captures. The browser verified a single footer, flat and compact navbar, keyboard menu, Escape and focus restoration, fast scrolling, Back restoration, desktop-to-mobile resize and Back to top. The frame-by-frame navbar checks passed at 1440 and 390 px. The signed-in 320 px fixture exercised interrupted menu movement, focus containment, Notifications Inbox, and links to Shopping bag, Orders and My Memora. [Standalone browser log](../../coverage/adaptive-navigation-n1/production-verified.log) · [Navbar motion measurements](../../coverage/adaptive-navigation-n1/production/navbar-qa.json) · [Signed-in navigation](../../coverage/adaptive-navigation-n1/signed-navigation/navbar-qa.json)

The development browser exercised the real Cabinet, Salon, Product Detail, Preset access path and Original entry. It checked selected guest Cart to focused Checkout, signed-out Profile to account return intent, Orders chrome, Memory access recovery, personalization route chrome and Shared Design recovery using public data and synthetic session responses. The Gallery doorway played its video and the Original doorway completed its reduced-motion entry. Protected enrollment, actual post-deposit personalization, authorized Memory editing and physical WebAR scans remain outside this browser run. QA used synthetic transactional responses throughout. [Route smoke log](../../coverage/adaptive-navigation-n1/routes-complete.log) · [Gateway log](../../coverage/adaptive-navigation-n1/gateway-final.log)

With JavaScript entirely disabled, both the preceding standalone build and N1 showed the same route-streaming fallback. The footer markup arrived under a hidden React stream boundary. Reduced-motion browsers displayed the footer and its links. [Pre-N1 probe](../../coverage/adaptive-navigation-n1/no-script-baseline.log) · [N1 probe](../../coverage/adaptive-navigation-n1/no-script-production.log)

| Capture | Evidence |
| --- | --- |
| Landing and navbar | [Initial at 1440](../../coverage/adaptive-navigation-n1/home-initial-1440.png) · [Menu at 1440](../../coverage/adaptive-navigation-n1/production/home-menu-1440.png) |
| Maison footer | [1440 px](../../coverage/adaptive-navigation-n1/production/maison-1440.png) · [390 px](../../coverage/adaptive-navigation-n1/production/maison-390.png) · [320 px](../../coverage/adaptive-navigation-n1/production/maison-320.png) |
| Editorial regressions | [Cabinet Footer](../../coverage/adaptive-navigation-n1/collection-footer-1440.png) · [Product Detail Footer](../../coverage/adaptive-navigation-n1/product-footer-1440.png) · [Gallery doorway](../../coverage/adaptive-navigation-n1/gateway-door-0.png) |

N1 is uncommitted on `dev` at `b1e7e4d`. The verified standalone run used local fixture settings. Production deployment remains outside N1.

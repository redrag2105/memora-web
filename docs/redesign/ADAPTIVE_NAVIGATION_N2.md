# Adaptive Navigation N2 · Stable Heritage Header

N2 started from `dev` at `9b59229ac12be8ffe8c3961b3e7a57c7a47b137b`. During verification, `dev` and `origin/dev` advanced to `4bedf8d`, a Footer-only commit. Its `site-footer.tsx` matches the one in the verified isolated build. The approved Maison silk curve was carried forward. The worktree also contains independent Studio work.

## Route migration

| Routes or screen state | Active navbar | Footer and ownership |
| --- | --- | --- |
| Landing, About, Blog, Collection Cabinet, Collection Salon | Editorial. Full-width opening, then the existing compact capsule. | Page-owned Maison. Landing retains the silk transition. |
| Product Detail | Stable Commerce. Existing overlay and local Product Detail offset. | Page-owned standard Maison. |
| Cart, Privacy | Stable Commerce with reserved header space. | Frame-owned Maison remains the N1 compatibility surface. |
| Sizing | Stable Commerce with reserved header space. | Page-owned Maison remains the N1 compatibility surface. |
| Studio Gateway | Stable Commerce before entering either door. The global controls become inert during the passage. | No footer. Studio owns its doorway, video, Skip and recovery. |
| Orders, guest tracking, Order Detail, Ring Folio, Claims | Stable Commerce. A task dialog inherits its parent chrome. | Existing client utility footer. |
| Profile with confirmed account session | Stable Commerce after the existing session resolves. | Existing client utility footer. |
| My Memories with authorized shelf data | Stable Commerce after the existing list read resolves. | Existing client utility footer. |
| Profile authentication or pending session, unverified Memory links, authorized Memory editor or showcase | Existing Editorial presentation during N4 compatibility. | Existing client utility footer. |
| Checkout, deposit, standalone authentication and personalization workspaces | Page-owned contextual chrome as before. | Existing local actions and page-owned controls. |
| Consultation, Shared Design and guest account linking | Existing compatibility presentation. | Existing Maison or utility ownership. |

## Implementation

- The single Navbar accepts the centralized `render.navbar` variant. Commerce uses a 64 px fixed header and keeps primary navigation visible when it fits. Both variants use the same reversible GSAP menu, focus cycle, session, Cart badge and notification controls. The existing Editorial curves, timings and stagger are preserved.
- Commerce keeps Shopping bag, Notifications where authorized, My Memora or Sign in, and Menu accessible at narrow widths. Secondary shortcuts remain in the menu. The Champagne Cart badge caps the displayed text at `99+` and announces the actual count from the same state.
- Profile, Memory and Gateway publish verified screen state against the semantic screen key. The frame checks that key before applying the publication. It retains the current mounted navbar through a pending transition and keeps the destination navbar concealed until the cinematic Gallery handoff releases it.
- Product Detail retains its local header clearance and Lunar ribbon arrangement. Sticky measurements and validation focus use the resolved scroll-padding length. Cart uses the shared header offset and assigns the mobile dock reserve to the footer when that footer is present.
- Maison keeps the approved silk path and four-column structure, scales its own logo, uses a wider desktop description and a full-width Privacy group where the phone grid benefits. Back to top uses the shared scroll bridge and focuses the visible Skip to content control above the fixed navbar.
- Shared support capabilities reach page-owned and frame-owned footers from RootLayout without another session lookup. **Ask Memora AI** routes to `/consultation` only when enabled. **Contact Memora** uses a validated, configured store email or phone. Orders and the AI `CONTACT_STORE` action no longer point back to the footer. A direct support channel remains unavailable on deployments that supply neither configured value.

## Verification

| Check | Result |
| --- | --- |
| Focused ESLint and Git whitespace check | Passed for the N2 changes. |
| Repository ESLint | Reports the same 10 errors and seven warnings recorded for N1 outside the changed N2 files. |
| TypeScript and production build | TypeScript and `next build --webpack` passed in the isolated N2 worktree. All 107 static pages generated and the standalone server started successfully. |
| Node test suite | 713 tests passed in the isolated N2 worktree. A separate run in the shared worktree passed 714 tests, including concurrent Studio work. |
| Campaign-enabled viewport matrix | Edge rendered the real app at 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768, 768 × 1024, 430 × 932, 390 × 844, 375 × 812, 360 × 800 and 320 × 700. The Cart fixtures exercised counts of 0, 1, 6, 10, 24, 100 and 101. The signed-in phone checks exercised Notifications Inbox and verified that 44 px utility targets fit. |
| Campaign-disabled standalone browser | Edge passed 1440, 390 and 320 px. It checked the stable 64 px header before and after scroll, horizontal fit, repeated and interrupted menu input, resize while open, Escape and focus restoration, two-item Cart bill, mobile Checkout dock, footer links and Back to top, and Editorial ↔ Commerce navigation with Back and Forward. |
| Standalone routes | Edge loaded a synthetic order in Orders and measured Product Detail spacing at 1366, 1280 and 390 px with the campaign both on and off. The campaign run verified a single marquee that scrolls away, mapped On Hand and On Model views, the mobile price link and its Buy Now target, the Signature Atelier drawer and focus restoration, and the separate AI and store-contact links. |
| Studio Gallery passage | Edge played the doorway video on repeated entry and used direct navigation in reduced motion. The Navbar was inert during passage and the Editorial presentation appeared after handoff. |
| Resolved route state | Edge exercised signed-in Profile, pending/unverified Memory compatibility, authorized Memory shelf, focused Memory routes and Back/Forward with synthetic data. |
| Editorial motion and narrow Footer | Standalone frame samples passed at 1440 and 390 px for flat and compact transitions and for menu opening and reversed closing from both states. The approved GSAP curves, menu timings and stagger are reused. Keyboard interruption, phone interruption, reduced motion and Maison wrapping and Back to top at 320 px also passed. |

The separate `MEMORA-N2-navigation-evidence.zip` contains 32 PNGs, the prior N1 Landing and Maison references, and machine-readable browser results. `editorial/` shows the three Landing states, `commerce/` shows Cart and the signed-in phone Navbar, `product-campaign/` shows Product Detail, the fitting views, the engraving drawer and Orders, and `maison/` shows the approved desktop and mobile silk edge. The isolated Footer crops suppress the fixed Navbar and AI launcher only during capture. The campaign-disabled Product Detail captures show the catalog's preview-unavailable state. The fitting captures use an existing local catalog model. Official engraving sample availability remains unverified.

The checks used intercepted Cart, Account and Orders responses and an isolated public catalog. There were zero real order writes or payments. Support link routing was verified with a synthetic mailbox. A production support mailbox, actual customer data and deployment remain outside this verification. The verified N2 result combines the committed Footer file and the remaining local changes on `dev`. The Footer commit alone imports the support module that currently exists only in the worktree. Independent Studio changes were excluded from the isolated build.

## Remaining phased work

N3 owns the Essential and Micro visual rollout. N4 owns dedicated authentication, Memory and workspace chrome. No production deployment or protected order write is part of N2.

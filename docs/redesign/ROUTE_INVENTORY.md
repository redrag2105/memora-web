# Customer route inventory

Source baseline is `13b523a93e1f2204b57bc975d06b637410e2d34f`. Routes originate under `app/`, with shared chrome in `components/ui/storefront-frame.tsx`. Its policy is defined in `lib/ui/storefront-navigation.ts`.

| Route group | Presentation | Business ownership and QA needs |
| --- | --- | --- |
| `/` | `components/showcase/luminous-home.tsx`, `engraving-preview.tsx` and Luminous CSS. Navbar uses the existing shell and state machine. The legacy `components/landing/landing-shell.tsx` leaves the homepage entry point. | Server-rendered campaign. Range and radios own local UI state only. Retain `#capabilities`, `#journey`, `#memory`, `#atelier`, `#contact` and the orders entry. |
| `/collection`, `/collection/[id]`, `/collection/[id]/[productId]` | Collection chapter list, native horizontal design rail, and product components under `components/collection/`. | Published collection mappings and price remain in `lib/catalog/published-collection.ts` and Gateway reads. Use issued template IDs for live detail and Studio QA. |
| `/design/[productId]`, `/design/edit/[draftId]`, `/design/shared` | Published Ring Designer, review and continuation. | Property choices, models, prices and draft revision retention use the catalog adapters. Shared design requires the existing link contract. |
| `/cart`, `/checkout` | Customer Cart and focused checkout. | Exact draft IDs, checkout review, privacy and PayOS remain Gateway-owned. Compare authenticated and verified guest fixtures. |
| `/profile`, `/profile/guest-orders`, `/forgot-password`, `/account/reset-password`, `/auth/error` | Identity, account entry and guest verification. | Keep approved redirects, PKCE, OTP, safe intended destination and session renewal. |
| `/order-status`, `/orders/[orderId]`, `/orders/[orderId]/delivery`, `/orders/[orderId]/personalize` | Orders Gallery, exact ring folio, status, receiving and personalized Studio. | Ownership, exact versions, Manager authority, payment and receiving evidence stay Gateway-bound. A real write requires authorized test fixtures. |
| `/account/claims`, `/consultation`, `/account/memory`, `/memory/invitation`, `/demo/webar` | After-sales, consultation, Memory editor and entry/scanner. | Keep entitlement, synthetic demo isolation, per-card media proof, recipient access, PIN, and physical WebAR target requirements. |
| `/privacy/biometrics`, `/privacy/requests`, `/sizing`, `/about`, `/blog`, route error/loading/404 | Supporting marketing, privacy and system states. | Check pending geometry and recoverability during each route migration. |
| `/account/consultation`, `/consultation/guest` | Account and guest consultation entry handling. | Feature flags and the existing consultation entry determine the visible route or fallback. |
| `/experts`, `/demo`, `/product/[productId]`, `/collection/catalog`, `/collection/guest-cart`, `/account`, `/account/orders`, `/auth/callback`, `/reset-password`, `/memory/redeem` | Compatibility entries and route handlers. The final destination owns its motion policy. | Verify the redirect or safe destination using public inputs. Issued query parameters and protected receipts require authorized test data. |

The motion audit and route coverage are recorded in [milestone QA](QA_REPORT.md). [Motion policies and ownership](MOTION_SYSTEM.md) cover allowed scroll behavior, overlays and shared feedback.

## Legacy visual causes

The former landing uses an initial pair of fixed black curtains timed to GSAP startup, a custom cursor and several scroll orchestration hooks. Content visibility depends on hydration. One GSAP/choreography vocabulary and common long scenes dominate the reading rhythm. Global commerce styling also shares several historical semantic suites, as seen in `app/globals.css`, `lib/theme/memora-theme.ts` and `lib/ui/memora-tw.ts`. The first migration bounds Luminous tokens to the homepage and its chrome. Reconcile legacy aliases as downstream designs replace their consumers.

## Impact lookup

Use route source → component → adapter → BFF and Portal contracts before refactors. The map above and targeted `rg` already locate the current milestone's boundaries. Graphify was evaluated at `464e551a0dea57f821965c5b2085ab0aa99dfc53`. Its Codex setup can install a tool hook and documented semantic extraction may use additional agents/providers. The route map is sufficient for this initial surface. Re-evaluate an extraction-only local graph for Studio if reachability becomes harder to trace. Exclude env, credentials, private records, customer asset files, dependencies and build output. Treat inferred graph edges as hypotheses.

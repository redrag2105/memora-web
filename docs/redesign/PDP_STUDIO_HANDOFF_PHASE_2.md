# Product Detail to Studio · Phase 2

## Baseline and layout

The work follows `dev` at `dc49678`. That commit moved the Studio entry below product identity, retained the visible Lunar ticket and added field-local purchase validation. Golden Thread checkout and the revised On Hand and On Model renderer were already present.

The Product Detail now uses the same source order on all browsers. Its gallery is followed by product identity, Studio entry, configuration, ticket and benefits. Desktop grid rows keep the media, price and support strip together while the configuration scrolls. The viewport fit hook measures those pieces and supplies sticky offsets. Gallery and form instances stay in their original render paths when the breakpoint changes. Checkout edit hides the Studio banner and retains the existing revision-checked Save & return action. The size wheel commits touch and wheel changes only after horizontal interaction so a browser's automatic snap remains a preview of the standard size.

The Studio banner and viewport focus behavior have separate owners. Configuration state, quotes, purchase orchestration and checkout edit still belong to Product Detail. New Studio notices and actions use MEMORA Tailwind tokens and the existing buttons. The measured sticky grid and media presentation retain the existing CSS module.

## Handoff and authorization

- The shared typed contract accepts published product and collection identities, selected variant and metal, an optional size, standard and certified gemstone identities, personalization, Memory and an allowlisted Studio intent. Existing query parameter names still work. Large gemstone lists pack identifiers into a bounded representation. Account sign-in continues to accept a maximum 512-character destination. Longer preset handoffs use a random reference to a same-tab record that expires after 30 minutes. The record holds configuration identifiers and contains no customer identity, artwork or trusted price.
- The preset entry passes through the existing account gate. The gate and Studio share account ownership and verify session changes. The sign-in page offers Back to product for a valid preset context. Return links are root-relative and are constructed from known template and collection IDs. Cart and cart-edit return routes preserve validated preset handoff context.
- The server checks published membership and available variants. Standard stones use the current variant and slot rules. Certified selections check the exact unit and price version through the existing inventory read. Larger or temporarily unavailable inventory checks retain the selection for the authoritative estimate to verify. Unsupported selections receive field-specific feedback while independent valid values carry over. Purchase still requires a matched estimate and current authorization.
- The standard blank geometry remains available when size is absent. An empty user selection stays empty on material change. The authenticated Studio opens the requested supported tool, with `material` as the general entry and field links for items that need review. Non-preset Studio and existing cart edits retain their defaults.

## Return and recovery

The original Product Detail configuration is resolved separately from Studio's working selection. Back to product uses the existing product route and includes any valid options even without a size. Opening Studio never writes a cart, order or payment. Clean work can leave directly. Edited work uses the existing Save, keep-draft and discard flows.

The existing versioned device storage adds an account, template and original-selection scope. Revisiting the same scoped draft resumes it. A different device draft for the template offers the current selection or the previous design inline. Starting from the current selection leaves the earlier record intact. Cart-edit records still use their distinct draft ID and revision. Storage and session failures keep the source configuration available for a retry. Device drafts retain their existing seven-day recovery period.

## Changed code

- Product Detail and storefront layout use `product-detail-page.tsx`, `preset-product.module.css`, `preset-studio-entry.tsx`, `use-preset-validation-focus.ts`, `use-preset-media-fit.ts` and `preset-size-wheel.tsx`.
- The shared contract and persistence use `preset-studio-handoff.ts`, `preset-studio-session.ts`, `preset-configuration.ts`, `studio-retail.ts`, `studio-draft.ts`, `public-catalog.ts`, `account-destination.ts` and the server resolver `server/catalog/preset-studio.ts`.
- The Studio, profile and legacy reference route pages integrate the contract with `CustomDesignAccess`, `MemoraAccount`, `PublishedRingDesigner`, `useStudioOwner`, `useStudioRecovery`, the existing draft notice and `PublicRingEstimate`.

## Boundaries and Phase 3 preparation

Account eligibility, Checkout, payment, estimates and inventory remain under their established Gateway contracts. Exact inventory selection still depends on current certificate availability and price-version data. There is no new manufacturing, engraving or pricing API. Before exposing additional entry actions, confirm that each target tool can accept an initial slot or source, preserve its validated configuration on recovery and clearly report unavailable operations.

## Browser evidence

- [Phase 1 desktop](../../coverage/pdp-refinement-phase1/after-1440.png) · [Phase 2 desktop](../../coverage/pdp-refinement-phase2/after-1440.png) · [Phase 1 mobile](../../coverage/pdp-refinement-phase1/after-configuration-390.png) · [Phase 2 mobile](../../coverage/pdp-refinement-phase2/after-configuration-390.png)
- Edge measured 320, 390, 768, 1024, 1280, 1440 and 1920 px at the Product Detail. At 1440 px the media viewport reached 613 × 339 px. The 390 px viewport preserved 264 × 374 px. The mobile bounds, keyboard order, sticky jump and modal clearance passed in Edge and Firefox. Firefox reported that CSS reading flow was unsupported. [Viewport measurements](../../coverage/pdp-refinement-phase2/after.json) · [Edge mobile](../../coverage/pdp-refinement-phase2/edge-mobile-paths.json) · [Firefox mobile](../../coverage/pdp-refinement-phase2/firefox-paths.json)
- Isolated checkout API fixtures passed direct Buy Now, duplicate-write protection, price changes after estimate revalidation, mobile Add to bag and the checkout edit round-trip. The desktop edit returned one matching revision receipt and its changed size appeared in Checkout. [Purchase results](../../coverage/pdp-refinement-phase2/interaction-results.json) · [Edit mode](../../coverage/pdp-refinement-phase2/synced-edit-1440.png)
- The application unit suite passed 600 tests. The new shared-handoff tests exercised missing size, valid and incompatible options, certified price versions, restricted routing, long sign-in references and draft-owner isolation. [Unit test output](../../coverage/pdp-refinement-phase2/unit-tests.log)

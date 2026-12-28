# Luminous Commerce Final

Implemented in the working tree on `dev` at `f24992a`. Reference: `MEMORA_Luminous_Commerce_Final_Approval.html`, SHA-256 `8540ad573abcac2fe0992c70e1796c3c09aa614e9be8d40c26c1ca48d7d834af`. The reference was rendered in Chromium, using its final CSS cascade. Orders uses the current checkout of the implementation referenced by commit `332b855`.

## Source and capability review

| Surface | Reused source and identity | Current boundary |
| --- | --- | --- |
| My Designs | `readDeviceDesignLibrary`, Studio owner verification, exact design keys and selected shape assets. The same device draft supports Studio resume, rename and eligible duplication or deletion. | Local saved and recovered designs are device-scoped. A saved draft does not imply an account-synced record, bag line, quote or order. |
| Related orders | Verified associations use the exact order ID, ring ID and configuration revision. `designOrderHref` routes to the current `/orders` workspace. | The live library projection has no authoritative reverse link from Orders to device design and revision. Ordered Designs can explain the absence of related records. It cannot infer them from titles, templates or dates. |
| Shopping Bag | `useAccountCart`, `useGuestCart`, exact draft IDs, current pricing readback, existing remove and transfer operations, and existing Checkout routes. | Account cart review keys and guest auth remain unchanged. Stale or unavailable pricing blocks the affected Checkout selection. |
| Requests and quotation | Existing assessment handling in Studio and issued Final Quote flows in Orders retain ownership and version guards. | Pre-order Custom quotation, expiry, direct checkout entitlement, ordered action groups and payment states require authoritative runtime links. HTML examples do not supply those contracts. |
| Save for later and archive | Existing remove, duplicate, local save and Design Code remain separate actions. | No durable Cart-item-to-owned-design-snapshot save or archive transaction was verified. No placeholder action, remove-first behavior or synthetic production state was added. |

## Implementation

- `components/ui/luminous-commerce.module.css` owns the opt-in commerce stage, type scale, page bounds and thumbnail treatment. `AccountPageShell` gained an opt-in page class. Shared navbar, footer, design tokens and component defaults use their existing behavior.
- `components/account/my-designs*` and the My Designs route use the full-width list, split rail from 1160 px, and single-pane detail below. The rail holds a uniform Newsreader design name, available configuration, lifecycle status and one CTA. Existing tabs, pagination, account verification, thumbnail renderer and disclosure inputs remain in use.
- `components/cart/cart-*`, `design-code-ticket.tsx` and `use-cart-prices.ts` use the approved row and Folio hierarchy, six-row view, exact item targeting, summary disclosures, scoped pricing feedback and a single effective Checkout action. Pagination changes visible items while selection and inventory checks continue to use the full bag.
- The order-link expectation in `lib/design-library.test.mjs` reflects the existing `/orders` route. Orders, Studio Review, Checkout routes and payment logic have no source changes.

## Verification matrix

| Area | Result | Evidence |
| --- | --- | --- |
| My Designs full list, long Vietnamese title, missing preview, selection and single-pane navigation | Pass in isolated browser sessions | Real route exercised with 35 owner-scoped drafts. Eight per page, accent-insensitive search, open and close preview. |
| Shopping Bag selection, pagination and single visible Checkout | Pass in isolated browser sessions | Real route exercised with seven test items. Six rows on page one, selection retained on page two. An exact item deep link opened page two and focused the right row. Stale pricing blocked Checkout and a verified readback re-enabled it. |
| Responsive smoke | Pass for the checked states | 1920×1080, 2560×1440, 1440×900, 1366×768, 1280×720, 1024×768, 768×1024, 390×844 and 360×800. Also checked a 683×384 effective viewport to approximate 200% reflow on a 1366×768 screen. Final dark and light smoke at 390×844 used the browser's color preferences. Both pages follow the system color scheme within the commerce content. |
| Visual comparison | Partial | Reference and actual captures for the principal list and Cart states are under `.git/luminous-qa/`. Reviewed typography, Folio and spacing at desktop and mobile. The production storefront navbar is intentionally retained. The reference's demo gallery, quote and paid states do not correspond to the available draft fixtures. No pixel parity claim. |
| Ownership, history and routing | Pass for focused source tests | `node --experimental-strip-types --test lib/design-library.test.mjs lib/cart-selection.test.mjs lib/storefront-navigation.test.mjs` passed 20 tests. |
| Scoped ESLint and diff | Pass | ESLint on changed code, `git diff --check`. |
| TypeScript and Webpack | Pass | The source-only TypeScript check passed. A standalone `tsc` run before regeneration found stale generated `/order-status` types. `next build --webpack` regenerated the types, compiled, checked TypeScript and generated 108 pages. The repository's postbuild hook removed environment copies from the standalone output. The build preceded the last contrast adjustments, which were verified on the dev server. |
| Exact quote/paid/receiving visuals, archive, Save for later and live mutations | Blocked or not exercised | Requires authoritative contracts or authorized live test data. No real checkout, payment, guest transfer or Design Code import was submitted. |
| Native browser 200% zoom and complete animation/accessibility audit | Not run | The effective-viewport check does not replace zoom on a physical device. Browser smoke used Chromium with reduced motion and tested bill dismissal with Escape and focus restoration, but did not exhaust keyboard and animation states. |

The new backend has not been declared available. MF01 and the existing source provide constraints for legacy integration. The application does not promote a fixture, local flag or visual example to a server state.

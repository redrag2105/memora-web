# Luminous Atelier · Phase 02B

Baseline `8a9258f` on `dev`. This phase applies the existing Luminous tokens to jewelry selection, benefits, and dialogs. It adds clearer links to the two existing Studio entry paths.

## Shared components

| Component | Ownership |
| --- | --- |
| `PresetMaterialSwatch` and `StoneSwatch` | Shared material and gemstone visual controls. Native gemstone radios expose selection and focus. The checked badge supplements the navy outline. The catalog renderer still supplies the appearance data. |
| `DigitalMemoryBenefit` and `BenefitPreviewButton` | The compact PDP panel and expanded Studio panel share selection and visual preview cards. PDP uses its existing discovery drawer. Studio uses its existing example gallery and video. Eligible, unselected benefits read “Optional · No extra cost.” Selected benefits read “Added · No extra cost.” |
| `DialogContent` and `AlertDialogContent` | Opt-in `appearance="luminous"` composes with the existing Radix primitives. Standard confirmation and information share a surface of about 464 px. Selection and media layouts use wider surfaces. The PDP media drawer keeps its side or bottom placement. |
| `DesignFromScratchLink` | An explicit navigation to `/design/new`. Link prefetch is disabled and rapid repeated activation is coalesced. The existing original-design route allocates the destination and the existing account gate carries it into sign-in. |

Primary buttons are navy. Secondary buttons are porcelain with an outline. Quiet actions use the existing tertiary treatment. Ruby is used for genuine purchase progression. Removal and discard use the destructive treatment. Shared buttons retain their keyboard focus styles and 44–48 px customer sizes.

For catalog exit, Save draft & leave is primary and Add to bag & leave is secondary. Cart edits can commit to the existing item only when its existing validation allows it. A confirmed uncertainty exposes the cart reconciliation action. Discarding recent work leaves an earlier saved draft in storage. Starting fresh remains a separate, explicit draft deletion. A persisted shopping draft can leave directly when no cart write is unresolved. Additional surfaces can adopt the Luminous appearance individually.

## Routing

| Entry | Destination and context |
| --- | --- |
| Hero collection CTA, Studio Entry preset CTA | `/collection` → published Product Detail → existing Customize handoff to `/design/[productId]`. Direct catalog purchase remains available from Product Detail. |
| Mini Studio preset CTA | `/design/[productId]` with the current supported selection. The prompt controls continue to show sample concepts. |
| Hero original CTA, Mini Studio original CTA, Collections invitations, Studio Entry original CTA | `/design/new` → `/design/new/[designId]`, with a fresh original brief. |
| Navbar, expanded menu and footer | `/design`, the two-path discovery page. Hovering or entering this page creates no local draft. |
| Saved Original Design entry | `/design/new/[designId]` from recoverable owner-scoped device drafts. |
| Landing Creative Atelier anchor | `#atelier` continues to point to the landing section. |

## Policy and capability limits

Catalog eligibility, required positions, certified units and their price versions, historical care, quote validation and checkout retain the established contracts. Workspace routes use their focused header. Creative notes and references remain device-local. Production AI, generated geometry, custom feasibility and custom quotations depend on verified backend contracts.

## Browser and automated verification

- Edge rendered the hero at 1920 × 1080, 1440 × 900, 1280 × 800, 1024 × 768, and widths of 430, 390 and 320 px. The two CTAs and Discover link did not overlap. Both CTAs fit in the 320 px screenshot. The mobile expanded menu restored focus after Escape. [Desktop hero](../../coverage/atelier-02b/hero-1440.png) · [320 px hero](../../coverage/atelier-02b/hero-320.png) · [Mobile menu](../../coverage/atelier-02b/menu-320.png)
- Verified three cabinet exhibits and the contextual original-design invitation, both Studio Entry options, the Studio icon in the floating desktop navbar, saved-design recovery, and Back/Forward. Hover did not request `/design/new`. Two rapid activations produced one navigation. [Discovery results](../../coverage/atelier-02b/discovery.json) · [Desktop entry](../../coverage/atelier-02b/entry-1440.png) · [Mobile entry](../../coverage/atelier-02b/entry-390.png) · [Interaction recording](../../coverage/atelier-02b/discovery.webm)
- Followed Mini Studio’s available design into Studio and checked the original URL retained its template, metal variant, package and configured stones. [Mini Studio](../../coverage/atelier-02b/mini-studio.png) · [Handoff result](../../coverage/atelier-02b/mini-handoff.json)
- Verified that a signed-out original-design entry carries its newly allocated ID into the sign-in URL. Opening that exact destination in a separate signed-in fixture starts an empty original brief under the same ID. [Account handoff](../../coverage/atelier-02b/handoff.json)
- Verified keyboard gemstone selection, separate settings, eligible-only Digital Memory, optional and added states, and the return of focus after preview dismissal. The certified fixture carried the exact option, certificate and price version into the quote and prevented reusing the certificate in a second setting. [PDP benefits](../../coverage/atelier-02b/pdp-memory-1440.png) · [Studio swatches](../../coverage/atelier-02b/studio-swatches-390.png) · [Certified fixture](../../coverage/atelier-02b/certified.json)
- An isolated Studio catalog fixture tested states absent from the five observed published presets. A required position omitted the empty choice and accepted a compatible stone by keyboard. An out-of-stock option was disabled and an incompatible option was hidden. [Required and stock fixture](../../coverage/atelier-02b/studio-required-stock.json)
- Verified the four-action eligible exit with focus containment, Escape and backdrop dismissal. Verified the three-action unfinished exit and the cart-edit confirmation with its existing entitlement. After an intercepted cart write failed, the uncertain exit exposed two actions and issued no retry. [Eligible dialog](../../coverage/atelier-02b/leave-four-actions.png) · [Unfinished mobile dialog](../../coverage/atelier-02b/leave-three-actions-mobile.png) · [Cart edit dialog](../../coverage/atelier-02b/leave-cart-edit.png) · [Cart reconciliation dialog](../../coverage/atelier-02b/leave-unknown.png)
- On a published PDP with no engraving, a signed-out customer could use Buy Now to reach Checkout with the exact draft from the isolated guest cart receipt. Two rapid activations made one cart write. This check isolated the quote, session and cart responses and ran with WebGL disabled. It ended at Checkout navigation. [Guest purchase handoff](../../coverage/atelier-02b/guest-purchase.json)
- Browser checks use Edge with reduced motion, published catalog data, a local copy of published geometry, and explicitly isolated account, quote, certificate and cart responses where needed. No live payment or customer inventory mutation was made. Physical devices were not used.
- All 611 automated tests passed. TypeScript and focused ESLint exited cleanly. The Webpack production build generated all 106 pages and completed postbuild. [Unit suite](../../coverage/atelier-02b/tests.log) · [TypeScript](../../coverage/atelier-02b/typecheck.log) · [Focused ESLint](../../coverage/atelier-02b/lint.log) · [Webpack build](../../coverage/atelier-02b/build.log)

Evidence files are kept under the local Git-ignored `coverage/atelier-02b` directory.

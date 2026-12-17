# Preset Product Detail V2

## Baseline and business audit

Reviewed local `dev` and remote `refs/heads/dev` at `448ca88b76f1dc8b8653f5bda65a6781630c2b15`. The installed implementation already validates published collection membership, filters variants and stones against the catalog, restores URL choices, protects against duplicate cart writes and uses the existing checkout. Its product purchase controller only sent `NONE`. Its Design Yours link opened the same catalog-based Studio used for existing published designs.

| Area | Verified contract | V2 scope |
| --- | --- | --- |
| Published configuration and media | `loadPublishedCollection`, `loadPublishedRing` and Catalog configuration options, resize policies, slot compatibility and asset metadata | Keep the published photo and GLB, exact variant rules and available sizes and packages. |
| Exact certified stones | Existing certified-stone availability, selected unit, slot, and price version | Carry the same identity through estimate and the cart. Reselect a unit if the variant changes. |
| Pricing | `/api/catalog/estimate` validates against `/catalog/configurations/validate` and prices through `/pricing/estimates` | Send the selected package. Permit a labeled reference estimate and require a current exact estimate for a new cart write. No client pricing formulas. |
| Cart and checkout | Account `/api/account/cart/items`, guest `/api/guest/session` and `/api/guest/cart`, existing cart review and checkout | Both purchase buttons use the same ownership and recovery path. A saved draft can continue to checkout without another write. Guests can bag FP/SW. Creating personalized orders still requires sign-in. All-NONE guest checkout retains email verification. |
| Fingerprint and SoundWave | MF01/MF02 and the existing personalized order pipeline | Select a published package on the PDP. Fingerprint capture or SoundWave source submission happens after the first deposit and consent. The PDP does not collect sources. |
| Custom | `/design/[productId]` renders `PublishedRingDesigner`. The inspected FE and BE expose catalog draft editing and post-deposit engraving, with no verified authenticated Custom geometry workflow. | Use a read-only, validated Custom reference boundary. It has no generation, request creation, purchase, stock reservation or price inheritance. |
| Warranty and aftercare | Supplied redesign policy calls for lifetime standard cleaning/polishing and six-month covered technical faults for eligible rings. Backend MF04 and `claim-policy.ts` still use 12 months after handover. Existing `POLISHING_3Y` pricing and entitlement lifecycle cover a paid, capped service. | Present the new terms as pending rollout. Direct customers to confirm eligibility. Keep the paid plan out of this PDP and retain existing entitlements and commerce behavior elsewhere. Charm bracelets are outside this policy display. |

The adjacent backend was available at `c781bd87`. Its `docs/requirements/MF01.md`, `MF03.md`, `MF04.md` and `apps/operations-service/src/modules/after-sales/claims/domain/claim-policy.ts` provide the inspected business and code baselines. The Portal checkout named by `AGENTS.md` was absent.

## Required backend follow-up

- Publish a versioned ring policy with an effective date, covered categories and customers, scope and exclusions, and treatment of current orders and existing paid entitlements. Apply it consistently to claims eligibility, no-charge maintenance routing and activation after handover. Publish the applicable coverage to the customer site before promoting the supplied terms as live. Define treatment of paid polishing for future eligible orders while preserving prior purchases.
- Custom needs authenticated request ownership, validated preset provenance, isolated versioned geometry, feasibility review, and an official quotation lifecycle with explicit acceptance. Separate preview meshes from production authorization and CAD validation. The Preset allocation and cart paths must remain independent. The existing consultation and catalog configurator do not verify these contracts.

## Implementation decisions

- Size shortcuts come from stocked variants and their published ranges. The manual field accepts decimal sizes, retaining normal validation and exact blank selection. The current estimate says whether it uses an explicit size or a reference size. The primary action focuses the relevant group when size, gemstone or package is incomplete.
- Both purchase actions share a synchronous write lock and the same confirmed quote. Add to bag leaves the customer on the PDP. Buy Now uses an existing receipt for the current selection when available. Price-change receipts lead to bag review. Uncertain writes block a retry from the PDP and direct customers to check the cart.
- Personalization supports the published `NONE`, `FINGERPRINT` and `SOUNDWAVE` options. Source collection stays in the existing order flow after the deposit and consent. The PDP sends `memoryEnabled: false` because it adds no Digital Memory choice. It also omits maintenance from the estimate and the cart.
- `/design/custom/[productId]` validates membership and reads the preset as an informational reference. It carries valid variant, size, package and gemstone choices back to the originating PDP. It does not persist a design version because there is no verified Custom write contract. `/design/[productId]` continues to serve existing published catalog Studio users.
- Warranty and aftercare show the supplied ring terms as pending rollout. They are not entitlements or live service prices. No charm bracelet or paid polishing-plan copy appears on the PDP.

## Modified files

| File | Purpose |
| --- | --- |
| `components/collection/product/product-detail-page.tsx` | Guided configuration, exact estimates, cart actions, Custom reference link |
| `components/collection/product/product-detail-notes.tsx` | Ring-specific warranty table, aftercare highlights and care guide |
| `components/collection/product/preset-product-media.tsx` | Fullscreen 3D with the existing viewer and image fallback |
| `components/collection/product/preset-product.module.css` | Luminous styling, responsive layout and accessibility states |
| `app/(marketing)/design/custom/[productId]/page.tsx` | Public, read-only reference based on the published preset |
| `lib/storefront-routes.ts` | Route admission for valid Custom reference template IDs |
| `components/ui/storefront-route-loading.tsx` | Custom reference loading label and state |
| `lib/deployment-config.test.mjs` | Route admission and invalid-alias regression checks |
| `docs/redesign/PRESET_PRODUCT_DETAIL_V2.md` | Audit, backend gaps and changed files |
| `docs/redesign/QA_REPORT.md` | Browser, fixture, build and screenshot evidence |
| `docs/CURRENT_STATE.md` | Project handoff |

The follow-up also changes `app/globals.css` to scope sticky-compatible overflow to the PDP. `components/collection/collection-footer.tsx` shares the Collection footer with `components/collection/collection-exhibition.tsx` and the PDP. `components/cart/use-rendered-ring-image.ts`, `configured-design-thumbnail.tsx`, `studio-thumbnail-renderer.tsx` and `lib/catalog/design-thumbnail-scene.ts` reuse the queued WebGL still renderer for a configured product illustration. `public/showcase/aftercare/` contains six optimized WebP derivatives of the customer mobile artwork from `src/assets/images/after-sales/care-icons/`.

[Verification and screenshots](QA_REPORT.md#preset-product-detail-v2--2026-12-17)

# Preset Product Detail

## Catalog and purchase audit

| Field | Authority | Product Detail use |
| --- | --- | --- |
| Template ID, code, status and collection | Published catalog and collection membership | Existing route admission and Studio identity |
| Name, description and gallery | Published template | Product identity and original catalog photography |
| Material name, code and variants | Configuration options, matched by material ID | Group available variants by material. Keep the selected variant authoritative for price and purchase. |
| Size | Variant standard size and verified resize policy | Accept explicit Memora size input. Use a stocked size first and keep the current blank when its range remains valid. |
| Standard stone | Compatibility by variant and slot, plus inventory status | Show only valid options for the current variant. Empty optional positions are allowed. |
| Certified stone | Existing public availability endpoint, with slot, unit and price version | Pick an exact available certificate. Revalidate it through the estimate and cart contracts. |
| Price | `/api/catalog/estimate`, backed by configuration validation and pricing | Show the matching VND estimate. A quote for a standard size is labeled as a reference until the buyer chooses a size. |
| Model and anchors | Published 3D asset metadata | Progressive preview. Only mapped selected stones appear on the model. |
| Purchase | Existing account or guest cart API and checkout by returned draft ID | Buy the selected `NONE` configuration. Checkout keeps its guest verification and payment rules. |
| Studio transfer | Existing design route and validated initialization | Transfer variant, compatible stone identifiers and valid size. Studio keeps advanced personalization and saved draft precedence. |
| Warranty and care | `docs/DECISIONS.md`, claim and aftercare policy, `POLISHING_3Y` quote code | Show the handover trigger, claim assessment and separately quoted services. The optional plan remains in the existing Studio flow, where a current effective price is required. |
| Layout, swatch color, reference size label and related links | Frontend presentation derived from the current catalog and collection | Display recognized metals and related published products. Derive the initial reference size from the selected variant. |
| Dimensions, AI design, duration of warranty | No verified public specification or workflow in this checkout | Keep these claims out of the page. |

The Portal checkout was unavailable in the workspace. `docs/DECISIONS.md`, checked-in flow copies and the running cart/catalog schemas provide the local evidence. The frontend uses the current `accountCartAddSchema` for both configured guest and account carts. The guest route also retains an older BAR-only payload separately. This feature uses the configured payload.

## Purchase and Studio handoff

The selected variant, explicit Memora ring size and matching gemstone choices determine the preview, estimate and cart request. Standard stones stay selected if the new variant accepts them. A certified unit selected for a different variant requires selection again. A reference estimate for a standard blank never enables purchase. The Buy Now action waits for the selected configuration's quote, submits one configured cart line and opens checkout with the returned draft ID. Checkout performs its existing review and applies the account or verified guest email rules. An uncertain cart response directs the customer to check the cart. A confirmed draft with a changed price is sent to cart review.

Design Yours passes the published template and collection, variant, target size and compatible stone identifiers to the existing Studio initializer. Certified stones carry the exact unit and price version. Studio validates eligibility and still uses its normal estimate and cart flow. Advanced personalization stays in Studio. The audit found no verified AI design workflow or published warranty duration. No new commerce endpoint was needed.

The layout uses the existing MEMORA typography, published artwork and storefront navigation. Visual references were used for product hierarchy, jewelry option grouping and clearly marked selection states. [Tiffany](https://www.tiffany.com/jewelry/rings/tiffany-t-18k-yellow-gold-rings-62507578.html) · [Brilliant Earth](https://www.brilliantearth.com/engagement-rings/solitaire/?featprod=BE1D3939PSRD3CTLC-18KY) · [Apple](https://www.apple.com/shop/buy-iphone/iphone-17)

## Modified source files

| Area | Files |
| --- | --- |
| Published product and Studio routes | `app/(marketing)/collection/[id]/[productId]/page.tsx`, `app/(marketing)/design/[productId]/page.tsx` |
| Product detail, media and care | `components/collection/product/product-detail-page.tsx`, `product-detail-notes.tsx`, `preset-product-media.tsx`, `preset-product.module.css` |
| Shared viewer input | `components/collection/public-ring-canvas.tsx`, `components/collection/ring-pointer-controls.tsx` |
| Configuration and handoff | `lib/catalog/preset-configuration.ts`, `lib/catalog/studio-draft.ts`, `lib/catalog/studio-retail.ts` |

See the [verification and captures](QA_REPORT.md#preset-product-detail--2026-12-17) for checks and remaining limits.

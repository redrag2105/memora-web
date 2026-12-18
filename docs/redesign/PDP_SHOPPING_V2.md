# MEMORA Product Detail Shopping Experience V2

The PDP uses the supplied HTML as a visual reference. It renders the published catalog and existing MEMORA components.

| Area | Implementation |
| --- | --- |
| Shopping layout | `product-detail-page.tsx` and `preset-product.module.css` put the viewer, purchase ticket and shopping services on the left. Configuration and the existing Studio banner occupy the right. Mobile places the main ticket after configuration and can jump to it with the current estimate. The existing measured rail sticks only when the viewer and ticket fit below the navbar. |
| Controls | `preset-size-wheel.tsx` retains the pointer, snap, arrow-key, stepper and direct-entry behavior. Ruler ticks show sizes derived from published ranges, with shorter ticks for published fractional values. The live swatches use existing variant and slot compatibility. Certified choices still use `CertifiedStonePicker`. |
| Personalization | Catalog controls FP and SW visibility. Free text is a disabled presentation state and has no API value. The two benefit cards share the existing discovery drawer. It adds a five-envelope sample category using the V3 manifest and reuses the camera-free Web AR video. Digital Memory remains an explicit opt-in. |
| Price and motion | `use-preset-quote.ts` scopes recently verified engraving fees to the exact quote basis. The existing 150 ms debounce, canonical configuration key, in-flight deduplication, expiry checks and stale-response protection remain active. The price holds its previous value with an explicit label or shows a provisional amount only when verified components match. The amount fades in 190 ms, the benefits expand in 290 ms, and the consultation dialog enters in 230 ms. Reduced motion removes these transitions. |
| Services | `preset-shopping-services.tsx` adds the mobile price jump, the consultation dialog and the gated promotion presentation. The server page passes only configured public contact channels and existing consultation availability. Pickup, delivery and Warranty & Care replace the prototype marketing claims. |
| Studio | `app/(marketing)/design/[productId]/page.tsx`, `lib/account-destination.ts`, `lib/catalog/studio-retail.ts` and `lib/catalog/studio-draft.ts` validate the Studio reference and carry eligible material variant, size, gemstone IDs, price versions, engraving and the explicit Memory selection. The existing account gate protects the PDP handoff. Navigation performs no cart write. |

## Backend mapping

| Flow | Authoritative source and boundary |
| --- | --- |
| Material, size, stones | Published Catalog configuration options and resize policies own slots, variants and allowed ranges. Existing direct input is validated against the published numeric range. No fixed half-size grid is fabricated. Published MEMORA size measurements appear only when mapped. |
| Estimate | `POST /api/catalog/estimate` sends the exact variant, target size, personalization package and stones. Certified choices retain their certificate and price-version IDs. The PDP verifies the returned components and selection before using the amount. Cart and Checkout independently review the draft and total through their existing paths. |
| Purchase | Existing account and guest cart writers and checkout routes remain the order path. An anonymous account-state read resolves signed out without calling the authenticated Gateway. No engraving supports verified guest checkout. FP/SW require an account and retain their post-deposit lifecycle. |
| Promotion | `MEMORA_PDP_SEASONAL_OFFERS` gates the visual layer. It also needs a matching published promotion result. The current contract exposes no discount eligibility, stacking, quote components or settlement mapping, so no promotion is published or applied. A future integration must bind the same promotion to Catalog, Cart, Checkout and PayOS. |
| Consultation | The official consultation workspace is used when enabled. Deployments can supply an approved `MEMORA_STORE_PHONE` and `MEMORA_STORE_EMAIL`. Without a configured channel, the dialog links to the sizing guide. Business hours, Zalo and Messenger need verified store information. |
| Aftercare | The existing Finer Details and Warranty & Care components, policy table and content are retained. Finer Details receives the selected configuration from the same state that feeds the viewer and estimate. |

Screenshots and isolated browser output are in `coverage/pdp-shopping-v2`. The browser fixtures use synthetic orders and email verification. Live Gmail delivery, regulated payment settlement, actual hardware camera scans and production stock are outside these checks.

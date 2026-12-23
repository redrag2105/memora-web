# Atelier Folio · Signature Receipt Edition

This Shopping Cart refinement starts from `dev` and `origin/dev` at `a50e74c1456e32a9fe098c0bea8b045c54f33e3c`. The prior [C3 independent-personalization handoff](ATELIER_FOLIO_C3.md) remains the source for the checkout contract and its limits.

## Implementation

- `components/cart/cart-layout.tsx` and `cart.module.css` use a wider desktop workspace, a 400–440 px receipt on large screens, a sticky sidebar where vertical space permits, and one safe-area-aware Checkout dock at smaller widths. The primary CTA uses MEMORA's existing Ruby purchase variant.
- `cart-item-card.tsx`, `cart-product.tsx` and `cart-page.tsx` give the ring image more space, distinguish physical attributes from services, emphasize the estimate, and use an outlined Edit design action. The Cart exposes the stored product title as received. The schemas do not currently supply a separate customer design title.
- `cart-controls.tsx` retains the real three-state checkbox under a stable **Select all** label. Its selection owner still controls eligibility, identity and mutation. Explicit Checkout navigation records the eligible selection in the current Cart history entry so normal browser Back can restore it through the existing ownership filter. Edit Design continues to use its original return path.
- `components/ui/folio.tsx` and `folio.module.css` place full-bill access by the selected count and render the total and first deposit at distinct sizes. The existing `FolioBillDialog`, `FolioBillTotals`, `PriceAmount` and `FolioDocument` render compact and expanded values. The dialog shows the selected designs and the full line list. The existing Design Code form, pending handling and import callbacks are reused by the renamed **Add a saved design** entry.
- `lib/catalog/checkout-preview-pricing.ts` supplies the existing preview deposit rate to both Cart and Checkout labels through `lib/ui/folio-document.ts`. This keeps the rate and existing rounding rule tied to the same code. The promo band reads the configured Lunar rate only when the preview pricing data reports a nonzero discount. Production Cart omits unverified promotions and payable deposits. The verified Checkout quote continues to own receiving and payment terms.

## Imagery

The Cart uses the configured thumbnail renderer and its existing material-specific catalog fallback. Inspection confirmed the Rose Gold and White Gold fallback files contain distinct, transparent 188 px renders. The muted light highlights in White Gold originate in the source raster. Rows now give the silhouette a consistently warm neutral ground and enough room to remain visible. No color filter or material reassignment was applied. Physical metal color calibration remains outside this browser verification.

## Contract boundaries

- Existing checkout limits and guest eligibility continue to apply. Larger selections remain visible in Cart and in the full bill. Order placement, deposit confirmation, payment recovery and downstream consumers retain the existing reviewed contracts.
- The available guest transfer preview schema does not identify each preview row with a draft ID. The owning Cart data and selection logic use persistent draft IDs.
- The checked-out sibling `mainflows/LATEST` path named in `AGENTS.md` was unavailable. The existing runtime, `docs/DECISIONS.md` and `docs/mf01/BUSINESS_CONTRACT.md` governed this visual scope.

## Local verification

- Edge rendered the real Cart route at 1920 × 1080, 1440 × 900, 1280 × 800, 1024 × 768, 768 × 1024, 390 × 844 and 320 × 700 with synthetic Cart API responses. The six-piece fixture exercised longer bills. It retained the existing live capability check.
- The matrix covered single, two-piece and all-piece selections, mixed checkbox state, VND parity between documents, the 320 px dock, cancellation, stale price and out-of-stock outcomes, an empty bag, session expiry and Design Code expiry/import. The browser exercised the normal return from Checkout and checked retained drafts and selection.
- The existing Checkout fixture also passed the six Fingerprint, SoundWave, guest, guest-personalization and larger supported-capability scenarios. Evidence is frontend and contract-fixture coverage. [Combined P2 verification](PRIVATE_SALON_P2_VERIFICATION.md)
- The before/after package includes baseline and Signature Receipt captures at 1440, 390 and 320 px, plus the expanded bills, selected ring configurations and recovery states.

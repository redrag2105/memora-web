# Premium preset product detail · Phase 2
+
+Web baseline `dev` at `7611093ee242de0c0b678b1e17eafedd147672c6`. The size comparison used web commit `448ca88b76f1dc8b8653f5bda65a6781630c2b15` and Customer Mobile `DuyPQ` at `37c0ca2e48554361fdee3bd39284c8fc4a31ec6d`.
+
+## Interaction and data
+
+| Area | Implementation |
+| --- | --- |
+| Composition | The desktop gallery keeps its sticky breadcrumb, canvas, zoom, rotation and fullscreen controls. The configuration column uses the existing Luminous navy, porcelain, Manrope and Newsreader. The same configured still follows the selection in Finer Details. |
+| Ring size | Replaces the chip row and Other size disclosure with one centered rail, circular adjusters, selectable neighboring sizes and inline decimal entry. Native scrolling handles touch inertia. A mouse drag and arrow, Home and End keys operate the same control. A moving candidate highlights immediately and commits on settle. |
+| Size authority | Mobile's latest wheel offers whole cỡ nhẫn. Web keeps finite positive decimals inside the catalog variant's confirmed min/max range because Gateway validates `targetSize` as a number and the existing web flow accepts fractional values. The measurement table uses Customer Mobile's MEMORA chart. Unmapped sizes have no physical measurement shown. The PDP's Size Guide opens that chart. |
+| Material and gemstone | Catalog material and stock determine visible swatches. The Radix Select displays the gemstone name, recognized catalog color, shape and availability. A selected stone can show its verified quote fee. Each setting uses the catalog slot type when recognized and otherwise retains its slot number. The existing CertifiedStonePicker handles exact certificate and price version. Standard options currently have dimensions and shape, and omit carat weight. |
+| Estimates | The UI updates configuration immediately and debounces the primary request for 130 ms. A normalized gemstone order, deduplicated requests, existing short cache and response key keep the displayed current price tied to the exact configuration. The last confirmed price is labelled as previous while a different estimate is pending or fails. Checkout needs a current exact quote and revalidates the draft server-side. |
+| Personalization and Digital Memory | Radio rows separate engraving labels from current fees. Catalog capabilities determine which packages appear. The preview uses the Landing Page's existing envelope geometry, template mappings and Memory Kit poster thumbnails. Drawer activity does not alter order configuration. |
+| Purchase and Studio | Buy Now uses the existing guest/account cart and exact selected drafts. Add to bag stays on the PDP. Design Yours leads to the existing custom design reference with the current variant, size, gemstones, package and Memory flag. It links back to that configuration. Custom geometry requests are still unavailable. |
+| Care | Warranty coverage remains a three-column semantic table. Wear & Care uses the existing illustrations and published policy setting. |
+
+The PDP still submits `templateCode`, `templateId`, `variantId`, `targetSize`, `personalizationPackage`, `memoryEnabled`, `estimatedPrice`, and the gemstone `slotNumber`, `optionId`, `price`, `certifiedGemstoneId` and `priceVersionId` fields when applicable. Catalog still determines the standard size from the variant. The frontend does not infer deposit amounts from the display price. [Guest Checkout and the Commerce contracts](GUEST_CHECKOUT.md)
+
+## Main files
+
+- `components/collection/product/product-detail-page.tsx`, `preset-product.module.css` and `product-detail-notes.tsx` for the purchase flow, responsive presentation and dynamic specifications.
+- `components/collection/product/preset-size-wheel.tsx`, `lib/catalog/memora-size-measurements.ts`, `app/(marketing)/sizing/page.tsx` and `components/sizing/size-guide-page.tsx` for the wheel and matching chart.
+- `app/(marketing)/collection/[id]/[productId]/page.tsx` and `lib/catalog/preset-configuration.ts` for optional catalog slot labels.
+- `components/shop/designer/studio-benefit-preview.tsx` and its stylesheet for the existing preview drawer. The gallery continues to use `PresetProductMedia`, `PresetConfiguredDetailImage` and `CollectionFooter`.
+
+## Verification
+
+Public catalog reads showed five active configurable variants for each audited Signet and Bar, with one and two gemstone settings respectively. A live public Signet quote and its published 3D asset were viewed at 1440 px. Checkout tests and slow/failure scenarios used isolated fixtures. Browser coverage ranged from 320 to 1440 px. [Live Signet](../../coverage/preset-phase2/live-catalog-1440.png) · [Desktop](../../coverage/preset-phase2/desktop-full.png) · [Mobile](../../coverage/preset-phase2/mobile-full.png) · [Gemstone menu](../../coverage/preset-phase2/mobile-gemstones.png) · [Memory drawer](../../coverage/preset-phase2/memory-drawer.png) · [Browser results](../../coverage/preset-phase2/browser-checks.json)
+
+The 582 domain tests, focused ESLint, TypeScript and Webpack build passed. The PDP uses the approved guest rule as the design target. End-to-end guest FP/SW, real checkout/PayOS, the new deposit schedule and custom geometry work depend on the upstream capabilities documented in [Guest Checkout](GUEST_CHECKOUT.md).

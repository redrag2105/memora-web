# PD-R6 · Product Detail design-system consolidation

## Source changes

- `product-detail-page.tsx`, `preset-shopping-services.tsx`, `consultation-launcher.tsx` and `consultation-chat.module.css` provide one Get advice entry in the existing benefit strip. It opens the shared AI consultation for the current product when enabled and provides the existing contact channels or sizing guide. The fallback uses the shared operational dialog. PDP viewer rotation pauses during consultation.
- `digital-memory-benefit.tsx` uses the shared Atelier checkbox with an associated label. `engraving-controls.tsx` retains native swatch selection and adds a visible placement selection mark. `preset-product.module.css` removes obsolete package controls, aligns the functional type scale and lets error and price actions wrap. The one purchase ticket and shared currency typography remain in service.
- `sonner.module.css` clears the mobile price shortcut and gives the engraving editor the interaction layer. Short feedback stays inline in the active dialog. The existing receipt-gated cart confirmation uses Sonner.
- The product route shares its published catalog description across metadata and Product structured data. The markup points to the public canonical page, with existing Open Graph imagery, breadcrumb links and private/demo noindex policy.

## Preserved contracts

The existing shared material, size, gemstone, engraving and Keepsake components remain the source of interactions. Original and Preset keep their respective validation and purchase contracts. The demo remains simulated. Eligible Memory requires Fingerprint or SoundWave, and Memory retains its own timing. Studio locks SW on successful attachment for both design paths. After deposit, FP uses walk-in capture followed by scale and rotation only on the web. Product Detail, Cart, Checkout and order receipts continue to use their existing pricing, authorization and revalidation. No UI-side quantity restriction or new checkout prerequisite was added.

The Commerce implementation still determines live P1. The agreed 50% Lunar preview remains a preview. Commercial multi-engraving, Text, authorized early SoundWave transfer and automatic attachment of device Memory drafts remain backend gaps. The lower gallery still needs higher-resolution catalog assets for pieces that have only a 192 px render.

Source review and whitespace diff only. Owner checks should cover mobile purchase and notification placement, Get advice with each consultation mode, dialog focus return, controls with keyboard and reduced motion, and public/configured/demo metadata. No tests, build, lint, browser automation, screenshots or video were run.

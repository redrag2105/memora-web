# Product Detail refinement · Phase 1

## Baseline and decisions

The working baseline was `dev` at `5bba02d`. Since `f8df71a`, that branch added Golden Thread checkout, the shared storefront navbar treatment, clearer Lunar price spacing and the revised On Hand and On Model skin-tone renderer. The Product Detail baseline used a sticky media and purchase column, with the Studio link at the end of the entire configuration form. The Desktop and mobile baselines placed the banner at approximately 1,395 and 2,287 px from the top of the page. [Desktop before](../../coverage/pdp-refinement-phase1/before-1440.png) · [Mobile before](../../coverage/pdp-refinement-phase1/before-configuration-390.png)

- The existing studio banner follows product identity, with compact serif type, the existing ring art and a secondary Customize this ring link. The copy describes stones and engraving in the existing Studio. Free text engraving is communicated as unavailable within personalization.
- The desktop grid allocates about 57% of the usable column width to the gallery and price. The viewer and ticket measured the same sizes as the baseline at 1440 px. The navy benefits remain above the ticket on desktop. In the narrow layout, the gallery leads, followed by identity, Studio entry, options, ticket and benefits. The purchase jump retains the safe-area treatment and hides while an open dialog owns interaction. Browsers lacking CSS reading flow retain the source layout and its keyboard order. [CSS reading flow](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/reading-flow)
- The selected configuration remains the input to the existing Studio link, including the valid variant, size, gemstones, personalization package and Memory choice where available. A new visitor can open the link before choosing size. The Studio route still validates the parameters and redirects through the existing account gate.
- Smart Focus presents the current first missing requirement at its field. It accounts for the actual navbar, Lunar ribbon, mobile purchase jump and visual viewport. Correcting the issue clears its attempted state. Unpublished gemstone settings, incompatible metal and catalog loading remain distinguishable.

## Files and contracts

- `components/collection/product/product-detail-page.tsx` owns the revised Studio placement, copy, field feedback and viewport clearance.
- `components/collection/product/preset-product.module.css` owns the compact banner, purchase action hierarchy and narrow-layout reading order.
- The existing catalog, quote revalidation, cart APIs, checkout edit receipts and production account policy remain the authority. A guest can proceed with No engraving using verified email at checkout. Fingerprint, SoundWave and the Studio handoff retain their account requirement. Lunar savings remain an estimate preview pending a Gateway campaign contract. [Guest checkout](GUEST_CHECKOUT.md) · [Campaign dependency](LUNAR_NEW_YEAR_2027.md#gateway-audit-and-financial-integration-still-needed)

Phase 2 preparation can begin with a capability check for each proposed Studio destination. Confirm which existing tools accept a preselected target, which selections can be restored after account sign-in, and whether a new tool needs an authored asset or API contract. The current links use the established preset handoff.

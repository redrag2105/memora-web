# Editorial actions · Phase 01.2

Baseline `3ce6b7f18756719390daf75b1c684b7a918a9c04` on `HungND`.

- **Sculpted Ivory** uses `editorial-ivory` for the landing hero, Collection slider and About collection entry. **Soft Midnight** uses `editorial-midnight` for View pieces and Design this piece. Both draw their radius, sizing, disabled treatment and focus behavior from the shared Button system. Studio, Checkout and Orders keep their transactional button hierarchy.
- The slider measures the actual Explore now typography and arrow space. Its hit area remains a single link. View pieces uses a downward arrow and the existing `#pieces` anchor. Product detail gives the secondary collection link tertiary styling.
- The two materials share their gradient, border and elevation rules in `app/editorial-actions.css`. The visual treatment uses CSS `translate`, leaving GSAP's transforms on their existing layers. Reduced motion removes the elevation and arrow movement.
- The current Digital Memory WebAR demo is a Studio utility dialog. Standalone Explore WebAR and editorial booking CTAs were absent from this checkout. The existing Consultation workspace uses its functional navigation and submit controls.

## Browser evidence

The baseline build captured the Collection slider, all four chapter details and Product Detail at 1440 and 390 px. [Baseline screenshots](../coverage/phase03/cta-before-slider-aurelia-1440.png) · [Collection detail](../coverage/phase03/cta-before-detail-aurelia-390.png) · [Product detail](../coverage/phase03/cta-before-product-1440.png)

The production build exercised Aurelia, Nocturne, Roseraie and Lavender, plus the Bar Ring product detail, at 1920, 1536, 1440, 1366, 1024, 430, 390, 360 and 320 px. Chromium verified the shared gradients, 6px radius, 44px minimum target, horizontal fit, reduced-motion chapter switching and the existing View pieces anchor. [Slider after](../coverage/phase03/cta-after-slider-aurelia-1440.png) · [Collection detail after](../coverage/phase03/cta-after-detail-aurelia-390.png) · [Product detail after](../coverage/phase03/cta-after-product-1440.png)

With motion enabled, Chromium verified keyboard focus, the 2px hover lift, the downward arrow travel, pressed shadow and in-page scroll to View pieces.

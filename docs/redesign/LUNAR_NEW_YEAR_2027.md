# MEMORA Lunar New Year 2027

The branch implements the seasonal presentation. The proposed 5% discount is visible only in a labelled development preview. The production editorial layer is off by default, and the current quote and payment paths continue to use the existing Gateway amounts.

## Preview and lifecycle

Open [Home](http://localhost:5176/), [Collections](http://localhost:5176/collection) or the [Bar Ring](http://localhost:5176/collection/aurelia/044cd74f-3d57-46d6-8d6e-08ab9d674b0e?package=NONE) in `next dev`. The labelled preview is visible by default on eligible routes from the first server render. It adds no mock prices, campaign applications, order writes or payment requests.

The optional production editorial layer uses `MEMORA_LUNAR_EDITORIAL=true` and an approved `MEMORA_LUNAR_START` and `MEMORA_LUNAR_END`. Both timestamps must include seconds and the Ho Chi Minh City `+07:00` offset. It uses the interval `[start, end)`. Invalid or missing dates disable the layer. The request clock provides the initial state. One timer tracks the next boundary, and the storefront also checks the time when a tab becomes visible or is restored. Production copy celebrates Tết and omits all discount claims until an authoritative campaign contract exists.

## Source findings and changed surfaces

| Area | Existing ownership and implementation |
| --- | --- |
| Frame and motion | `app/layout.tsx`, `components/ui/storefront-frame.tsx` and the existing `Navbar` own app chrome. The normal-flow ribbon slot follows the fixed header, and the ribbon scrolls behind it. Existing GSAP menu curves, Lenis routing and the homepage stage timelines are unchanged. The PDP’s navbar clearance masks the ribbon once the navbar floats. |
| Route policy | `lib/ui/lunar-campaign.ts` centralizes configuration, time-window rules and marquee eligibility. `/`, `/about`, `/collection`, collection detail and preset detail are eligible. Studio, Cart, Checkout, Orders, Profile, authentication, Digital Memory and WebAR never mount an animated ribbon. The legacy collection redirects are excluded. |
| Ribbon and notes | `components/ui/lunar-campaign.tsx` and its CSS module share the palette and copy. Ruby `#713039`, Champagne `#F0E4CB`, accent Gold `#D5B780`, border `#D8C5A1` and text `#7B6033` apply only to these surfaces. The small seasonal text was darkened to reach 4.68:1 on Soft Champagne. The existing warm page surfaces, type families, Navy selection and cart count remain in use. The marquee travels at 30 px/s using two identical measured groups. Hover, keyboard focus, manual pause and visibility control the animation. Reduced motion displays one static announcement. |
| Collections and product | `collection-exhibition.tsx` places a compact note beside the Cabinet and Salon introductions. `product-detail-page.tsx` replaces the unwired promo slot with a compact note inside the existing ticket. The estimate, prior price, review state, selected configuration, size, 3D stage, benefits, CTA hierarchy and editing-checkout behavior stay with the existing owners. Collection cards have no authoritative sale-price feed. |
| Studio | `studio-review.tsx` places one note beside the final review estimate. No promotion is shown over the 3D workspace. The note makes no claim about whether, or when, a custom design becomes eligible. |
| Transactional surfaces | Cart and Checkout use the existing quote and selection review. PayOS opens at the amount authorized for the current order and stage. Success and Order Detail use their existing records. No seasonal notice or historical savings row appears without an applied campaign record. |

## Gateway audit and financial integration still needed

The deployed MEMORA API 1.0.0 OpenAPI document lists `/api/v1/pricing/estimates`. Its estimate has amount, currency, timestamp, breakdown, gem lines and price sources. The breakdown has blank, gemstones, personalization, resizing and maintenance. The public spec exposes no dedicated campaign, promotion, coupon or discount endpoint in the inspected paths. The local Gateway and Commerce implementation at `c781bd87` show the same estimate components and the separate final-quote and payment flows. [Deployed Gateway contract](https://api.memora.style/api/docs-json)

| Gap | Contract needed and safe fallback |
| --- | --- |
| Activation and public offer copy | Publish a current campaign record with an immutable identifier, status, explicit offset and date range, order eligibility, customer-facing terms, and automatic or code application. Provide an availability read with a predictable freshness policy. Until then, the optional scheduled public surface is editorial. |
| Collection, preset estimate and Studio | Return campaign eligibility per priced configuration, original subtotal, applicable base, discount, charges, final total, currency, expiry and price/revision reference. Define coverage of resizing, personalization, stones, maintenance, taxes or delivery and rounding or stacking. A discounted total alone would fail `use-preset-quote.ts`’s component-sum check. The frontend currently uses the ordinary authoritative estimate. |
| Custom timing | Set the operative event for eligibility and whether the benefit is locked or can expire after design submission, feasibility review, manager quote issue, acceptance or deposit. Expose the operative timestamp, revision and eligibility result in the issued quote. Until then, the Studio only carries editorial copy or a labelled proposal. |
| Cart and Checkout | Quote the exact selected draft IDs and revisions with the pre-discount subtotal, discount allocation, charges, payable total and expiry. Redo that calculation after edits or expiry. Bind order creation to the accepted campaign and quote revision, with an explicit changed-price response. `server/cart/place-order.ts` currently reconciles the full draft sum plus delivery, so the Gateway and reconciliation contract must evolve together. No extra subtraction or coupon input is applied today. |
| Deposit and PayOS | Return the authorized stage amount, balance, due time and quote revision after promotion. If the amount changes before payment, invalidate the stale link and return the new review requirement. Keep the existing distinction between the storefront’s estimate and the authoritative payment stage. |
| Confirmation and history | Persist applied campaign ID, label, terms, amount and currency against the accepted order quote. Return that historical record for receipts and orders after the campaign ends. Existing orders and PayOS confirmations continue to use saved values. |

No backend campaign configuration, financial handoff or production deployment was performed.

## Verification

- Edge checked loop geometry and velocity at eight widths from 320 to 1920 px. The run checked flat and floating navbar geometry, menu open and close, hover, keyboard pause and resume, reduced motion, discovery visibility and focused-route exclusions. The live public Bar Ring estimate matched with and without the labelled preview. [Browser results](../../coverage/lunar-campaign/results.json)
- Studio review reached the compact proposal with the marquee absent. The guest and account Add to bag fixture tests exercised single-write behavior, toast and badge reconciliation without a live cart write. [Studio](../../coverage/lunar-campaign/studio-desktop.png) · [Cart regression](../../coverage/pdp-shopping-v2/notifications.json)
- The Node test suite passed 589 tests with `--experimental-strip-types` on Node 22.17.0, including the UTC+07:00 boundaries and route-policy checks. Focused ESLint and TypeScript passed. [Unit output](../../coverage/lunar-campaign/unit-tests.log)
- The Webpack production build passed. A separate loopback production run used a test editorial window. It ignored the development preview query and removed both the ribbon and its reserved height in an already-open tab after the browser clock crossed the end. [Build output](../../coverage/lunar-campaign/build-final.log) · [Lifecycle result](../../coverage/lunar-campaign/expiry.json)
- [Desktop Home](../../coverage/lunar-campaign/home-desktop.png) · [Floating navbar](../../coverage/lunar-campaign/home-floating.png) · [Mobile Home](../../coverage/lunar-campaign/home-mobile.png) · [Collections](../../coverage/lunar-campaign/collection-desktop.png) · [Preset](../../coverage/lunar-campaign/product-desktop.png)
- [Mobile preset viewer](../../coverage/lunar-campaign/product-mobile.png) · [Mobile purchase ticket](../../coverage/lunar-campaign/ticket-mobile.png)

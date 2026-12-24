# Product Detail D4 · SEO, performance and interaction

## Public metadata

- The catalog supplies the English title, description and public gallery image. A verified local render supplies a sharing image when the gallery has no query-free image. Canonical URLs use the published collection and ring ID on `https://memora.style`.
- Clean product URLs are indexable only on the production storefront host. Query-bearing configuration, private checkout edits, Studio handoffs and demo states carry noindex. Material and size are in-page configuration selections in the current architecture. The public canonical therefore identifies the collection's product route. The protected Studio product entry also carries noindex.
- Clean public pages emit Product and BreadcrumbList data using public catalog fields. The storefront does not expose a finalized public price, availability, ratings or reviews here. The route has no independently published variant URLs that warrant ProductGroup markup. Product markup alone does not guarantee search rich results.

## Rendering and interaction

- The above-the-fold catalog fallback receives image priority when there is no usable model. Editorial and related images use stable frames, responsive sizes and browser lazy loading. Configured stills reuse the existing queued thumbnail renderer and retain the last frame while out of range.
- The main GLB remains mounted across configuration, alternate gallery views and overlays. Hidden viewers suspend drawing after initialization, and the in-place engraving editor can keep rendering its preview. The existing model disposal and resource ownership remain in effect.
- Quote input and response matching are memoized. The existing debounce, request sharing, cancellation, stale-result guards, expiry and purchase revalidation continue to govern ordering. The regular ticket keeps deposit column sizing during refresh and places routine progress by the price. An earlier estimate remains explicitly labelled.
- Product and section headings, the breadcrumb, media controls and table associations keep semantic names and visible focus. Related image motion is disabled for reduced-motion users. The storefront header, Lunar marquee and ticket sweep retain their existing motion and scroll ownership.

## Verification limits

Source review only. The production reverse proxy must preserve the public Host header for indexing on `memora.style`. CDN image responses, search eligibility, screen-reader behavior and model resume were not verified at runtime. LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 remain future measurement targets.

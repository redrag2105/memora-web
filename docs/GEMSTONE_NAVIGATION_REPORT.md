# Gemstone and navigation verification

## Gemstone

Public Swagger and the deployed Gateway were checked on 2026-12-09. The template route resolved `BAR_001_SW` to Memora Bar Ring - Soundwave Edition (`044cd74f-3d57-46d6-8d6e-08ab9d674b0e`). Template detail, configuration options, slots, variants, the non-certified catalog page, and all twelve availability reads returned HTTP 200. The global non-certified catalog returned 19 options on one page. The template returned six active variants, two optional slots, twelve mappings, eight option references and four distinct options.

| Material | Variant | Mapped options, slot 1 / slot 2 | Selectable standard / certified per slot |
| --- | --- | --- | --- |
| Silver, test payment | `08aaa02b-2a9e-4aed-8e4f-5be6a5215f3a` | 0 / 0 | Excluded from the storefront assortment. Gateway inventory 0 / 0 |
| White Gold 14K | `75583db0-dbbd-4f22-9694-acb3c1ba51ec` | 0 / 0 | 0 / 0 |
| White Gold 18K | `fdc2800e-9cb4-414c-b1c3-632d12487b27` | 0 / 0 | 0 / 0 |
| Yellow Gold 18K | `fa3be0fb-e9e9-4eb9-b79a-486ff19b96df` | 4 / 4 | 3 standard and 2 certified in each slot |
| Rose Gold 18K | `705781d1-edf7-4b96-94ee-c1982556d8ad` | 0 / 0 | 0 / 0 |
| Platinum 950 | `8d542702-c62f-4f3d-856c-7ead98aef51a` | 0 / 0 | 0 / 0 |

Slots 1 and 2 are `3420bdb1-418d-4471-92cd-8e5ec221745e` and `6d4ee629-16e1-4958-939c-df855c8de45e`. Yellow Gold 18K has three active, in-stock standard options, Sapphire `55eeda3d-9690-45ab-a2d6-465264868210`, Lab-Grown Diamond `695b58e3-b9b0-4684-b2ba-fb9a8f8bfa53`, and Moissanite `6f15738a-0cf1-436a-a60e-630fa96261f2`. The fourth option `c6d8dff2-a6e0-4244-9da2-0e5554d42732` is certified and only appears in the certified list. Both GIA units (2487654321, 2487654322) were AVAILABLE with effective VND prices of 5,000,000, valid price version IDs and no next page. Both slots offer the same physical inventory. No rows were excluded for missing price in this live sample.

The empty lists for the other published materials originate in Gateway configuration and inventory. Their variant-slot rows contain zero option IDs. The Next.js adapter returned the same available Yellow Gold stones both before and after the change. All six standard variant-slot quotes and one certified quote succeeded through the updated estimate adapter for size 12, NONE. These were read-only calculations. Account and Guest write validation and the signed Checkout pipeline were checked with test fixtures.

The previous Web schema could confuse missing compatibility with an empty list and had a historical, hardcoded White Gold 18K exception. The new parser requires all mapping fields, verifies exact slot IDs and numbers, and distinguishes missing or malformed compatibility from an explicit empty list. Studio exposes verified standard and certified options separately, displays retries for failures, and keeps the next inventory page reachable when the current page has no selectable units. Web still edits one gemstone per ring. The currently sampled slots are both optional. Catalog templates requiring gemstones remain unsupported by the current Web ordering flow. If more materials should offer stones, the catalog manager needs to publish mappings and priced inventory for the specific variants and slots above.

## Navigation

| Routes | Shell and dependency |
| --- | --- |
| Landing, Collection | Native Link starts navigation. Primary CTA shows pending feedback. Collection has a route skeleton. The collapsed shared navbar stays outside the route boundary. |
| Collection chapter, product detail | Existing destination skeletons. Chapter still verifies collection membership and active variants. Product metadata reuses the memoized product context. Model metadata streams under its own Suspense boundary and the Canvas remains a client-only import. |
| Ring Studio, edit Studio | Studio skeletons cover template and draft reads. A collection entry confirms membership using only the chosen ring’s variants, the collection detail, and materials. Studio displays active controls independently of model metadata and the GLB. |
| Cart, Checkout | Existing customer skeletons and session or signed-quote validation. Cart writes and Buy Now retain their existing draft receipt checks. |
| Orders, detail, personalization | Orders and personalization have route loaders. Legacy order detail URLs redirect to the owned Orders workspace and its existing detail loader. Query-based detail navigation and validation stay in that workspace. |
| Profile, Claims, Memories, Consultation | Lightweight customer route skeletons precede the existing session-scoped views. |
| About, Blog, Sizing, auth routes | Standard Link navigation with the common fallback for cold requests. Account redirects, OAuth, and scoped writes retain their existing behavior. |

The Landing to Collection overlay previously delayed route initiation by its 1.15-second expand tween and then added a separate reveal. The native link now starts routing on activation, with no transition flag, global click interception or navigation-owned overflow lock. The Collection slider still owns its local scroll lock and releases it on unmount. Next and the browser own scroll placement and history restoration. Lenis and ScrollTrigger keep their existing route ownership and refresh measurements without forcing a top scroll.

The Root Layout remains request-time because the standalone deployment reads server-side consultation flags at runtime. Public descriptors keep the 90-second server revalidation policy. Inventory and pricing fetch without persistent server caching. The existing browser request cache only shares public, exact-key lookups. Inactive Collection slides avoid automatic prefetch; visible internal links use Next’s default shell prefetch. A full Collection chapter still needs active variant reads because the public collection detail has member IDs and variant IDs but no active-material status. No new Gateway endpoint was introduced.

# Flagship V2 · API handoff

## The Personal Atelier preview contract

Home uses the current public Studio read for `SIGNET_002_FP`, `BAR_001_SW` and `BYPASS_001_SW`. The preview verifies the template identity, exact CDN key and mapping version before it prepares each model. It offers the three verified 18K metals, using the available variant UUID for each actual form.

| Form | Sample package | Standard gemstone positions in the verified data |
| --- | --- | --- |
| Signet | Fingerprint | Seat 1 on Yellow Gold 18K |
| Bar | SoundWave | Seats 1 and 2 on Yellow Gold 18K |
| Bypass | SoundWave | Seat 1 on Yellow Gold 18K |

Each verified seat offered Blue Sapphire, Lab-Grown Diamond and Moissanite. The shared renderer fits the material and shape at the authored seat scale. The other verified 18K variants currently return no standard options. Changing away from a selected stone or requesting a package that needs a different form requires confirmation.

The design link passes only the template and the variant supported by the existing route. The chapter labels stones and samples as previews and explains that their choices are made again in Studio. Browser-tab preview preferences are revalidated against the current catalog. The homepage sends read requests for the catalog, model and sample.

## Moving Anthology pricing and provenance

The public list, collection detail and member variant endpoints returned the three mapped marketed collections with five checked designs each and no partial verification. All three selected variant/material/GLB bindings resolved with mapping version `1.0` and HTTP 200 model downloads. The live catalog also includes `LUMIERE`, which still has no storefront route mapping. The separate chapter anchor `#roseraie` keeps the existing `/collection/rose-memory` destination. [Membership and model check](../../coverage/renaissance/anthology/live-catalog.json)

**P2 · Pricing basis.** `GET /catalog/collections`, `GET /catalog/collections/{code}` and `GET /catalog/templates/{id}/variants` expose membership, materials and variant attributes. The Gateway DTOs and deployed reads have no comparable selling price or range. `POST /pricing/estimates` supplies VND configuration totals and a component-level breakdown for one exact member variant, size, package and applicable gemstone selections. A blank component may exclude a required choice. The chapter introductions omit prices. The existing Studio estimate remains available after choosing a design. If a collection summary needs current pricing, define one comparable configuration basis and reliably return coverage, currency and effective time alongside it. Review whether the existing catalog summary can carry that projection.

## Collection Cabinet and Salon

The 2026-12-13 read of `GET /catalog/collections` returned `LUMIERE` with five templates and five variants. The storefront has no approved mapping for the `lavender` chapter in this scope. That destination remains editorial. A future mapping needs confirmation of the intended route and an audited representative.

The verified exhibits represent five confirmed designs per mapped collection. The offline mark stays unengraved except for the authored geometry. The published set omits gallery images for Bypass, Signet 001 and Signet 003. The Salon covers Bypass and Signet 003 with validated variant renders where available, and uses its unavailable-image state for Signet 001. For P2 catalog content, publish authenticated product imagery through the existing template-gallery contract. For P2 model authoring, the Signet 001 footprint and dimension issue remains as described below. Keep the asset mapping version current when replacing geometry under the same key so the frontend can retire old offline renders.

| Collection | Representative | Variant | Material | Model key |
| --- | --- | --- | --- | --- |
| AURELIA | `SIGNET_002_FP` | `4a6c71db-779a-4183-833e-06e4da3c2181` | YG18K | `models/SIGNET_002_FP.glb` |
| NOCTURNE | `BAR_001_SW` | `fdc2800e-9cb4-414c-b1c3-632d12487b27` | WG18K | `models/BAR_001_SW.glb` |
| ROSERAIE | `BYPASS_001_SW` | `1651b29e-318b-4df2-ac05-e79923f83373` | RG18K | `models/BYPASS_001_SW.glb` |

All three representatives resolved mapping version `1.0` and retained the authored gemstone layout. [Live verification and file hashes](../../coverage/renaissance/collection/live-models.json) · [Supplemental render manifest](../../lib/catalog/cabinet-gallery-renders.json)

## Chapter III · Public collection and media coverage

The public list and collection detail verify Aurelia, Nocturne and Roseraie. Each has five published templates and complete membership verification in the 2026-12-13 capture. No `LAVENDER`/Lumiere mapping is present in the storefront adapter. The current showroom therefore presents three published groups. To publish Lumiere, supply the public collection code, active member templates and their assigned variants in the existing collection endpoints. Once verified, map the chapter, confirm its destination and render its representative asset. [Catalog capture](../../../memora-renaissance-evidence/chapter-iii/catalog.json)

The selected Nocturne Bar publishes generic gallery images and the selected Roseraie Bypass has no gallery images. The homepage uses their validated GLBs and collection-specific finishes. A durable model mapping revision should change when the geometry associated with the asset key changes. That lets the existing catalog projection retire older campaign renders. Keep lighting and architectural art in the frontend. The product API already supplies the template, variant and model identity required here.

## Chapter II · Published preview dimensions

The Catalog Studio BFF provides both published models, the finish variants and mapped anchors. The public engraving-sample route provides the artwork.

| Priority | Finding | Preview and asset follow-up |
| --- | --- | --- |
| P2 · GLB authoring | SIGNET_001_FP, models/SIGNET_001_FP.glb, mapping 1.0. The public blue sapphire is an oval 6 × 4 mm. GEM_SLOT_MAIN_LEFT has a 1.5 mm authored round-brilliant base. The Studio audit reports a scaled preview. | Chapter II uses the authored footprint, Studio’s sapphire color and the original local transform. For dimension-faithful previews, publish a matching oval mesh and seat and verify the revised mapping through the existing asset contract. |

The samples are local presentation data. The homepage does not create drafts, write to Cart, submit biometrics, process audio, activate Memory or authorize WebAR. The existing Collection, Studio, consultation, Orders and My Memories destinations own those operations.

| Feature | Current authoritative data | Gap and proposal | Integration boundary |
| --- | --- | --- | --- |
| Public Atelier finish comparison | Published catalog and existing Studio model/finish configuration | The homepage previews verified finishes on the public Signet. See [the Chapter IV contract](#the-living-atelier-catalog-and-studio-handoff). | Public read only. Variant selection is passed to Studio. |
| Trace to Metal | Protected Fingerprint and SoundWave artwork and approval flow | The same synthetic shape is composited on a blank signet. There is no public processing endpoint requirement for this experience. | The public demo accepts no customer input files. Production artwork remains scoped to the authorized customer and exact design revision. |
| Digital Memory and WebAR introduction | Memory Kit template and protected Memory Lens | The public template thumbnail and an explanation cover discovery. An interactive public demo would need a separately published synthetic poster and verified demo target. The existing WebAR QA route is gated. | Keep the public page independent of owner records, recipient tokens, playback permissions and camera access. |
| Support | Existing consultation feature flags and order access | An unauthenticated general contact endpoint was not established. The contact section offers consultation when configured, with the existing order support entry available in both states. | The landing page uses server-side feature availability and the existing access rules. |
## The Living Atelier catalog and Studio handoff

The homepage reads the existing public Studio endpoint for `SIGNET_002_FP` (`d640d39d-c5d3-472c-9a25-b6119c662fd0`). The live preview checks the approved `models/SIGNET_002_FP.glb` CDN path and mapping `1.0`. Only the curated materials with an in-stock variant in the response are offered.

| Material | Verified variant ID |
| --- | --- |
| Yellow Gold 18K | `4a6c71db-779a-4183-833e-06e4da3c2181` |
| White Gold 18K | `9692272c-9336-4675-81ce-6926d994df3a` |
| Rose Gold 18K | `6a0f00f8-8a04-49b7-88ac-c1bf9b6a5013` |

The Studio link passes the current variant to `/design/[productId]?variant=…` and the existing server route checks it against the current design. When the catalog read is unavailable, the page offers the Collection entry point. The public chapter leaves gemstone selection, personalization, stock and checkout decisions to Studio and the established flows.

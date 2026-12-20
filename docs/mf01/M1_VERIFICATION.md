# MF01 M1 · Shared configuration foundation

Web branch `dev`, reviewed baseline `895c47c3a48875cc320e95fffc629f428b31caca`. The user authorized M1 via `MEMORA_MF01_M1_Agent_Prompt.md` with SHA-256 `2a86cda294d225e519f262e427bffd16b0591d2fca7547aafbafb62d62cd5479`. The MF01 source tree, V3 roadmap and Studio HTML hashes all matched the locally available originals in the [M0 ledger](API_CONTRACT_GAPS.md#provenance-and-evidence-level). The separate M0 preview remains unavailable. The Studio V3 reference retains its recorded provenance and is a UX reference. Product still owns confirmation of the Text-only sign-in rule.

## Scope and disposition

| Audit | M1 evidence | Release posture |
|---|---|---|
| D03 · Physical configuration | Shared size and stock review keeps the requested size through material changes. Missing size can use a reference estimate. Profile, material, unit and tolerance checks use approved capability fixtures. | `FOUNDATION_DONE`. Profile selection and additional physical fields are `RELEASE_BLOCKED` by G01. |
| D04 · Stones | Requested and effective choices are separate. Incompatible or unresolved choices require action before checkout. Legacy slots retain catalog requiredness. An exact certified unit requires reselection after a variant change in the open workspace, and signed pricing still requires the exact unit and price version. Studio rejects a repeated unit across rings. | `FOUNDATION_DONE`. Group/depth/zone compatibility, authoritative hold behavior and target conflicts are `RELEASE_BLOCKED` by G02. |
| D05 · Engraving | Pure legacy adapter distinguishes explicit NONE from missing or invalid. The domain models three independent services, versioned sources and all eight selection sets. Approved fixture capabilities control combination and zone validation. Incompatible legacy encoding fails explicitly. | `FOUNDATION_DONE`. Text, combined services and new source writes are `RELEASE_BLOCKED` by G03. |
| D06 · Money | PDP and Studio share canonical request identity, exact line verification, safe VND amounts and local freshness. Previous estimates are visibly identified. The established server checkout review remains authoritative for payment. | `FOUNDATION_DONE`. New policy prices, holds, revision/expiry fields and server bindings are `RELEASE_BLOCKED` by G06/G11. Authenticated end-to-end transactions are `NOT_VERIFIED`. |
| D28 · Identity | Pure domain separates origin, classification and intent from owner, per-ring identity, revision and policy. Eligibility allows at most one Memory for an approved FP/SW combination per ring. Source readiness is independent. | `FOUNDATION_DONE`. Target policy and cross-client persistence are `RELEASE_BLOCKED` by G11. Portal execution is `NOT_VERIFIED`. |

The legacy `studioDraft` storage format and adapters retain existing records, including `POLISHING_3Y`, Memory choice, engraving styles and stone IDs. Cert reselection warnings are scoped to the active workspace. A reload still retains the requested IDs and relies on the existing exact server validation. No migration, target API write or release flag is introduced. Existing quote revalidation and price-change confirmation apply to the current checkout contract.

## Service evidence and gates

Backend source inspected at local `main` `c781bd87d51e702e1af482d6898b491a74f9bacb` and local `origin/dev` `b0df136a089654e6c73ee217566ebc9c4eb1f3d6`. These are source snapshots. The [M0 ledger](API_CONTRACT_GAPS.md#contract-matrix) records the inspected Mobile, Jeweler and Deliverer revisions and the missing Portal checkout.

| Gap and owner | Source mapping | Release evidence still required |
|---|---|---|
| G01 · Catalog + Operations | `proto/commerce/v1/catalog.proto:292–310`, `catalog-browse.controller.ts:124–209`, Web `lib/catalog/public-catalog.ts` and `public-ring-estimate.ts`. Validate uses published template/material, numeric standard and target size, package and slot selections. | Approved profile identity and version, size unit/tolerance, material/profile combinations, matching presentation asset and deployment-specific stock validation. |
| G02 · Catalog + Inventory + Commerce | `lib/catalog/public-certified-stones.ts`, `lib/catalog/public-ring-estimate.ts` and `proto/commerce/v1/pricing.proto:26–69`. Stone identity is slot plus option, with exact certificate and `priceVersionId` where applicable. | Resolved group rules, shape/setting/depth and zone conflicts, current inventory allocation, expiry and concurrent hold outcomes. |
| G03 · Catalog + Personalization + Privacy | `lib/catalog/public-catalog.ts:46`, `lib/catalog/studio-engraving.ts`, `proto/personalization/v1/personalization.proto` and the [M0 ledger](API_CONTRACT_GAPS.md#contract-matrix). Existing shopping carries one package enum. | Compatible service and zone capability set, font rules, approved role/consent/authority, source/confirmation revisions and a deployed cross-zone validator. |
| G06 · Commerce Pricing + Inventory | `proto/commerce/v1/pricing.proto:26–69`, Web `server/cart/quoted-ring.ts`, `checkout-review.ts` and `place-order.ts`. Upstream estimate can include a timestamp and price sources. The current public BFF returns a normalized amount and breakdown. | Approved price and stock binding to a versioned configuration, expiry and price-source evidence, plus accepted quote and exact checkout readback. Browser freshness only describes estimate display validity. |
| G11 · Commerce + IAM + Portal + Mobile + Operations | `proto/commerce/v1/cart.proto:117–140`, Web `studio-draft.ts`, `server/cart/place-order.ts` and `server/account/final-confirmation.ts` bind legacy items, actor and order revisions. | Signed policy discriminator, mixed-client and mixed-policy acceptance, Portal verification, legacy order/receipt and entitlement readback and reversible rollout rehearsal. |

### Exact current adapter fixture

This fixture is exercised in `lib/public-ring-estimate.test.mjs` under “the estimator validates the trusted variant first and returns only the scoped VND result.” IDs and amounts are synthetic test evidence. Sizes are numbers in the published ring-size scale. VND is an integer. The public route accepts `templateCode`, `variantId`, `targetSize`, and explicit `personalizationPackage`; `templateId`, stone selections and the existing care choice are optional.

```json
{
  "webRequest": {"templateCode":"BAR_001_SW","variantId":"08aaa02b-2a9e-4aed-8e4f-5be6a5215f3a","targetSize":13,"personalizationPackage":"SOUNDWAVE"},
  "validateRequest": {"templateId":"044cd74f-3d57-46d6-8d6e-08ab9d674b0e","materialId":"e17bf764-1428-4cba-942e-4c21a0064737","standardSize":12,"targetSize":13,"personalizationPackage":"SOUNDWAVE","gemstoneSelections":[]},
  "validateResponse": {"statusCode":200,"data":{"isValid":true,"templateVariantId":"08aaa02b-2a9e-4aed-8e4f-5be6a5215f3a","isResizeAllowed":true}},
  "pricingRequest": {"templateVariantId":"08aaa02b-2a9e-4aed-8e4f-5be6a5215f3a","targetSize":13,"personalizationPackage":"SOUNDWAVE","gemstoneOptionIds":[]},
  "pricingResponse": {"statusCode":200,"data":{"currency":"VND","estimatedTotal":950100,"gemstoneLineItems":[],"breakdown":{"baseBlankPrice":900000,"gemstonesPrice":0,"personalizationFee":50000,"resizeFee":100}}},
  "webResponse": {"currency":"VND","estimatedTotal":950100,"breakdown":{"baseBlankPrice":900000,"personalizationFee":50000,"resizeFee":100}}
}
```

The Web POST `/api/catalog/estimate` delegates to `/catalog/configurations/validate` and `/pricing/estimates`. The local `MF01_MF03_API_SAN_SANG_CHO_FE.md` CATAL-021 example describes HTTP 201 and an optional upstream package. The current Web adapter accepts the success envelope in either status fixture and requires an explicit supported package from its callers. The Web route maps non-JSON to 415, invalid input to 400, rejected selection to 422, malformed/inconsistent upstream responses to 502 and timeout to 504. Existing tests also cover required and optional slots, stale certified price revisions, care-plan pricing and a mismatched authoritative variant. Target profile, multi-service, policy and source fields have no approved request/response and stay within isolated validation fixtures.

### Read-only dev environment evidence

The local public BFF with the configured upstream returned HTTP 200 for this published preset. This request exercised the current quote path without creating a cart or order. Amounts below are exactly as returned by the current environment. This sample establishes adapter connectivity and shape for one configuration.

```json
{"request":{"templateId":"044cd74f-3d57-46d6-8d6e-08ab9d674b0e","templateCode":"BAR_001_SW","variantId":"fdc2800e-9cb4-414c-b1c3-632d12487b27","targetSize":12,"personalizationPackage":"NONE"},"status":200,"response":{"currency":"VND","estimatedTotal":7200,"breakdown":{"baseBlankPrice":7200,"personalizationFee":0,"resizeFee":0}}}
```

## Browser verification

Edge on the local dev server rendered the published Bar preset at 1440 × 900, 390 × 844 and 320 × 844, with no horizontal overflow at the measured widths. The keyboard Buy Now path focused the missing size field. A Text URL remained unresolved without defaulting to NONE. A material change kept an unresolved stone in working intent until explicit removal. A delayed price result could not replace the newer size estimate. A simulated 422 preserved the configuration. The guest SoundWave flow advanced to sign-in and browser Back/Forward restored the configured selection and intended destination under reduced motion.

Before/after PNGs, the contact sheet and the browser log are in the local ignored `coverage/mf01-m1/` directory. The baseline used the initial live response, while the interactive checks used controlled account and estimate responses. Compare the layout and styling with that difference in timing and data in mind. Studio rendered a matched estimate against the published preset with a controlled account and price response, then kept the amount as a previous estimate after the 30-second display window expired. Live authenticated cart writes, order placement, payment and downstream client acceptance were not run.

## Automated checks

| Check | Result |
|---|---|
| Focused Node tests for MF01 configuration, public estimate, Studio draft, preset handoff and guest cart | 63 passed |
| Full `npm test` with Node TypeScript stripping enabled | 618 passed |
| `npx tsc --noEmit` after build route types were regenerated | Passed |
| Scoped ESLint on the changed TypeScript and test files | Passed |
| Production `next build --webpack` | Passed, generated 106 static pages |
| `git diff --check` | Passed |

## Changed files

| Files | Purpose |
|---|---|
| `lib/catalog/mf01-configuration.ts`, `lib/mf01-configuration.test.mjs` | Internal domain, capability validation, legacy adapters and focused scenarios. |
| `lib/catalog/configuration-validation.ts`, `lib/catalog/configuration-estimate.ts`, `lib/catalog/preset-configuration.ts`, `lib/catalog/studio-retail.ts` | Shared legacy-compatible selection review, input identity and amount/line validation. |
| `components/collection/product/product-detail-page.tsx`, `components/collection/product/use-preset-quote.ts`, `components/collection/public-ring-estimate.tsx`, `components/collection/use-catalog-request.ts`, `components/shop/designer/published-ring-designer.tsx`, `components/shop/designer/editorial/studio-review.tsx` | Connect existing PDP and Studio controls to shared review and estimate handling. |
| `AGENTS.md`, `docs/CURRENT_STATE.md`, `docs/mf01/BUSINESS_CONTRACT.md`, `docs/mf01/FLOW_AND_STATE_MATRIX.md`, `docs/mf01/API_CONTRACT_GAPS.md`, `docs/mf01/M1_VERIFICATION.md` | Current authorization, M0 follow-ups, MF02 gate and M1 evidence. |

## Rollback and handoff

Roll back the review/estimate integration and its shared code together to restore the reviewed Web behavior. No data migration or new policy record needs reversal. Recheck existing drafts with saved care, exact certificates, guest NONE and authenticated FP/SW after any rollback. M2 can use the domain primitives and fixtures for planning after separate authorization. Exposing a target feature requires its approved service contract and environment-specific acceptance evidence above.

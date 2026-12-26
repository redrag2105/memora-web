# MF01 customer web integration

Source review on `dev`, using the supplied MF01 customer-web integration brief.

| Phase | Current path | Open work |
| --- | --- | --- |
| 1. Audit | Published Studio enters through `/design/[productId]`, Preset customization through `/design/custom/[productId]`, Original through `/design/new/[designId]`, and saved bag configuration through `/design/edit/[draftId]`. `mf01-configuration.ts` models origin separately from classification. | Verify deployed authority and catalog capabilities before changing eligibility. |
| 2. Studio | Original stores owner-scoped device drafts. Preset uses its separate recovery and cart mutation flow. Preset review checks `needsCustomQuote` before purchases. Original review saves the concept. The Original pending-edit dialog and Preset size-tab protection now use contextual actions. | Classify the complete production workflow once catalog and assessment evidence is available. Preset's published Signature Atelier and temporary gemstone preview keep their own lifecycle. |
| 3. My Designs | Studio entry already lists local Original drafts through `gateway-drafts.tsx`. Preset has local recovery. The Account and Orders routes present separate data. | Add a canonical owner-scoped design list with route and lifecycle links. No unified server list or durable purchased-revision association was verified. |
| 4. Custom Request | `custom-dossier.ts` validates request bindings and history. The QA Dossier demonstrates the lifecycle. | Supply authenticated submit, read/list, revision, assessment and withdrawal contracts. |
| 5. Quotation | Custom Dossier validates the current assessment, quote binding and acceptance. Existing account order quotation belongs to the Orders flow. | Supply current quote retrieval and durable accept/decline for the exact request revision. |
| 6. Commerce | Preset Cart and Checkout have active web entry points. Custom checkout schemas exist separately. | Supply server-owned entitlement, authoritative deposit policy, order placement, payment reconciliation and purchased-design linkage for accepted Custom quotations. |
| 7. Notifications | Account and storefront already have notification surfaces. | Define Custom Request, revision, quotation and order linkage in notification payloads before adding refresh or deep links. |

## Backend authority

`server/custom-dossier.ts` exports `createCustomDossierAdapter()` without a provider. Its public methods return unavailable without that authority. There is no verified production Custom submission, acceptance, entitlement or order placement through this adapter.

The backend must resolve the customer from the authenticated session and authorize each request, list, decision and readback. Submission and revision need the exact owned design head, idempotency key and authoritative persisted request receipt. Assessment and quotes need the request/revision binding, actor-authorized status, validity and supersession evidence. Checkout needs entitlement bound to the accepted quote plus server-calculated totals, receiving information and deposit terms. Order placement and payment need durable order/payment identifiers, the matching entitlement and revision, idempotency and verified reconciliation. The purchased-order link and notifications need authoritative identifiers and owner-scoped readback.

# MF01 business contract

M0 · 2026-12-20 · Web `dev` audited at `fae8f857a67485e29fffaf170bcbe4eea6f7bc3a`. The user-supplied 21 December **Authoritative Business Rule Update — MF01 Design Studio** supersedes conflicting Studio rules in earlier briefs and examples. New-policy behavior elsewhere follows [mainflows/LATEST](../../../mainflows/LATEST/README.md). Use the [14-step matrix](FLOW_AND_STATE_MATRIX.md), [UI guardrails](UI_UX_GUARDRAILS.md), [API evidence and gates](API_CONTRACT_GAPS.md), and [Roadmap V3 phase boundaries](MIGRATION_ROADMAP.md) with it.

## Authority and applicability

C3 supersedes the original pair-only order and shared-source decisions. The approved target allows all eligible drafts in the customer’s intended selection. Each physical ring owns its own personalization records and each service owns its source reference, readiness, confirmation and applicable consent. Checkout does not request source sharing or duplicate content across rings. The Studio workspace limit applies separately.

The current Gateway and Commerce source supports checkout for up to two drafts. Where Commerce requires a mode for two matching biometric packages, the web server derives `SEPARATE` from the signed review. Historical `SHARED` consent and source records retain their existing read paths. Checkout transport is bounded at 24 draft IDs today. Larger orders require verified backend support and a bounded server-owned transport or equivalent contract. [C3 contract evidence](../redesign/ATELIER_FOLIO_C3.md#backend-contract)

| Label | Meaning |
|---|---|
| `APPROVED_TARGET` | Product direction authorized in the M0 brief, the 20 December MF01 tree or Roadmap V3. A target is a requirement for its authorized phase. |
| `ACTIVE_RUNTIME` | Existing checked-in runtime path with identified source and contract or prior verification evidence. This audit did not verify a production deployment or run a new end-to-end session. |
| `LEGACY` | Behavior retained for records written under an earlier policy, including signed snapshots and outstanding obligations. |
| `BLOCKED_BY_CONTRACT` | Approved behavior whose write or activation lacks a verified contract, compatible consumers or rollout evidence. |
| `UNVERIFIED` | Evidence is insufficient to conclude support, behavior or release status. |
| `PRODUCT_DECISION_REQUIRED` | A named product decision remains open. Preserve the documented interim assumption if one exists. |

M0 is the documentation and contract audit phase in Roadmap V3. The MF01 specification in LATEST supplies current product requirements and step order. Current source shows the implemented pre-release behavior. The web has yet to launch or sell any real orders, so the first release has no customer-order migration requirement. Keep the agreed payment terms and authoritative transaction evidence bound to future orders.

## Identity, classification and responsibility

| Concept | Contract |
|---|---|
| Preset and Custom origins | A published Preset stays in its catalog path when the customer keeps the approved body shape. Custom supports `FROM_PRESET` (shape changes based on an immutable published Preset identity, source snapshot and references) and `FROM_SCRATCH` (an independent customer idea). Both share the same shape-generation and configuration architecture. These are product terms. The existing Original local draft uses `CREATE_FROM_SCRATCH` as its persisted value. |
| Product classification | `PRESET` stays within approved combinations. A change beyond approved boundaries requires explicit Custom confirmation and technical assessment. Original Design is `CUSTOM`. |
| Workspace and intent | `CONFIGURE` and `CUSTOMIZE` are UI modes. A customer who selects the shape-refinement branch from a Preset creates a Custom design linked to the source. Exploratory input and supported engraving leave an existing Preset unchanged. |
| Versioned records | Design revision, technical assessment, confirmed engraving version, commercial quote revision, order snapshot and payment attempt have separate identities and histories. |
| Service and access states | Selected services, per-service source status, consent, authentication, ownership, order payment, Memory eligibility/entitlement/activation, access grants and AR readiness are independent. |

Customer owns choices and explicit acceptance. Catalog and Inventory own approved combinations and availability. Jeweler owns technical feasibility and choosing `EXISTING_STOCK` or `NEW_BLANK`. Manager owns commercial quotation and verified supplier cost/lead time. Store Staff capture at the single MEMORA store after verified deposit, order and consent checks. IAM owns verified identity and access. Commerce owns estimates, versions, quote acceptance, checkout, payments and recorded policy. Operations owns receiving constraints and production gates. Experience owns Memory and AR authorization. External workshops are supplier contacts through Manager, with restricted materials and no internal role or access to raw sources.

## Preset and Custom

- `APPROVED_TARGET` Preset purchase starts from Product Detail with Buy Now or Add to Bag. Studio is optional for an eligible published configuration. Validate the **whole combination** of physical variant, size in the correct unit, geometry profile, approved material combination, inventory, stone/slot/group and engraving service/zone. Approved text, FP or SW remains Preset. Geometry preview never defines engineering dimensions. Distinguish unverified capability, explicitly unsupported options, out-of-stock availability, incomplete input and incompatibility. Unknown options cannot sell or trigger conversion. Stock unavailability also leaves classification intact.
- `APPROVED_TARGET` B1 keeps an unmodified, approved Preset on the catalog path without AI generation. Preset shape refinement and an explicit request beyond verified catalog boundaries require Custom confirmation. Preserve the immutable source Preset identity, snapshot and references, its purchase path and compatible selections.
- `APPROVED_TARGET` Both Custom origins use the same specialized shape guide. Extract known shape context from the idea, allow text and references, and ask only missing shape questions. Save catalog and personalization preferences for later. Show the exact consolidated prompt for editing and explicit approval before submission to Meshy. AI generates the body and may preserve continuous-metal cues such as sculpted eyes. Material configuration, gemstone meshes, physical seats, sizing and engraving belong to later steps. A manual brief with a description or reference remains available.
- `APPROVED_TARGET` Allow up to three model generations per Custom session, including the first. Clarification, previous-revision selection, materials, stones, size and engraving consume zero generations. Successful models remain recoverable. The old twelve-revision local history limit has no bearing on the allowance.
- `APPROVED_TARGET` B2 selects a supported database-catalog material independently of B1 in both paths. B3 limits Preset to fixed catalog slots. Adding a stone outside those settings requires explicit conversion to Custom, even in a technically valid region. Custom uses revision-bound placements on eligible surfaces without predetermined holes or fixed catalog anchors. Flag invalid points immediately with a reason and allow repositioning or a compatible alternative. Preserve compatible settings and the original Preset on conversion.
- `APPROVED_TARGET` B4 uses the supported MEMORA size catalog for both paths. Catalog size is distinct from geometric inner diameter. Revalidate affected placements after a physical scale change. B5 shows the published Preset width and thickness. Changing either requires conversion to Custom. Custom skips B5, derives these dimensions from the selected shape and remains subject to technical assessment. Applicable personalization follows configuration. A GLB provides no verified feasibility, dimensions, weight, price or quote.
- `ACTIVE_RUNTIME` M4A.1 demonstrates surface-based preview placement on local development fixtures. The live catalog still uses verified slots and existing commerce validation. The manual brief path remains available. [Foundation and verification](M4A_1_GEOMETRY.md)
- `ACTIVE_RUNTIME` M4A.2 uses the owner-scoped Original draft for prompt confirmation, explicit local shape selection and per-revision options. The development ledger counts any started fixture attempt, including retries, cancellation and simulated failure. This policy has no effect on production billing or catalog eligibility. [Private Atelier implementation](M4A_2_PRIVATE_ATELIER.md)
- `PRODUCT_DECISION_REQUIRED` Production failure and cancellation counting, provider retry behavior, session renewal and authoritative quota accounting still need approval. Placement regions and physical profiles require verified contracts. A local preview allowance and manual brief have no effect on provider billing or formal submission policy.
- `APPROVED_TARGET` Custom moves from request revision to Jeweler assessment to Manager quote to customer acceptance of the **exact unexpired revision** to Direct Checkout. Decline, expiry, inability to manufacture, missing details and revision requests are recoverable outcomes, with no placement until valid acceptance. The submitted revision is immutable. Close the old request and start a new draft and request for a different design before deposit. Quote expiry on an unchanged feasible design can reuse still-valid technical evidence after commercial revalidation. Previously accepted records remain historically readable. Cart stays outside the accepted Custom path.
- `ACTIVE_RUNTIME` Published Preset shopping, estimate/revalidation, owned Preset handoff and device-scoped Original drafts exist. Existing Studio creative proposals and review briefs do not demonstrate a commissioned Custom request, price or AI result. `BLOCKED_BY_CONTRACT` Durable assessment, formal Custom quote acceptance and direct checkout await the contracts in [G05–G06](API_CONTRACT_GAPS.md#contract-matrix).

## Personalization and access

The target selection is an independent collection of service records per physical ring. An explicitly selected empty list means no engraving. Missing, invalid or unknown package data remains unresolved rather than becoming `NONE`. The single `personalizationPackage` enum continues for current writes and legacy reads until an authorized migration. Validate simultaneous services against the same approved zone map, material/profile, gemstones and spacing. Retain desired choices as unresolved intent until explicitly resolved. Explain exclusions without silently removing or substituting selections or resetting confirmations that remain valid. Keep selection, source readiness and entitlement independent.

| Service | MF01 input and state | Confirmation and MF02 |
|---|---|---|
| Text | Actual content, approved font and zone, character and length validation, real preview. Invalid or blank selected text requires correction. | Bind the confirmed preview to exact content, font, zone and design revision. Lock Text at Catalog confirmation or Custom submission. Neither Text nor SW can be edited or submitted again after deposit. |
| SoundWave | Preset and Custom require sign-in and consent. Before adding audio, explain that a successful recording or upload is final. Validate and store the exact source on the owner’s design and ring. Failed input may be retried before binding. | Lock on successful attachment in Studio. Preserve the binding across draft resume, configuration revisions and requotes. No deferral, replacement, re-recording or customer confirmation after deposit. |
| Fingerprint | Approved sample and intended zone in MF01. Real source is `MISSING` until verified on-site intake. No real fingerprint upload or capture in shopping Studio or PDP. | After deposit, authorized Store Staff verify the order and consent and capture at the single MEMORA store. Customers walk in during opening hours even for home delivery. On the web, preview the real derivative, optionally change scale and rotation only within the selected zone, then finalize. No upload, translation, store selector or FP appointment. |

For each selected service bind type, ring/version, zone, validated content or scoped source reference, preview type, source state, confirmation/version (layout revalidation never unlocks SW), and applicable consent version/scope/time. Represent revocation explicitly and hold affected actions. Never relay raw fingerprints, private audio, private text or sensitive attachments through URLs, logs, AI or unauthorized actors. Production consumes the approved derived asset and exact version under role-scoped access. `BLOCKED_BY_CONTRACT` Immutable Studio SoundWave and multi-service writes need validated storage, consent, conflict and handoff semantics.

Guests may browse Collection, PDP and public Gateway, configure published Preset and explore service choices or samples. Private Studio design creation, draft access, protected sources, ordering under personalization access policy and Memory management require account ownership. Eligible non-engraved Preset may check out as guest. Preserve valid selections and user intent across authentication through a safe internal destination and scoped storage. Keep active guest orders and account orders independently owned. A matching contact field never authorizes access or merge.

| Rule | Approved policy and status |
|---|---|
| Guest verification and tracking | `APPROVED_TARGET` Guest purchase is available for non-engraved Presets from Catalog. `ACTIVE_RUNTIME` Checkout verifies an email bound to the guest checkout; the current contact form requires name, phone and email. The M0 audit recorded a phone OTP proposal for checkout and tracking with optional email. Use email unless a separate product decision changes the verification channel. A phone number alone grants no order access. |
| Personalized order login | `APPROVED_TARGET` Account required for Custom, Text, Fingerprint, SoundWave and protected source access. |
| Studio account gate | `APPROVED_TARGET` Private design creation requires account. `ACTIVE_RUNTIME` Original and preset design entry share the verified account gate, including direct preset links. The public catalog and authorized guest cart editing retain their existing scope. Protected reads and mutations enforce actor ownership in server handlers. |

## Per-ring Digital Memory and WebAR

| Technically supported service selection | Eligibility |
|---|---|
| NONE | No |
| Text | No |
| Fingerprint | Yes |
| Soundwave | Yes |
| Text + FP | Yes |
| Text + SW | Yes |
| FP + SW | Yes |
| FP + SW + Text | Yes |

`APPROVED_TARGET` Maximum one Memory per physical ring. Eligibility, applicable benefit selection, persisted entitlement, provisioning, activation, owner access, recipient grants, AR target registration, target readiness and revocation are separate states. Multiple verified targets may resolve to the same authorized Memory if the API supports them. Do not require the customer to pick one service just to create the Memory. `ACTIVE_RUNTIME` Current checkout persists package plus one combined `memoryEnabled` flag and the inspected Experience schema has a unique ring-item link and scalar AR asset key. `UNVERIFIED` Multiple-target release, activation details under new policy and target-to-Memory authorization parity require M7 evidence.

## Checkout, money and handoff

`APPROVED_TARGET` Details → Review & Pay → verified deposit → Complete → MF02. Preset revalidates selected SKU, stones, quote, rights and inventory. Custom checks exact accepted and valid quote/design revisions without a Cart dependency. Display the authoritative total and payable amount, delivery eligibility/fee, receiving method, expected completion/window with appropriate certainty, and the walk-in FP requirement at MEMORA where selected. Official booking belongs downstream. Hold only real, eligible stock under server policy. A proposed new blank has no inventory to reserve or consume. Avoid double-counting material and included fees.

`APPROVED_TARGET` For both paths, apply [MF01 step 13 and MF03](../../../mainflows/LATEST/README.md). Calculate the deposit once per order at 50% of the product total after eligible discounts, rounded up to the next whole đồng if fractional. Exclude delivery and settle the balance after QC. Never infer a payable amount from a local estimate. The payment attempt binds the actor, order, policy, quote, amount, currency and transaction. Only matching authorized backend confirmation changes the customer-visible payment outcome. Pending, cancelled, failed, expired or ambiguous outcomes remain distinct. Preserve idempotency and reconcile late settlement or reload from server evidence. Route returns, animations, client math and preview OTP cannot prove payment.

`ACTIVE_RUNTIME` The pre-release implementation includes a 30% P1, an applicable P2 for some configurations and P3. Keep this as evidence of the current code rather than a migration requirement for sold orders. `BLOCKED_BY_CONTRACT` The first release needs authoritative 50% payment terms, the post-QC balance, compatible consumer behavior and verified receipts. Payment amounts and receipt state come from the backend.

`CONTRACT_BLOCKED` Design Dossier shows the selected design and local review readiness. The typed Custom lifecycle and isolated development fixture bind request, assessment, quotation, checkout entitlement and deposit separately. Official pre-order Custom submission, assessment, quotation, order and payment remain behind B05/B10–B12. [Custom quotation lifecycle](CUSTOM_QUOTATION_LIFECYCLE.md)

`APPROVED_TARGET` MF01 ends at verified deposit. Freeze configuration, revisions, accepted pricing and policy, physical ring IDs and allocation facts, receiving and the FP attendance requirement, service selections, confirmation/source references and authority-scoped metadata. MF02 checks each ring separately. No engraving, Text, SW and Text + SW require no customer action. Only FP awaits capture and one submission per affected ring. No further quotation, payment or Manager design review is a prerequisite for assignment. Missing or invalid locked SW references require recovery of the original binding, never a customer replacement. After verified 50% deposit, valid configuration, service readiness and resolution of blocking issues, Manager assigns the ring. Jeweler checks materials, manufactures from the locked derivatives and performs self-QC. Manager performs Final QC. All rings must pass before MF03.

## Open decisions and activation dependencies

- The Catalog guest path is confirmed. Continue with the current email verification while phone-based verification remains a recorded proposal.
- Commerce and product must confirm mixed-ring eligibility, rounding, due-date/expiry, refunds and inventory rules for the release schedule. IAM must confirm scope and proof lifetime for guest access. Operations must confirm the single-store address, hours, capture availability and ETA terms. Experience must confirm per-ring benefit selection, activation and AR cardinality. Privacy owner must confirm purpose, consent copy, retention and authorized source transfer before early source activation.
- Check the current handoff and the latest explicit user authorization before implementation. Assignments here name accountable roles, not individual approvals or committed delivery dates.

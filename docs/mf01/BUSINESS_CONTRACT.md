# MF01 business contract

M0 · 2026-12-20 · Web `dev` audited at `fae8f857a67485e29fffaf170bcbe4eea6f7bc3a`. This is the source of truth for **new-policy MF01**. Use the [14-step matrix](FLOW_AND_STATE_MATRIX.md), [UI guardrails](UI_UX_GUARDRAILS.md), [API evidence and gates](API_CONTRACT_GAPS.md), and [Roadmap V3 phase boundaries](MIGRATION_ROADMAP.md) with it.

## Authority and applicability

| Label | Meaning |
|---|---|
| `APPROVED_TARGET` | Product direction authorized in the M0 brief, the 20 December MF01 tree or Roadmap V3. A target is a requirement for its authorized phase. |
| `ACTIVE_RUNTIME` | Existing checked-in runtime path with identified source and contract or prior verification evidence. This audit did not verify a production deployment or run a new end-to-end session. |
| `LEGACY` | Behavior retained for records written under an earlier policy, including signed snapshots and outstanding obligations. |
| `BLOCKED_BY_CONTRACT` | Approved behavior whose write or activation lacks a verified contract, compatible consumers or rollout evidence. |
| `UNVERIFIED` | Evidence is insufficient to conclude support, behavior or release status. |
| `PRODUCT_DECISION_REQUIRED` | A named product decision remains open. Preserve the documented interim assumption if one exists. |

The M0 instruction establishes scope and recency. The 20 December MF01 tree supplies the step order. V3 supplies approved clarifications and implementation dependencies. The Studio HTML is a UX simulation. Current source determines what can operate today. The September drafts, checked-in historical flows, earlier Portal export and older implementation reports explain existing and legacy behavior. Apply the policy recorded on an order to that order. Date, route, mode, account, email, package, and apparent checkout amount are insufficient policy discriminators. BE must define a durable, immutable policy identifier and a compatibility rule for preexisting records before activation.

## Identity, classification and responsibility

| Concept | Contract |
|---|---|
| Design origin | `PRESET` means a published source template and retained source snapshot. `ORIGINAL` starts independently and has no catalog source to infer or assign. |
| Product classification | `PRESET` stays within approved combinations. A change beyond approved boundaries requires explicit Custom confirmation and technical assessment. Original Design is `CUSTOM`. |
| Workspace and intent | `CONFIGURE` and `CUSTOMIZE` are UI modes. Intent could be shopping, exploring, proposing or submitting. A mode switch, prompt, creative note or supported engraving alone leaves classification intact. |
| Versioned records | Design revision, technical assessment, confirmed engraving version, commercial quote revision, order snapshot and payment attempt have separate identities and histories. |
| Service and access states | Selected services, per-service source status, consent, authentication, ownership, order payment, Memory eligibility/entitlement/activation, access grants and AR readiness are independent. |

Customer owns choices and explicit acceptance. Catalog and Inventory own approved combinations and availability. Jeweler owns technical feasibility and choosing `EXISTING_STOCK` or `NEW_BLANK`. Manager owns commercial quotation and verified supplier cost/lead time, without redundant technical approval. Store Staff own on-site capture for a supported store after verified deposit, order and consent checks. IAM owns verified identity and access. Commerce owns estimates, versions, quote acceptance, checkout, payments and recorded policy. Operations owns receiving constraints, capture-store capability and production gates. Experience owns Memory and AR authorization. External workshops are supplier contacts through Manager, with restricted materials and no internal role or access to raw sources.

## Preset and Custom

- `APPROVED_TARGET` Preset purchase starts from Product Detail with Buy Now or Add to Bag. Studio is optional for an eligible published configuration. Validate the **whole combination** of physical variant, size in the correct unit, geometry profile, approved material combination, inventory, stone/slot/group and engraving service/zone. Approved text, FP or SW remains Preset. Geometry preview never defines engineering dimensions. Distinguish unverified capability, explicitly unsupported options, out-of-stock availability, incomplete input and incompatibility. Unknown options cannot sell or trigger conversion. Stock unavailability also leaves classification intact.
- `APPROVED_TARGET` A request beyond catalog limits is a Custom candidate. Explain the exact boundary crossed and obtain explicit confirmation. Retain the original Preset snapshot and independent purchase path, and carry compatible values into the Custom revision. Examples include unsupported size, unapproved geometry, extra/off-slot stone, unapproved engraving area or unsupported material combination. Do not silently discard incompatible selections.
- `APPROVED_TARGET` Original starts with a structured brief. Guide missing motif, style, material, color, stones, size, dimensions and personalization/engraving intentions. References and AI previews are optional. Mark inferred dimensions as estimated. The customer can submit a suitable description or references without AI. A generated GLB verifies neither feasibility, weight nor final price.
- `APPROVED_TARGET` AI creates bare ring shape only. It may leave meaningful cues for intended stone locations, such as sculpted eyes. The customer configures material, size, gemstones, manual placement and engraving afterward. Generated geometry carries no stones, prongs, drilled holes or manufactured seats. Manual custom placements bind to an exact geometry revision and require technical assessment. An off-slot placement requires explicit Custom confirmation before inclusion in a request.
- `ACTIVE_RUNTIME` M4A.1 demonstrates surface-based preview placement on local development fixtures. The live catalog still uses verified slots and existing commerce validation. The manual brief path remains available. [Foundation and verification](M4A_1_GEOMETRY.md)
- `APPROVED_TARGET` Custom moves from request revision to Jeweler assessment to Manager quote to customer acceptance of the **exact unexpired revision** to Direct Checkout. Decline, expiry, inability to manufacture, missing details and revision requests are recoverable outcomes, with no placement until valid acceptance. A material change requires a new design revision and invalidates the affected assessment and quote acceptance. Quote expiry on an unchanged feasible design can reuse still-valid technical evidence after commercial revalidation. Previously accepted records remain historically readable. Cart stays outside the accepted Custom path.
- `ACTIVE_RUNTIME` Published Preset shopping, estimate/revalidation, owned Preset handoff and device-scoped Original drafts exist. Existing Studio creative proposals and review briefs do not demonstrate a commissioned Custom request, price or AI result. `BLOCKED_BY_CONTRACT` Durable assessment, formal Custom quote acceptance and direct checkout await the contracts in [G05–G06](API_CONTRACT_GAPS.md#contract-matrix).

## Personalization and access

The target selection is an independent collection of service records per physical ring. An explicitly selected empty list means no engraving. Missing, invalid or unknown package data remains unresolved rather than becoming `NONE`. The single `personalizationPackage` enum continues for current writes and legacy reads until an authorized migration. Validate simultaneous services against the same approved zone map, material/profile, gemstones and spacing. Retain desired choices as unresolved intent until explicitly resolved. Explain exclusions without silently removing or substituting selections or resetting confirmations that remain valid. Keep selection, source readiness and entitlement independent.

| Service | MF01 input and state | Confirmation and MF02 |
|---|---|---|
| Text | Actual content, approved font and zone, character and length validation, real preview. Invalid or blank selected text requires correction. | Bind the confirmed preview to exact content, font, zone and design revision. Reuse unchanged confirmed text after deposit. |
| Soundwave | Sample artwork for deferred input (`MISSING`) or consent-scoped early capture where supported. Distinguish `INVALID`, `PROCESSING` and real `PENDING_CONFIRMATION`. | Confirm the exact processed preview and source binding. Recovery may retry or explicitly defer. Unchanged confirmed content is reused. Processing, preview and a sample do not equal confirmation. |
| Fingerprint | Approved sample and intended zone in MF01. Real source is `MISSING` until verified on-site intake. No real fingerprint upload or capture in shopping Studio or PDP. | After deposit, authorized Store Staff verify the order and consent, then capture at an FP-capable store. Store selection is independent of shipping or pickup. Customers walk in during opening hours. No FP appointment. |

For each selected service bind type, ring/version, zone, validated content or scoped source reference, preview type, source state, confirmation/version (effective change invalidates that service), and applicable consent version/scope/time. Represent revocation explicitly and hold affected actions. Never relay raw fingerprints, private audio, private text or sensitive attachments through URLs, logs, AI or unauthorized actors. Production consumes the approved derived asset and exact version under role-scoped access. `BLOCKED_BY_CONTRACT` Early Soundwave and multi-service writes need validated storage, consent, conflict and handoff semantics.

Guests may browse Collection, PDP and public Gateway, configure published Preset and explore service choices or samples. Private Studio design creation, draft access, protected sources, ordering under personalization access policy and Memory management require account ownership. Eligible non-engraved Preset may check out as guest. Preserve valid selections and user intent across authentication through a safe internal destination and scoped storage. Keep active guest orders and account orders independently owned. A matching contact field never authorizes access or merge.

| Rule | Approved policy and status |
|---|---|
| Guest verification and tracking | `APPROVED_TARGET` Phone required, phone OTP verification and verified-phone guest tracking, email optional. Phone alone grants no access. `ACTIVE_RUNTIME` Checkout uses verified email bound to guest checkout; contact name, phone and email remain required. `BLOCKED_BY_CONTRACT` Phone proof, tracking, recovery and legacy coexistence. The development SMS preview provides no production proof. |
| Personalized order login | `APPROVED_TARGET` Account for FP/SW and protected source access. `PRODUCT_DECISION_REQUIRED` V3 assumes login for Text-only. Keep this assumption in planning. It has no standalone product confirmation or current Text purchase route. |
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

`APPROVED_TARGET` Details → Review & Pay → verified deposit → Complete → MF02. Preset revalidates selected SKU, stones, quote, rights and inventory. Custom checks exact accepted and valid quote/design revisions without a Cart dependency. Display the authoritative total and payable amount, delivery eligibility/fee, receiving method, expected completion/window with appropriate certainty, and independent FP capture store where selected. Official booking belongs downstream. Hold only real, eligible stock under server policy. A proposed new blank has no inventory to reserve or consume. Avoid double-counting material and included fees.

`APPROVED_TARGET` Deposit is 50% of the confirmed total and the remaining amount is collected after QC. The payment attempt binds the actor, order, policy, quote, amount, currency and transaction. Only matching authorized backend confirmation changes the customer-visible payment outcome. Pending, cancelled, failed, expired or ambiguous outcomes remain distinct. Preserve idempotency and reconcile late settlement or reload from server evidence. Route returns, animations, client math and preview OTP cannot prove payment.

`ACTIVE_RUNTIME` Existing estimates and backend P1 allocation use 30%. Current all-NONE skips P2 after accepted Final Quote. Personalized legacy orders may have P2 toward the 70% milestone and later P3 under recorded terms. `LEGACY` Preserve exact order policy, dates, historical quotes, prior credits, receipts, open payment attempts and remaining obligations. `BLOCKED_BY_CONTRACT` 50% activation awaits authoritative payment terms, history-compatible release across Web/Portal/Mobile and verified receipts. No client conversion or rewrite.

`APPROVED_TARGET` MF01 ends at verified deposit. Freeze configuration, revisions, accepted pricing and policy, physical ring IDs and allocation facts, receiving and FP store, service selections, confirmation/source references and authority-scoped metadata. MF02 can continue incomplete sources or previews after deposit. Production assignment/lock requires verified deposit, completed required source confirmations, valid allocated materials, no unresolved issue and controlled Manager authorization. Jeweler performs self-QC, then Manager records QC. Reuse valid evidence and omit repeat technical assessment if the design revision is unchanged. Physical configuration locks by default after deposit. Document exceptional request, approval, revision history, technical/quote revalidation and payment difference without rewriting prior snapshots.

## Open decisions and activation dependencies

- Product Owner retains the V3 Text-only account assumption until explicitly deciding otherwise. MF01 target choices already approved do not reopen because an API is pending.
- Commerce and product must confirm policy versioning, mixed-ring eligibility, rounding, due-date/expiry, refunds and inventory rules for the new schedule. IAM must confirm verified-phone recovery/transition, email optional semantics and proof lifetime. Operations must confirm FP-capable store discoverability and ETA terms. Experience must confirm per-ring benefit selection, activation and AR cardinality. Privacy owner must confirm purpose, consent copy, retention and authorized source transfer before early source activation.
- Check the current handoff and the latest explicit user authorization before implementation. Assignments here name accountable roles, not individual approvals or committed delivery dates.

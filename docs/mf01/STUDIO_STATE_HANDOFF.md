# Studio checkpoint and transaction handoff

**Current target.** Only Custom can save a draft. Preset offers no autosave or draft save. Revision editing takes place in Studio on the same blank. The Studio team owns the Preset exit warning.

See [Shopping workspace](SHOPPING_WORKSPACE.md) for the customer states. Earlier implementation evidence is historical.

## What runs today

- Protected Original, Preset and custom reference routes use CustomDesignAccess. useStudioOwner checks the current session on mount and invalidation. Login and permission checks still run before showing private work. Loading copy describes the requested page.
- original-design-workspace owns the Original brief, generation attempts, selected geometry and configuration. published-ring-designer owns Preset and cart edit workspaces. private-shape-workbench and the pending edit guard own tentative placements. Pending candidates are never silently promoted on navigation or serialized as committed choices.
- studio-checkpoint, original-design-draft and use-studio-recovery separate content comparison from workspace serialization. Step, camera and review bookkeeping do not count as a design edit. A committed change can be backed up after 800 ms or on a lifecycle event. The recovery record uses sessionStorage scoped by owner and design or Preset context, with the saved timestamp as its base. It expires with the existing seven-day lifetime or the tab session, whichever comes first. Browser session restore and duplicated tabs may retain session storage. Recovery is best effort, not guaranteed after a crash or closing the tab.
- Save draft and Save and leave use the existing localStorage codecs, compare the observed raw record and verify the readback. Saving stays in Studio unless a destination was confirmed. A restored newer working version remains dirty. Discard clears the current tab's backup, preserving the saved draft and cart. Other tabs receive storage events. Storage comparison cannot provide atomic cross-device writes. A conflict requires reopening the current saved version. No automatic merge.
- Existing device draft formats can contain private text. Storage is scoped by key, not encrypted against same-origin scripts. No new raw sound or biometric storage. Local files and unconfirmed editor choices may require re-entry. Removing a reference from working content retains files used by a saved version or generation attempt. Local attempt tracking survives discard for that design ID, not storage clearance or a new ID.
- studio-save and studio-pending-edit separate exit decisions from pending placement resolution. Native unload prompts depend on browser support. The browser controls their copy. studio-review and published-ring-designer separate saving from checkout and check the selected version before confirming a transaction. An unknown cart result requires reconciliation.

## Latest source changes

The last source-only pass added Ctrl/Cmd+S, offline status, restoration from the design menu, clean-step recovery, recovery for a new Preset ID and targeted Review guidance. These changes have not been run through browser or automated checks. Restore requires a matching saved version and excludes unresolved edits and active transactions. Duplication and deletion remain in My Designs with their existing eligibility checks.

## Integration required

Review can now receive a prepared request from the Original or Preset workspace. Use `prepareStudioQuote` with the authorized command for the current design head, the workspace's pending-edit guard, and its navigation callback. Reuse the command's idempotency key when repeating the same submission. The same-origin `POST /api/account/custom-requests` checks the session and uses the existing Custom Dossier adapter. It returns 503 until a real authority is installed. The workspace must receive durable head and source bindings from that integration before enabling submission.

An authority can return `{ receipt, trackingOrderId }`. Supply the optional order UUID only when the backend has linked the accepted request to a tracking record visible to this account in the existing Order Detail. Review hands the confirmed `/orders/{trackingOrderId}` path to its navigation callback. A receipt without a tracking record stays in Review with an acknowledgement. A quote request alone does not create a purchase order.

These are required semantics for integration, not deployed endpoint claims.

| Priority | Operation and request | Required result and fallback |
| --- | --- | --- |
| P0 | Custom submission requires authenticated owner, exact design head, origin and template lineage, verified geometry, applied configuration, source and consent references, expected version and idempotency UUID. | Atomically lock the validated version and return a matching request ID, request revision, binding, design snapshot and submitted time. Reject stale or locked versions. No live submission adapter was found. Keep Request a quote disabled with a reason and allow device save. |
| P0 | Catalog cart add or update requires published variant, authoritative price version, exact ring configuration, authorized sources, expected cart revision for updates and per-operation idempotency. | Require matching item ID and revision. Replay the same receipt on identical retries, reject a reused key with changed content. Resolve timeouts by key or cart read before retry. Existing cart client remains in place. End-to-end locking and replay need server verification. |
| P0 | Verify real SoundWave asset, ownership, consent version and Text artwork before submission. Verify immutable item and allowed operation at every post-deposit write. | Return authorized asset IDs, processing status and validation reasons. Keep incomplete designs editable as drafts. Existing after-deposit source planning cannot certify SW or Text. Only fingerprint uses store capture after deposit with fixed placement. No change to per-item MF02 QC, payment or fulfillment. |
| P1 | Draft create/update requires owner from session, stable design ID, source, expected version, canonical snapshot, client mutation ID and content digest. Recovery needs its own tab/session sequence, base version, expiry and tombstone. | Return persisted ID, version, digest and timestamp. Compare before acknowledging. Reject stale, deleted or locked records. Reauthenticate on 401, deny foreign access on 403, resolve 409/412 conflicts, surface field errors on 422. Local saves do not promise cloud sync or automatic reconnect. |
| P1 | Generation and thumbnail jobs need owner, design and geometry IDs, version, source digest and request key. | Return durable job ID, attempt balance, status and matching artifact. Resume by ID. Ignore stale completions. No guarantee of server quota reconciliation or cross-device thumbnail freshness. |

Studio edits one ring at a time. Select an authorized uploaded resource without reuploading it and preserve each ring’s consent and locks. Buy now checks out one ring. Only Shopping Bag supports multiple selections. Save Custom to My Designs or request pricing. Jeweler assesses feasibility internally. A quoted Custom stays in My Designs until the customer chooses Buy now or Add to cart. My Designs shows Quote details and Revise in Studio. Review quote in the Bag is read-only. Selection for Checkout expresses agreement. There is no separate acceptance or rejection step. Combine valid quoted Custom and Preset lines in one checkout. See [shopping states](SHOPPING_WORKSPACE.md) for the target. Earlier multi-ring workspace and single-quote redirects describe historical implementations.

## Acceptance evidence

Edge checks used an isolated QA session, seeded sample geometry and reduced motion with protected mutations blocked. These are local UI checks. The public Preset page opened, but catalog availability was unverified. No live order or quote was submitted.

| Cases | Evidence and remaining checks |
| --- | --- |
| A01, A04, A06–A08, A20–A21 | Edge observed clean blank exit, discard and reopen, keeping edits, saving and leaving, reverting to clean, recovery of B over A, then discarding B without revival. |
| A03, A05, A11, A28 | Partial Edge coverage of Keep editing, in-place save, navigating to size and Review, and the disabled Custom action with material and size alone. Fresh incomplete explicit save, every tab and live Preset purchase remain unverified. |
| A23, A37 | Edge verified stale save refusal and safe discard across two tabs. Unit tests cover stale base and deletion invalidation. Device conflicts, live deletion and server locks remain unverified. |
| A02, A09–A10, A12–A19, A33–A34, A36 | Source review only for full journeys. Verify camera-only exit, delayed or failed saves, placement resolution, conversion, compatibility, unload, keyboard and motion on devices. |
| A22, A24–A27, A29–A32, A35, A38 | Not verified end to end. Need offline/reconnect, job, asset, owner change, lock, thumbnail, transaction replay, production routing and post-deposit integration checks. |

Focused Node suite passed 54 tests across checkpoint, draft, shape, readiness, engraving, gemstone, generation, finalization and Review pricing modules. This count does not represent 54 browser journeys.

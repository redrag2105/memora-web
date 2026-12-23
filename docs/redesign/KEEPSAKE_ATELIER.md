# Keepsake Atelier

## DM0 · Source audit

Local `dev` and fetched `origin/dev` initially matched `a50e74c1456e32a9fe098c0bea8b045c54f33e3c`. The active branch advanced to `6cab1b42e50d82a4ef1a6cf94c4d6502142b34cf` during implementation. Concurrent storefront changes remain in the worktree. The workspace copy of `mainflows/LATEST` is absent. The audit uses the checked-in MF01 business contract, flow matrix, guardrails, API gaps, runtime decisions and `TEMPLATE.md`. HTML V2 supplies the album composition. The written brief governs the Studio invitation and one-letter envelope selection.

| Capability | Source and decision |
| --- | --- |
| Template availability | `/api/account/memory/templates` forwards the Gateway catalog and validates template receipts. The bundled Memory Kit has 14 layouts. Bundled work absent from the current Gateway list can be inspected locally as a preview. |
| Eligibility | Published Studio persists the ring-level `memoryEnabled` option for eligible catalog Fingerprint or SoundWave packages. Original Design documents target eligibility for FP/SW combinations and has no commercial entitlement writer. |
| Order authorization | Card identity, exact ring item, order and verified P1 evidence are checked by the account BFF. ACTIVE and legacy cards retain their existing policy and card-level restrictions. |
| Poster writes | Existing poster endpoint checks the current card, proof expiry, template version, baseline contents revision and write readback. It persists supported field and slot changes. |
| Photos | Reuse the existing MIME-byte validator, 8 MiB limit, slot geometry, masks, crop transformation, scoped asset reads and private upload flow. |
| Signature | Current Gateway mapping provides one processed Fingerprint or SoundWave and one `signatureVisible` value. The renderer uses the authored template signature box. No purchase or source edits belong in this editor. |
| Envelope | Five locally registered full-artboard layer sets. Manifest owns flap hinge, seal and letter geometry. Existing drawer timeline already handles pocket occlusion and portrait presentation. No published envelope write field exists. |
| Pre-deposit handoff | Commerce sends a per-ring inclusion flag. No pre-deposit Memory source ID, migration receipt or exact draft-to-ring association is published. Local drafts and Order Detail must stay independent until this is available. |
| Sharing and WebAR | Owner activation, recipient grants, signed media scopes, PIN and scan have separate existing entry points. An editor preview cannot perform those actions. |

## Implementation sequence

1. DM1 adds an explicit, optional invitation beside the active Studio ring's existing inclusion control. Preserve the mounted configuration and viewer. Scope device drafts to owner, workspace and ring. Label local saves and transfer limits in the relevant interface.
2. DM2 reuses the authored poster, template transport, edit permissions, photo checks and masked crop renderer within the shared four-step album.
3. DM3 exposes awaiting-source state and supported visibility. Keep unpublished multiple-instance, Text and independent server visibility contracts gated.
4. DM4 uses one live letter and five layered envelope choices. Keep an explicit choice when switching templates.
5. DM5 reuses the manifest-driven opening with compact controls, cancellation and reduced motion.
6. DM6 preserves authoritative Order Detail routing and confirmed-deposit checks. Document the missing association and test that local data cannot attach to another ring.

## Checkpoints

| Phase | Implementation, reuse and verification |
| --- | --- |
| DM1 | `published-ring-designer.tsx`, `public-ring-estimate.tsx`, `published-options.tsx` and `digital-memory-benefit.tsx` add timing to the existing published Personalization controls. `original-design-workspace.tsx` and `private-shape-workbench.tsx` keep the active revision mounted and give eligible concepts a device preview. `studio-keepsake.tsx`, `studio-draft.ts`, `studio-workspace-data.ts` and `studio-memory-draft.ts` bind saves to the signed-in account scope and one exact local design. No artwork enters the Studio workspace JSON. Original Studio production entitlement is pending. |
| DM2 | `account-memory-cards.tsx`, `keepsake-atelier.tsx`, `memory-editor.module.css`, `memory-template-picker.tsx`, `memory-poster-editor.tsx` and `memory-poster.tsx` share the four steps, template gallery and editor. The previous gallery modal was replaced by the album spread. Both sources reuse the existing authored poster, typed fields and masked crop transform. Crop edits have Reset, Cancel and Apply. Studio saves incomplete letters on this device, while Order Detail uses its existing proof and revision. |
| DM3 | `memory-poster-editor.tsx` exposes the existing per-card visibility value independently from physical design. The Memory templates BFF retains an explicit hidden choice when switching letters. Original Studio stores local preferences by stable individual layout ID where present. Gateway returns a single FP/SW artwork. The Order editor can show its pending state or render its authorized source. Persisted instance-level visibility, Text engraving and multiple order signatures remain blocked. The current single-signature box requires authored multiple-signature layouts before release. |
| DM4 | `keepsake-atelier.tsx`, `envelope-registry.ts`, `envelope-scene.tsx` and the shared discovery drawer reuse five real envelope styles and one thumbnail renderer. One current letter sits beside the selected envelope. The chooser applies immediately, keeps manual selection for the editor session and stores it in a device draft when saved. The Order preview labels envelope choice as preview-only. |
| DM5 | `digital-memory-motion.ts` and `keepsake-atelier.tsx` reuse the manifest hinge, pocket occlusion and portrait presentation. The click score supports close, replay and skip with interruption cleanup. Preview emits no purchase, activation or publication request. |
| DM6 | `account-order-overview.tsx`, `account-orders.ts` and the existing Orders BFF keep exact ring and card identities. Where the ring detail explicitly reports a template, Order Detail can label the card as a design to continue. The card editor still checks lock, ownership and deposit through the existing BFF. Server draft transfer is pending an authoritative association and receipt. A local draft never becomes an order draft automatically. |

Device drafts expire after seven days. They are intentionally scoped to the owning account, local design and current browser. Media files stay in IndexedDB with the device draft and uploads still require the authorized owner route after deposit. Changing the thumbnail or playing the opening does not change what has been shared.

# MF01 customer web completion audit

Baseline `35e5482` on `dev`. This change covers Customer Web Studio, the My Designs device library, and Review routing. The adjacent `mainflows/LATEST` checkout was unavailable. The web repository’s [business contract](BUSINESS_CONTRACT.md), [state matrix](FLOW_AND_STATE_MATRIX.md), [API gaps](API_CONTRACT_GAPS.md), and [previous integration audit](CUSTOMER_WEB_INTEGRATION_AUDIT.md) governed the audit.

## Source findings and implementation

- Original used one pending-edit dialog for surface edits. Preset had separate size, stone and engraving paths. Save draft could bypass all three, and typed size existed only in a ref excluded from the route guard. Both use the same pending-edit dialog and continuation. It resolves the latest editor commit, then resumes the original intent once after the dialog exits. Preset saves the post-commit workspace. Its catalog size editor still validates the actual variant.
- A gemstone editor can be open without a change. Preset registers only a changed slot selection or renewed certificate, and uses the existing slot, catalog and 3D preview checks to determine whether it can apply. Original placement retains its geometry, conflict, ownership and revision checks.
- Edited Original idea text participates in the guard. Preset prompt text and notes already live in the local draft and autosave with the workspace. Adding a direction to the brief remains explicit. Generation limits, confirmed shape selection and provider gates remain in the current shape session.
- **Historical implementation before 29 December.** The Signature Atelier distinguishes service preference, uncommitted text, and temporary preview. Preset stores optional hand and finger preferences and a deferred SoundWave choice in its existing device schema. Preview recordings stay in the tab. Production authorization, consent, verified Deposit 1 capture and upload still use the existing Order Detail paths. Catalog checkout payloads do not consume preview metadata.
- My Designs uses existing owner-scoped Original and Preset records. It opens a specific local record, including Preset records under older recovery keys. Customers can start a separate Preset draft even on the same template. Account sign-in and Studio return URLs retain the specific Preset design reference. Viewing opens an immutable-on-screen summary, and confirmed deletion targets one saved version. The existing draft retention window applies. Local drafts do not synchronize across devices. Legacy bag-item editing uses its separate existing Cart record.
- Both customer account navigation and the Studio menu link to `/account/designs`. The Studio gateway also links to it. The listing reads storage on mount, focus, history restoration and cross-tab changes. Existing cart mutations and receipt-based badge refresh stay in the shared cart cache.

## Review

| Configuration | Primary | Secondary | Authority |
| --- | --- | --- | --- |
| Complete catalog Preset, current estimate and eligible combination | Add to bag | Checkout | Existing estimate, stock and purchase checks apply. Signature purchases still require sign-in. |
| Preset with an applied out-of-catalog request or Text for jeweler review, or Original with a selected preview, metal and supported size | Request a quote, unavailable | Save design | Saved on this device. No standard cart or checkout path. |
| Missing required choices, invalid configuration or an unavailable catalog estimate | Continue editing or contextual recovery | Save draft | The affected setting or estimate explains the blocker. Existing bag reconciliation remains available where required. |
| Existing bag-item edit or confirmed bag receipt | Existing save/checkout controls | Existing bag recovery | Existing cart ownership, revision and receipt checks apply. |

The catalog classification remains separate from stock, ownership and estimate availability. Unsupported catalog combinations cannot purchase. A Preset departure from its approved shape still requires the existing explicit design-brief path. Authoritative Text and combined engraving compatibility are catalog and personalization contract gaps.

## Custom lifecycle and production boundaries

Only local Draft → ready-for-assessment preview → save/reopen/delete is customer-accessible. The no-provider production adapter in `server/custom-dossier.ts` disables the remaining transitions. My Designs shows an unavailable state under Quotation requests and Quoted. The development dossier fixture is still isolated.

| Customer state or transition | Required evidence or missing contract |
| --- | --- |
| Requested / under review | Owner-scoped create, read and list. The request must bind an immutable design, geometry and configuration revision. No real request ID or role assignment exists in this flow today. |
| Revision required / resubmit | Technical assessment and supported resubmission. Preserve the previous request snapshot, revision history and previous quotes. Revalidate affected approvals against the new revision. |
| Quotation available / declined / expired | Manager-issued version, amount, expiry, decline and renewal. The existing post-order Final Quote flow has a different contract. |
| Accepted / awaiting Deposit 1 | Exact current quote acceptance and Direct Checkout entitlement, bound to the owner, receiving and payment policy. Custom designs never use standard Cart checkout. |
| Payment processing / failed / cancelled / unknown | Authoritative attempt state and idempotent reconciliation. Retry and payment amounts depend on the verified service and recorded policy. |
| Deposit confirmed / converted | A verified receipt for the matching order and attempt, plus an authorized order destination and historical design reference. Expose View order only with that evidence. Production locks and personalization entitlements remain backend-owned. |
| Design list, quote and payment refresh | Fetch owner-scoped status and reconcile affected list, detail and order caches after confirmed mutations. No production source or verified update contract is connected for these records. |

Other open dependencies are Preset-derived geometry generation and eligible surface regions, production Text and combined engraving, and authoritative draft-to-order Memory association. Existing orders, deposits, consent, Memory and guest checkout retain their current routes and policies.

## Owner verification

- In Preset, enter 18 over confirmed size 16 and click Save draft. Keep editing preserves 18 in the field. Apply saves 18 and remains in Studio. Enter an unsupported size and confirm that there is no Apply button, then discard and verify 18 remains. Repeat with a ruler step, another ring, the Back arrow and new design.
- In either Studio, verify gemstone candidate cancel/apply, protected or unsupported engraving, the final SW warning before attachment, retry before success, rejection of SW replacement and deferral, sample FP and post-capture scale/rotation only, and browser unload. The viewer and working candidate stay in place when continuing to edit.
- Create two Preset drafts for one template. Reopen each from My Designs, confirm the exact settings and independently delete one. Confirm an account switch hides the other account’s drafts. Review a local snapshot and return to the same list position.
- Review an eligible catalog ring and an Original or a modified Preset. Verify the correct CTA order and that no unsupported request, price, order or payment success is displayed.

## Verification in this audit

- 59 focused domain tests passed under Node 22 with `--experimental-strip-types`. Coverage includes storage and ownership, existing placement and revision logic, handoff URL validation, custom dossier contracts and reviewed pricing. The initial invocation without that Node flag could not load TypeScript modules.
- Local browser checks passed for My Designs at 1440, 390 and 320 px. The checks covered exact Preset links, read-only detail and focus return, quotation availability, deletion and account isolation. Original size 16 → 18 passed with Keep editing, Apply and invalid-input discard. A separate Preset run used the current published size range, isolated account and catalog responses, and reduced motion. Size 12 → 11 persisted to the exact draft and survived reload. Discarding an invalid input retained 11. The live gemstone catalog request was unavailable during verification.
- Full TypeScript validation still reports the existing errors in `components/account/account-consultation.tsx:457` and `lib/guest-session-client.ts:32`. Protected source upload, production quotation, live checkout and payment remain unverified in this audit.

## Changed files

- My Designs and navigation: `app/(marketing)/account/designs/page.tsx`, `app/(marketing)/account/designs/loading.tsx`, `components/account/my-designs.tsx`, `components/account/my-designs-loading.tsx`, `components/account/profile/account-workspace-shell.tsx`, `components/shop/designer/atelier-shell.tsx`, `components/shop/designer/studio-gate/gateway-drafts.tsx`, `components/ui/storefront-route-loading.tsx`, `lib/ui/profile-destinations.ts`.
- Pending edits and Review: `components/shop/designer/editorial/studio-pending-edit.tsx`, `components/shop/designer/editorial/studio-review.tsx`, `components/shop/designer/original-design-workspace.tsx`, `components/shop/designer/published-ring-designer.tsx`, `components/shop/designer/private-shape-workbench.tsx`, `components/shop/designer/original-ring-size.tsx`, `components/shop/designer/original-signature-atelier.tsx`, `components/collection/public-ring-estimate.tsx`, `components/collection/product/signature-atelier.tsx`, `components/collection/product/use-signature-atelier.ts`.
- Storage and exact resume: `app/(marketing)/design/[productId]/page.tsx`, `components/shop/designer/use-studio-recovery.ts`, `lib/account-destination.ts`, `lib/catalog/original-design-draft.ts`, `lib/catalog/original-shape-session.ts`, `lib/catalog/preset-studio-handoff.ts`, `lib/catalog/studio-draft.ts`, `lib/catalog/studio-retail.ts`.
- Verification and handoff: `lib/studio-draft.test.mjs`, `docs/CURRENT_STATE.md`, `docs/mf01/CUSTOMER_WEB_COMPLETION_AUDIT.md`.

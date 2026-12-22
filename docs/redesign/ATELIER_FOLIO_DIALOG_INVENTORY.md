# Atelier Folio dialog inventory

AF4 source audit of `app/`, `components/` and `lib/`. The search included Radix Dialog, AlertDialog and Sheet consumers, native dialogs, custom `aria-modal` surfaces, portal mounts and browser alerts. This records migration status from the worktree. Individual production modal interactions require their own fixtures.

| Area | Dialog or surface | Source | Status |
| --- | --- | --- | --- |
| Development | Expanded bill | `app/demo/atelier-folio/preview.tsx`, `components/ui/folio-dialogs.tsx` | Folio foundation preview |
| Development | Formal acknowledgement, routine confirmation, destructive confirmation, operational form | Same | Folio foundation preview |
| Development | Customer and luminous appearance compatibility samples | `app/demo/atelier-folio/preview.tsx` | Existing primitives in preview |
| Cart | Share design, remove/replace design confirmation, selected-ring removal | `components/cart/cart-controls.tsx` | Legacy |
| Cart | Remove a ring | `app/(marketing)/cart/page.tsx` | Legacy |
| Design codes | Revoke design/share code | `components/cart/design-code-actions.tsx` | Legacy |
| Claims | Request cancellation | `components/account/account-claim-cancellation.tsx` | Legacy |
| Orders | Pre-production cancellation | `components/account/pre-production-cancellation.tsx` | Legacy |
| Orders | Decline quote | `components/account/account-order-quote.tsx` | Legacy |
| Orders | Revise/discard draft, submission acknowledgement | `components/account/account-design-review.tsx` | Legacy |
| Orders | Leave unsaved order-ring edits | `components/account/orders/ring-folio.tsx` | Legacy |
| Orders | Leave unsaved personalization edits | `components/orders/personalization-workspace.tsx` | Legacy |
| Consent | Personalization consent | `components/account/account-consent-acceptance.tsx` | Legacy, required acknowledgement |
| Shared | Generic leave-unsaved confirmation | `components/shared/unsaved-changes-dialog.tsx` | Legacy |
| Account | Remove ring draft | `components/account/account-ring-draft.tsx` | Legacy |
| Account | Discard profile changes, security actions | `components/account/profile/account-workspace.tsx`, `account-security.tsx` | Legacy |
| Account | Notification inbox | `components/shared/notification-inbox.tsx` | Legacy |
| Consultation | Guest transfer confirmation | `components/account/guest-consultation-transfer.tsx` | Legacy |
| Consultation | Embedded/expanded chat | `components/account/consultation-launcher.tsx` | Protected, dedicated layout |
| Checkout and Orders | PayOS transfer and QR details | `components/account/pay-os-transfer-panel.tsx` | Protected payment utility |
| Product | Preset shopping advice | `components/collection/product/preset-shopping-services.tsx` | Legacy |
| Product | Fullscreen media | `components/collection/product/preset-product-media.tsx` | Protected media |
| Product | On-hand/on-model fitting toolbar portal | `components/collection/product/on-hand-stage.tsx` | Protected fitting, nonmodal portal |
| Product | Personalization options | `components/collection/product/personalization-section.tsx` | Protected selection layout |
| Product | Memory discovery drawer | `components/collection/product/memory-discovery-drawer.tsx` | Protected media drawer |
| Memory | Leave poster editing, reload conflicting poster | `components/account/account-memory-cards.tsx`, `memory-poster-editor.tsx` | Legacy |
| Memory | Template picker | `components/account/memory-template-picker.tsx` | Protected selection layout |
| Memory | AR scanner | `components/account/memory-ar-scanner.tsx` | Protected scanner |
| Studio | Add-ring picker, components menu | `components/shop/designer/add-ring-picker.tsx`, `components-menu.tsx` | Protected custom selection |
| Studio | Cart synchronization, design code | `components/shop/designer/cart-sync-dialog.tsx`, `design-code-modal.tsx` | Legacy custom modals, independently scoped |
| Studio | Drawer chrome | `components/shop/designer/atelier-shell.tsx` | Protected shared Studio composition |
| Studio | Attachment preview, Creative Space reference preview, benefit preview | `components/shop/designer/atelier-attachments.tsx`, `atelier-creative.tsx`, `studio-benefit-preview.tsx` | Protected media |
| Studio | Original brief, edit idea, shape study | `components/shop/designer/original-design-workspace.tsx`, `private-shape-workbench.tsx` | Protected Original flow |
| Studio | Original sizing guide | `components/shop/designer/original-ring-size.tsx` | Protected sizing |
| Studio | Published ring selection and catalog continuation | `components/shop/designer/published-ring-picker.tsx`, `published-ring-designer.tsx` | Protected Studio selection |
| Studio | Save acknowledgement, fresh design, remove ring | `components/shop/designer/editorial/studio-save.tsx`, `studio-remove-ring.tsx` | Legacy Studio dialogs, independently scoped |
| Studio | Gateway drafts | `components/shop/designer/studio-gate/gateway-drafts.tsx` | Protected responsive sheet |
| Showcase | Home opening and Memory Archive preview | `components/showcase/home-opening.tsx`, `memory-archive-preview.tsx` | Protected native dialogs |
| Showcase | Atelier lighting | `components/showcase/atelier-lighting.tsx` | Protected rendering portal |

The checkout receipt panel is an inline stage. The production review price ticket is inline and has no expanded Folio dialog. CustomerNotice provides neutral, success, warning and error variants, and CustomerLoading and field errors cover persistent states. The single root Sonner Toaster provides success, info, warning, error and loading icons. Those production feedback families retain their existing implementations.

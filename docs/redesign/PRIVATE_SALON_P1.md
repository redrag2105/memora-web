# Private Salon · Phase P1

Private Salon follows Concept C in `MEMORA_Dialog_Three_Concepts.html`. The reviewed `dev` and `origin/dev` baseline was `25019bee60cc6461fa0437b93108d5ec97756bfb`.

## Shared foundation

`components/ui/dialog.tsx` and `components/ui/alert-dialog.tsx` retain their Radix owners. `private-salon` and the existing `folio` value use the same portal-safe tokens in `components/ui/folio.module.css`. Other appearances remain compatible with their existing layouts. Private Salon uses warm ivory, a 22 px radius, Cormorant Garamond headings, Lato body and shared customer button variants. It uses the existing motion tokens for a 270 ms entrance and 190 ms exit, with reduced motion supported. The document body can scroll independently on taller viewports. Short viewports allow the whole surface to scroll so actions remain reachable.

The primary action occupies the main row. Safe alternatives and destructive text actions sit below it. Destructive confirmation focuses the safe action, while transaction labels and amounts retain their original alignment. Confirmation awaits its caller and keeps an asynchronous failure visible. The Cart adapter reports only the established removal result. Unsaved changes retains its own save and navigation semantics. Checkout uses the latest verified PayOS snapshot and its existing request guard. A failed or stale snapshot returns the customer to status recovery. Opening a bill or the deposit confirmation creates no transaction.

Private Salon uses the original MEMORA lockup for formal acknowledgements and issued receipts. Estimates, utility dialogs, the Design Code input and destructive decisions have no logo. Checkout's dedicated Complete page continues to own its success experience.

## Dialog inventory and migration

| Existing owner | Before P1 | P1 result or next phase |
| --- | --- | --- |
| `components/ui/dialog.tsx`, `alert-dialog.tsx`, `folio-dialogs.tsx` | Default compact and customer/luminous/folio presentations, separate overlay and heading rules, and an uncontrolled confirmation could close before an asynchronous callback settled. | Shared Private Salon treatment for migrated consumers and legacy folio callers. AlertDialog retains its safe initial focus. OperationalDialog owns dismissal, pending treatment and focus restoration. |
| `components/cart/cart-controls.tsx`, `use-account-cart.ts`, `use-guest-cart.ts` | Customer alert, outlined cancel and solid Ruby removal. No logo or price. | Remove ring, batch removal and clear Cart share one confirmation. Initial focus is on Keep ring, Keep rings or Keep cart. Existing cart refresh and uncertainty rules supply the outcome. |
| `components/cart/design-code-ticket.tsx`, `design-code-preview.tsx` | Inline disclosure and a separate help popover. Preview amount used a local VND formatter. | Private Salon input renders the existing form and preview/save flow. The helper remains a popover. The entered code survives normal dismissal and a failed lookup. The result uses `PriceAmount`. |
| `components/account/order-pay-os-payment.tsx` | Checkout action opened PayOS immediately after payment read; payment amount was displayed on the page in `PriceAmount`. | Checkout P1 opens a Private Salon confirmation with the same server-supplied amount and an intentional confirm action. Recovery and an already-open payment retain their existing paths. |
| `components/ui/folio-dialogs.tsx`, `components/ui/folio.tsx`, Cart layout and Checkout summaries | Existing bill dialog used Folio styling, showed the logo on estimate documents, and rendered typed item and money rows. | Same items, pricing authority and `FolioBillTotals`. The small signature appears only on issued receipts. No change to Checkout eligibility or the existing cart selection limits. |
| `components/shared/unsaved-changes-dialog.tsx`, `components/orders/personalization-workspace.tsx` | An unused default two-action component and a customer alert inside personalization, with its own save/error treatment. | One reusable Private Salon presentation for Save and leave, Keep designing and Discard changes. Existing navigation guards and persisted state remain the workspace's responsibility. |
| `components/shop/designer/design-code-modal.tsx` | Custom selection dialog with its own scroll lock, fixed-height surface, gradient and a separately styled estimate. | Existing prototype review uses OperationalDialog and `PriceAmount`. Its cart/order callbacks remain the existing ones. |
| `app/demo/atelier-folio` | Development-only Folio preview. | Exercises production primitives for a formal acknowledgement, long amounts, compatibility appearances and asynchronous failure. Uses no payment or order gateway. |
| `components/account/account-claim-cancellation.tsx`, `account-consent-acceptance.tsx`, `account-design-review.tsx`, `account-order-quote.tsx`, `account-ring-draft.tsx`, `pre-production-cancellation.tsx`, `orders/ring-folio.tsx` | Account/Orders confirmations and scoped forms with their existing consent, quote and write safeguards. | P2/P3 inventory. Retain domain layouts, receipt rules and pending behavior until each migration is verified. |
| `components/account/account-memory-cards.tsx`, `memory-poster-editor.tsx`, `memory-template-picker.tsx`, `memory-ar-scanner.tsx` | Customer, luminous selection and immersive media surfaces, with specialized touch and focus behavior. | P2/P3 inventory for operational flows. Preserve media and scanner shells. |
| `components/account/profile/account-security.tsx`, `profile/account-workspace.tsx`, `guest-consultation-transfer.tsx`, `consultation-launcher.tsx`, `pay-os-transfer-panel.tsx` | Existing profile actions and contextual utility dialogs, AI consultation dock and payment QR viewer. | P2/P3 inventory. Dock and QR viewer keep their specialized layout and behavior. |
| `components/cart/cart-page.tsx`, `cart-controls.tsx`, `design-code-actions.tsx` | Claim/transfer or share controls and code revocation use local variants. | Remaining P2/P3 utility migration. Cart removal and code entry have migrated in P1. |
| `components/collection/product/memory-discovery-drawer.tsx`, `personalization-section.tsx`, `preset-product-media.tsx`, `preset-shopping-services.tsx` | Fitting and Memory media, personalization tools and Get Advice use contextual luminous shells. | Preserve media and editors. P2/P3 can migrate routine advice/actions separately. |
| `components/shop/designer/add-ring-picker.tsx`, `cart-sync-dialog.tsx`, `components-menu.tsx`, `atelier-shell.tsx`, `editorial/studio-remove-ring.tsx`, `editorial/studio-save.tsx`, `original-design-workspace.tsx`, `original-ring-size.tsx`, `original-signature-atelier.tsx`, `private-shape-workbench.tsx`, `published-ring-designer.tsx`, `published-ring-picker.tsx`, `studio-gate/gateway-drafts.tsx` | Studio-specific modal, sheet and editor flows with independent save, form and selection behavior. | P2/P3 migration inventory. Existing workspace, scroll, protected edits and save guards are retained. |
| `components/shop/designer/atelier-attachments.tsx`, `atelier-creative.tsx`, `studio-benefit-preview.tsx` | Luminous media and canvas experiences. | Protected media presentation. |
| `components/shared/notification-inbox.tsx`, `components/ui/sheet.tsx`, `sonner.tsx` | Inbox overlay, directional Sheet and semantic toast. | Preserve overlay purpose and open/close ownership. Routine success stays in toast, and field errors stay with their field. |

## Icon cleanup

Decorative arrows were removed from labeled actions. Icon-only back/next, carousel, directional navigation, send, expand, upload, semantic sorting and icon-only link affordances remain. Studio Gateway's door hover and click targets, route handoff, video, skip and recovery retain their existing owners. The text cursor label replaces the decorative arrow medallion there. The global audited Sparkle exception is `components/ui/lunar-campaign.tsx` inside `LunarMarquee`, including its static reduced-motion copy. The MEMORA artwork and genuine functional rating symbols are outside that decorative cleanup.

The evidence inventory lists the icon changes by file. The source capture script is `scripts/quality/capture-private-salon.mjs`.

## Verification and review images

| Check | Result |
| --- | --- |
| Focused ESLint, direct TypeScript and Git whitespace | Passed. |
| Business rule suite | 717 tests passed. |
| Production build | `npm run build -- --webpack` passed on an isolated Windows worktree snapshot. Edge exercised the standalone Cart and Deposit pages at 1440, 390 and 320 px. |
| Edge development matrix | 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 430 × 932, 390 × 844, 360 × 800 and 320 × 700 passed. |
| Input and transaction handling | Opening a deposit made zero writes. A deliberate confirmation made one intercepted write. Design Code expiry and save failure retained the input. Safe focus, Escape, scroll lock and restored focus were checked with the same shared components. |
| Motion | Editorial navbar frame checks passed at 1440 and 390 px. Studio Gateway video, repeat entry and reduced-motion fallback passed. The red Lunar Marquee was checked in the development matrix. |

The before/after bill captures show the same real Cart route with a two-ring synthetic selection. Private Salon keeps monetary rows aligned, uses the Checkout serif and tabular numerals for emphasis, and fits all values without ellipses. The prior Folio bill showed the MEMORA mark on an estimate. The new bill reserves that signature for a formally issued document.

The Cart and Checkout images retain their real page context. **Unsaved changes** and **Service request submitted** are dialog-only specimens captured through the development route. The first uses the actual shared leave guard with an editable synthetic draft. In production the same guard appears over SoundWave or Fingerprint Studio. The second shows a formal acknowledgement from the shared component with a synthetic reference. There is no live service request wired to that preview. The runtime layout behind a real dialog remains the page that invoked it.

All payment and order responses used in QA were intercepted. A physical mobile keyboard, actual PayOS transactions and a live service request remain unverified. The work is local on `dev` with no P1 commit or deployment. Independent Studio edits remain in the workspace.

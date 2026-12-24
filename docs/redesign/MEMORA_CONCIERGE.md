# MEMORA Concierge · C0–C4

The [Atelier Companion handoff](ATELIER_COMPANION.md) records the current help entry, greeting policy and availability. The C0–C4 implementation below records the underlying Concierge changes.

Baseline `dev` at `6aa77b9`. The implementation follows the supplied MEMORA Concierge preview. The prototype employee, queue, chat responses and simulated site controls remain outside the product code.

| Phase | Changed source | Reuse and behavior | Dependencies and limitations |
| --- | --- | --- | --- |
| C0 · Foundation | `app/layout.tsx`, `consultation-launcher.tsx`, `concierge-entry.ts`, `concierge-mascot.tsx`, `preset-shopping-services.tsx`, `product-detail-page.tsx` and the PDP server page | One persistent shell at the root layout. Page advice and the global launcher share one conversation. The existing six-pose source sheet supplies the mascot. Closing retains live state in memory. Account changes reset the conversation scope. Existing conversation and guest-claim APIs continue to own durable history. | Reload recovery uses the existing server list and latest conversation. In-memory drafts survive transitions within the root layout. |
| C1 · Concierge UI | `consultation-launcher.tsx`, `consultation-workspace.tsx`, `account-consultation.tsx`, `consultation-controls.tsx`, `consultation-chat.module.css` and the PDP stylesheet | Ivory surface, serif title, compact mascot, scrollable transcript, starter rows and persistent input where writing is available. Existing button styles, Markdown renderer, structured answers, chat history and scroll styling are reused. The desktop panel allows interaction with the page and uses local open state. | English chrome follows the storefront document language. Assistant replies continue to support the existing service's input languages. |
| C2 · Context | `lib/ui/concierge-context.ts`, `consultation-launcher.tsx`, `consultation-workspace.tsx`, `account-consultation.tsx` | The route allowlist defines starter topics. The current public PDP can provide its canonical template ID. Each request captures that ID, and live replies retain their product label after navigation. Guest access and account authorization are resolved through existing sessions. History and send recovery use the existing transport. | AI answers use the existing complete-response API. Private order details, checkout contents and Studio drafts stay in their owning screens. Order starters guide customers to authorized actions. |
| C3 · Team contact | `consultation-launcher.tsx` and its shared stylesheet | Contact staff opens the contact panel from the help menu or AI while retaining AI state. The storefront support provider supplies public phone and email. With neither configured, the panel explains the missing contact details and offers a sizing guide. The frontend leaves the AI transcript private. | The inspected Gateway consultation controller supports AI conversations and guest claim. Live staff assignment, hours and status, transcript transfer, cancellation, staff messages, unread events and acknowledged support requests need backend contracts. |
| C4 · Interaction polish | `consultation-chat.module.css`, `consultation-launcher.tsx`, `consultation-controls.tsx`, `storefront-frame.tsx`, `private-shape-workbench.tsx` | Safe-area and keyboard-aware sizing, focus return, Escape dismissal within the panel, reduced motion, and local animated transitions. Existing overlays and explicit ownership markers suspend the launcher and panel during critical flows. The mascot launcher uses the cart's existing bottom reserve. | Keyboard and viewport behavior still need owner checks on the target browsers and devices. |

The integration retains the existing account and guest consultation routes, schemas, session cookies, ownership checks, request reconciliation and explicit guest transfer. Product context adds only the existing public `templateId` parameter. Concierge has no Studio mutation, GLB generation, checkout write or order-data adapter.

The panel uses a warmer header, a brighter reading surface, more prominent serif headings and champagne outlines for its starter rows and composer. In-chat mascot poses display the original sprite through a separate alpha mask. Hover-capable pointers get a short lift and tilt, subject to the reduced-motion setting.

## Mascot greetings by customer intent

| Page | What the greeting offers |
| --- | --- |
| Home | Help choosing a ring for oneself or as a gift. |
| Collections | Help comparing collections and narrowing the selection. |
| Product Detail | Sizing, materials and engraving for the ring on the page. |
| Studio Gate | The choice between adapting a preset and starting with an idea. |
| Studio | Help with the current shape, material, stone, size, engraving or review step. |
| Cart | Reviewing the bag and understanding the next step. |
| Checkout | Contact and delivery help in Details, and deposit or delivery questions in Review. |
| Orders | Finding tracking and next steps. Personalization and delivery screens offer guidance specific to their task. |
| Digital Memory and invitation | Designing a keepsake or opening a shared Memory. |
| Sizing and claims | Measuring size or getting started with a care request. |

The greeting follows the current page and visible Studio or Checkout step. Closing chat changes the mascot to listening and offers to continue the conversation. The next page uses its own welcome again. Dismissal applies to the current page during the open storefront session. Greetings yield to active form input and existing critical overlays. Only checked public route and UI state inform the text.

## Owner verification

- Open from the mascot and Product Detail Get advice. Move between Collection, Product Detail, Studio, Cart, Checkout, Orders and Memory with a draft or pending reply. Reopen and confirm the same conversation and correct product label.
- Switch between accounts or sign out with the panel open. Verify the previous owner's history clears, and guest history appears only within its authorized session. Verify existing explicit guest transfer.
- Simulate service unavailability and a failed send through the supported test environment. Confirm the draft or reconciliation state remains available. Verify that configured phone and email open the operating system's contact tools.
- Inspect desktop and mobile with a virtual keyboard, reduced motion, Escape, payment confirmation, fullscreen previews and active Studio placement. Verify the panel leaves page scrolling and ring controls interactive when idle.

Static source review only. Runtime behavior remains unverified.

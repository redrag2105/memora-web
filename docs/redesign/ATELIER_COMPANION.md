# The Atelier Companion · MC1–MC6

Baseline `dev` at `6aa77b9`. The shared root-layout launcher, six original mascot poses, transparent sprite mask, existing History UI and the current Consultation Workspace remain the foundation. Product Detail Get advice opens the same panel as the mascot.

| Phase | Implementation |
| --- | --- |
| MC1 | Audited the root layout, route policy, theme, mascot assets, panels, toast positions, Studio and checkout markers, StorefrontSupportProvider, consultation transport and guest claim. The typed registry lives in `lib/ui/concierge-context.ts`. |
| MC2 | The launcher is silent by default. The home invite links to Collections. Collections and Studio Gate can show a short whisper. The shared controller allows a four-second safe welcome, a 90-second cooldown, three proactive messages per tab session and one display per message ID. Interaction or conflicts cancel the greeting. Desktop proximity and mobile reserves follow the existing fixed positions. |
| MC3 | Quick Help uses the allowed page and visible Studio or checkout step. Product Detail links to its actual sizing, configuration and warranty information. Profile, Orders, Memory and Checkout guidance direct customers to the owning screen for authoritative information. Checkout, profile, orders and Studio work areas are silent. Authentication, payment, scanner routes, full-screen previews, placement and conflicting overlays take priority. |
| MC4 | The compact responsive panel uses existing Button, StorefrontLink, typography and scrollbar styles. Its rows are verified links or inline guidance. The contextual tips preference is stored locally and can be restored in Quick Help. System reduced motion still controls the mascot. |
| MC5 | Chat with AI opens the lazy Consultation Workspace. Closing or returning to help keeps that workspace mounted and retains its draft and request behavior. Configured phone and email are available from the same panel. |
| MC6 | Local topics, UI step and presentation policy stay in the browser. A send still uses the existing question, conversation ID and optional public template ID. No provenance, private UI state or human availability claims are added to AI payloads. |

## Capability status

| Capability | Status |
| --- | --- |
| Guest and account consultation, history, structured recommendations and actions | Existing source integration. Reuses `/api/guest/consultation`, `/api/account/consultation` and the Gateway AI conversation routes. Live availability and answer quality remain unverified in this change. |
| Transfer guest history | Existing explicit guest/account consultation claim routes and current confirmation and ownership flow. Unchanged in this change. |
| Staff contact | Contact staff is available from the help menu and the AI panel. It opens the contact panel, which shows configured phone and email links or explains when those details are unavailable. Opening it keeps the AI conversation in place. |
| Local help when AI is unavailable | Frontend ready. The companion remains available for supported storefront pages, and displays guides and configured contact links. |
| Human live chat, queue, agent assignment, transcript transfer and unread events | Unsupported by the inspected storefront consultation integration. Store contact uses existing phone and email configuration. |
| Extended contextual API payload and cross-device preferences | Optional future work. Local actions and display context are typed separately. Any backend context extension requires a versioned contract. |

## Owner verification

- Check Home, Collections and Studio Gate on desktop and phone. Navigate or start an interaction during the greeting delay. Repeat across routes and refresh the tab to confirm the quota and dismissal rules.
- Use Get advice and the mascot to open Help. Exercise sizing and the Product Detail anchors, the contextual tips switch, Chat with AI, Contact staff and returning to an existing conversation.
- Check both Studio origins, checkout review and OTP, profile sign-in, payment confirmation, Memory previews, toasts and mobile checkout controls. Check keyboard focus, small screens, the virtual keyboard and reduced motion.
- With AI disabled, check that Quick Help and real contact options remain reachable. Confirm no outbound conversation request until the AI workspace is opened.

Static source and diff review only. Responsive behavior, overlay fit and live integrations still need owner verification.

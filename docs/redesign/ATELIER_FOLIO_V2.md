# Atelier Folio V2 · Persistent Receipt

## Implementation

Product Detail Buy Now, Cart Continue to checkout and the Studio purchase handoff converge on the existing `/checkout` route. Its loading and recovery paths use the same Folio frame. The deposit URL keeps the frame and uses the authorized placed-order read. Complete uses the same frame after matching payment confirmation. The current feature scope covers checkout and its payment handoff.

The earlier Folio grid constrained the outer frame to 1152 px and gave its bill one static position in the scroll document. The progression list had a capped width with start alignment. The Details action lived at the bottom of the contact, receiving and acknowledgement form in normal flow. Review placed its action after the transaction content.

The desktop frame now caps at 1440 px with a 35% summary column and a 65% transaction column. The step indicator centers within the transaction column. The checkout receipt sticks when its measured height allows it. A narrow or short viewport can collapse product rows while retaining the piece count, totals and full bill. The page and receipt remain on a single document scroll during checkout. Details and Review use a sticky footer with their existing form-bound submit handlers. On a viewport that shrinks for a focused editable field, the footer returns to normal flow. The payment panel retains its existing transfer, status and retry controls.

The shared Radix receipt dialog uses the paper surface directly. Its item area can scroll while the document totals and close control remain visible. Existing `FolioBillItems` and `FolioBillTotals` presentation paths supply the compact and expanded views. Closing returns focus to the trigger. The personalization acknowledgement and version binding are unchanged. The remaining original notice paragraphs are reachable through a disclosure.

## Rules and contracts

- Checkout still accepts one or two currently eligible rings and binds the exact selected configuration, actor and review ticket. Product Detail, Cart and Studio entry code and access gates remain in place.
- The saved estimate, reviewed or provisional quote, placed-order information and verified payment document have separate presentation states. Live screens show the deposit when the server provides the payable amount for the order. The dormant Lunar offer remains a labeled preview and is excluded from financial documents.
- Store pickup or a verified delivery address determines when the current quote delivery line can be displayed as an amount. A missing verified selection or missing quote displays Pending confirmation. Address verification has no independent shipping amount in the current web contract.
- Guest production checkout still uses verified email. Phone OTP and simulated payment remain development-only. A phone-only production notification channel, first-release payment policy and live PayOS provider behavior need backend evidence.
- The guest placed-order response provides names and the authorized reference. Its unavailable total and due values stay unavailable in the left summary. The PayOS panel reads the amount due through the existing payment path. Completion uses the matched paid amount and a balance only when the owned invoice supplies one.
- The consent, ownership, stock, session, retry and idempotency guards keep their previous contracts. No new endpoint or payload field was introduced.

## Files

The checkout route, PDP purchase handler, Cart action, Studio cart handoff, `CheckoutFrame`, `CartPlaceOrder`, quote and delivery schemas, `CheckoutDeposit`, `CheckoutComplete`, PayOS status components, Folio primitives, Radix dialog and root feedback components were audited. Landing, Collection, product and Studio source were outside the patch.

Checkout integration and V2 polish touch `components/cart/checkout-frame.tsx`, `checkout-page.tsx`, `checkout-summary.tsx`, `checkout-loading.tsx`, `checkout.module.css`, `cart-place-order.tsx`, `checkout-deposit.tsx` and `checkout-complete.tsx`. Shared presentation changes touch `components/ui/folio.tsx`, `folio.module.css`, `folio-dialogs.tsx` and `lib/ui/folio-document.ts`. The integrated receipt replaces the legacy checkout-only inline quote renderer. Earlier AF0 and preflight edits remain present in the worktree.

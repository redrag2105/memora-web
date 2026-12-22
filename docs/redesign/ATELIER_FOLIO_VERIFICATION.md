# Atelier Folio AF4 verification

2026-12-22 · `memora-web` · `dev` at `00f807dbc4601d6a8554f2877a3b4a64470948a9`

## Phase and worktree

AF0 exists in the worktree as opt-in presentation components and a development fixture. AF1 has a checkout motion preflight. The customer route still renders the existing Golden Thread checkout frame, inline review price ticket, deposit flow and completion view. AF1 checkout integration, AF2 bill integration and AF3 notification migration need their respective acceptance gates before AF4 can sign off the integrated experience.

On `/checkout`, the Next page calls `CheckoutPage` or `CheckoutDeposit`. Those use `CheckoutFrame`, whose sidebar is `CheckoutSummary`. The Lunar ticket, 5% decorative preview figures and inline price breakdown are rendered along that path. `checkoutPhonePreviewEnabled()` controls the development phone verification and optional email fields on the same checkout. `/demo/atelier-folio` is the route that mounts FolioSurface and FolioBillDialog.

AF4 modified `proxy.ts` to let the exact development preview path reach its page before legacy demo redirects. The Folio polish touched `components/ui/folio.module.css`, `folio.tsx` and `folio-dialogs.tsx` for the document edge, line-item typography, amount alignment and duplicate title. The development preview exercises existing feedback styles through `app/demo/atelier-folio/preview.tsx`. The checkout contact control uses a stacked layout at 360 px and below through `components/cart/cart-place-order.tsx` and `checkout.module.css`.

The local phase files also include `app/demo/atelier-folio/page.tsx`, `components/ui/folio.tsx`, `components/ui/folio-dialogs.tsx`, `lib/ui/folio-document.ts`, opt-in changes in `components/ui/dialog.tsx` and `components/ui/alert-dialog.tsx`, and the earlier stage motion changes in `components/cart/checkout-frame.tsx` and `components/cart/use-checkout-motion.ts`. Documentation changes are this report, the dialog inventory and `docs/CURRENT_STATE.md`. Browser captures, scripts and logs are local under ignored `coverage/atelier-folio-af4/`. No commit or push was made. Independent Studio, geometry and MF01 documentation edits remain in the worktree.

## Automated verification

| Check | Result |
| --- | --- |
| ESLint, changed TypeScript and checkout motion preflight | Passed with zero warnings. [Log](../../coverage/atelier-folio-af4/eslint-af4.log) |
| Standalone TypeScript check | Passed on the first verification run. The final Next build ran its TypeScript check on the completed patch. [TypeScript log](../../coverage/atelier-folio-af4/types.log) |
| `npm test` | 689 passed, 0 failed. Node was started with `--experimental-strip-types` for the local runtime. [Log](../../coverage/atelier-folio-af4/npm-test-final.log) |
| `npm run build -- --webpack` | Passed production compilation, TypeScript, generation of 107 pages, tracing and standalone postbuild. Both dotenv files were absent from the standalone root after postbuild. [Log](../../coverage/atelier-folio-af4/build-final.log) |
| Diff whitespace check | Passed for AF changes. Git reported its LF-to-CRLF conversion notice. |

## Component reuse and financial integrity

- The preview passes the same item data, thumbnail function and typed document to both views. `FolioBillDialog` delegates to `FolioBill`. The product row, document header, money formatting and totals all use the same rendering path. The compact example displays two rows and a disclosure for the third. The checkout selection limit is unchanged.
- `folioDocumentRows` projects values supplied by the owner of each document kind. The reviewed quote has explicit estimate rows, placed order has an amount due, payment confirmation has a verified amount and optional verified balance, and issued receipts and invoices have their own references and amounts. No calculation or network request sits in the presentation path. Production quote conversion and ownership integration remain unverified.
- The document, operational and acknowledgement dialogs wrap the existing Radix Dialog. Ordinary and destructive confirmations use AlertDialog. Both use the portal-scoped Folio class and shared motion definitions. The previews reuse MemoraBrandLogo, customer buttons, CustomerNotice and the root Sonner Toaster. No package or API contract changes were made.
- Existing Sonner inline theme properties and custom Studio surfaces are outside the AF4 changes. The new fixture contains the synthetic names and prices. Production callers have no Folio bill import. Full source inventory and migration status are recorded separately. [Dialog inventory](ATELIER_FOLIO_DIALOG_INVENTORY.md)

## Browser evidence

Matrix viewports in Edge were 1920 × 1080, 1440 × 900, 1366 × 768, 768 × 1024, 390 × 844 and 320 × 700. Full-page captures include vertically scrollable content. The manifest records dimensions and checksums for 122 decoded PNGs. All commerce responses were synthetic. The established checkout reached Details, Review, Deposit and Complete at every viewport with one intercepted placement and one intercepted payment write per run. A rapid double click produced a single placement. Pending pay state came before explicit payment confirmation. The matching response rendered a received deposit and supplied invoice balance and retained the completion view on reload without replaying its entrance motion. The production Phone OTP endpoint returned 404. [Capture manifest](../../coverage/atelier-folio-af4/capture-manifest.json)

At 1440 px an additional production-mode browser fixture simulated placing an order for two rings from the same template with distinct draft IDs, variants, sizes, finishes and price lines. It verified the third ring redirects checkout back to Cart, an out-of-stock quote prevents progress, wrong email code rejection, challenge expiry and resend, and order detail navigation with guest scope. The production-mode preview URL preserved its legacy redirect to Collection. Both `/checkout` and `/demo/atelier-folio` returned HTTP 200 on the user's development server at port 5176. [Two-ring Review](../../coverage/atelier-folio-af4/review-two-rings-1440.png) · [Two-ring result](../../coverage/atelier-folio-af4/production-two-rings-1440.json) · [Production browser log](../../coverage/atelier-folio-af4/checkout-production-final.log)

| Size | Details | Review | Deposit | Complete |
| --- | --- | --- | --- | --- |
| 1920 | [PNG](../../coverage/atelier-folio-af4/details-1920.png) | [PNG](../../coverage/atelier-folio-af4/review-1920.png) | [PNG](../../coverage/atelier-folio-af4/deposit-1920.png) | [PNG](../../coverage/atelier-folio-af4/complete-1920.png) |
| 1440 | [PNG](../../coverage/atelier-folio-af4/details-1440.png) | [PNG](../../coverage/atelier-folio-af4/review-1440.png) | [PNG](../../coverage/atelier-folio-af4/deposit-1440.png) | [PNG](../../coverage/atelier-folio-af4/complete-1440.png) |
| 1366 | [PNG](../../coverage/atelier-folio-af4/details-1366.png) | [PNG](../../coverage/atelier-folio-af4/review-1366.png) | [PNG](../../coverage/atelier-folio-af4/deposit-1366.png) | [PNG](../../coverage/atelier-folio-af4/complete-1366.png) |
| 768 | [PNG](../../coverage/atelier-folio-af4/details-768.png) | [PNG](../../coverage/atelier-folio-af4/review-768.png) | [PNG](../../coverage/atelier-folio-af4/deposit-768.png) | [PNG](../../coverage/atelier-folio-af4/complete-768.png) |
| 390 | [PNG](../../coverage/atelier-folio-af4/details-390.png) | [PNG](../../coverage/atelier-folio-af4/review-390.png) | [PNG](../../coverage/atelier-folio-af4/deposit-390.png) | [PNG](../../coverage/atelier-folio-af4/complete-390.png) |
| 320 | [PNG](../../coverage/atelier-folio-af4/details-320.png) | [PNG](../../coverage/atelier-folio-af4/review-320.png) | [PNG](../../coverage/atelier-folio-af4/deposit-320.png) | [PNG](../../coverage/atelier-folio-af4/complete-320.png) |

The Folio compact snapshot showed an extra strip of paper below the perforation and low legibility in long Vietnamese item names. The revised component ends the paper at the perforation and uses the existing sans face for item names at the same nominal size. The approved HTML is the design comparison reference. [Before](../../coverage/atelier-folio-af4/before-compact-1920.png) · [After](../../coverage/atelier-folio-af4/compact-1920.png) · [Approved HTML render](../../coverage/atelier-folio-af4/reference-1440.png)

The 320 px checkout initially showed only part of the email address with Send code beside it. The final production-mode capture uses the full form width with the same 16 px input text and the send action below it. [Before](../../coverage/atelier-folio-af4/before-details-320.png) · [After](../../coverage/atelier-folio-af4/details-320.png)

The real development route passed all six sizes for the compact and expanded bill, four Folio modal variants, two existing Radix appearances, four inline notice tones and five Sonner toast types. Edge verified the portal name and description, 44 × 44 px close controls, keyboard focus containment and return, safe destructive default focus, pending Escape/outside-click guarding and scroll-lock cleanup. At 320 px the document scrolls internally and the Close bill action stays visible. Rapid open/close passed at 320 and 390 px. [Browser results](../../coverage/atelier-folio-af4/results.json) · [Expanded bill at 320 px](../../coverage/atelier-folio-af4/bill-320.png) · [Inline notices at 390 px](../../coverage/atelier-folio-af4/inline-feedback-390.png)

Shared visible rows matched their text, photo sources and amounts. No placement or payment request occurred on bill open. Main and muted Folio text token pairs compute to at least 13.23:1 and 5.53:1 respectively on the tested paper, sidebar and ivory colors. The isolated value check covered all six document kinds, including zero and unavailable estimates, an explicit discount line, billed amount due, paid amount and remaining balance. [Value check](../../coverage/atelier-folio-af4/folio-values.log)

The development Phone OTP browser flow passed at 390 and 320 px for incorrect and correct codes, editing and local completion with zero placement writes. At 390 px the fixture also verified changed-phone handling and delivery selection. The direct route check covered resend cooldown and refusal to simulate before Review. [Browser evidence](../../coverage/atelier-folio-af4/phone-preview/browser-demo-results.json) · [Route check](../../coverage/atelier-folio-af4/phone-api.log)

Reloading the narrow preview while a bill was open cleared the overlay and body scroll lock. Assistive-technology speech output, physical device safe areas and the full polling/price-change focus matrix require additional coverage. The existing Sonner location overlaid a preview action at 320 px. Positioning across live payment and Studio screens remains within the pending AF3 acceptance. [Scroll and reload result](../../coverage/atelier-folio-af4/navigation-results.json) · [Lower document edge](../../coverage/atelier-folio-af4/bill-end-320.png) · [Narrow toast](../../coverage/atelier-folio-af4/toast-error-320.png)

## Functional matrix

The repository tests run local stubs and verify individual contracts for the existing checkout path. A passing test here does not provide Gateway, provider or integrated Folio evidence.

| Requested cases | Current evidence |
| --- | --- |
| Single and two items, same-template distinct configurations, checkout limit | Covered in the production-mode browser fixture and checkout/account-cart test coverage for exact draft identity and cardinality. |
| Zero and unavailable estimates, changing price, stale quote, out-of-stock | Selection, quote and order tests cover zero, missing or partial data, stale tickets, inconsistent revisions and changed totals. The browser fixture blocked a synthetic stock rejection. Live inventory recovery remains open. |
| Guest All-NONE, account checkout and guest personalization gate | Existing guest and account route tests exercise credential separation and placement rules. AF4 did not exercise real accounts. |
| Email success, failure, expiry and resend, isolated Phone OTP | Browser fixtures exercised failure, expiry, resend and eventual email verification. Development phone preview and production endpoint rejection were checked separately. |
| Receiving validation, shared/separate sources and consent | Cart-order and account-order tests cover delivery validation, consent bindings and owned source topology. The whole combined browser flow remains open. |
| History, session expiry, cart recovery | Cart/account tests cover stale keys, expiry, unavailable reads and recoverable writes. Full AF4 checkout Back/Forward and recovery require browser fixtures. |
| Uncertain placement and duplicate writes | Cart-order test reconciles an interrupted account placement with the exact request. Tests reject mismatched session and order evidence. |
| Pending, failed, expired, successful and late payment | Account and guest payment tests bind attempts, status, paid amount and readback to the exact order and cover retry guards. Full provider sequence and late-callback timing remain open. |
| Receipt, invoice, order detail and owner isolation | Browser verified successful deposit readback, supplied invoice balance and guest detail navigation. Account/guest tests cover issued metadata, exact owned PDF reads and owner isolation. Real issued documents require authorized fixtures. |

## Backend and rollout gates

- Commerce must verify exact ring/configuration identity, inventory, current quote revision, applicable fees and discount under the approved first-release contract. A presentation preview cannot be used as payment input.
- IAM must verify challenge, expiry, resend/rate-limit and ownership behavior on the deployed guest and account paths. Phone OTP is an isolated preview.
- Payments must confirm policy and amount due, rounding, expiry, idempotent placement/attempt readback, and handling of late provider responses and remaining balance. Issued receipt and invoice reads must bind to the exact owned order and transaction where applicable.
- Commercial pairing with the Custom Studio lifecycle, Portal, Mobile and Operations requires separate authorized acceptance. No real order, payment attempt, deployment or rollout was performed. [MF01 contract gates](../mf01/API_CONTRACT_GAPS.md)

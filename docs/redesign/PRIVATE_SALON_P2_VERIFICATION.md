# MEMORA · Private Salon P2 verification

The base of the working tree is `dev` at `a50e74c1456e32a9fe098c0bea8b045c54f33e3c`, the same commit as the local `origin/dev` reference. The Signature Receipt and P2 changes are local edits across 47 modified and 8 added files. The evidence package includes the complete Git status listing. The browser harnesses visit customer routes and intercept fixture API calls. Financial screenshots show synthetic transactions. No real orders or charges were created.

## Route and presentation audit

The source inventory covers 45 page entries, 16 loading entries, route redirects, guarded fixtures and global recovery. The P1 screenshots “Unsaved changes preview” and “Service request submitted” came from the development-only specimen. They showed the component fixture behind the modal. P2 evidence comes from the routes listed below. [Full route and state inventory](PRIVATE_SALON_P2_ROUTE_INVENTORY.md)

- **Focused pages** share `CustomerMasthead`, `FocusedCustomerPage` and `CustomerPageHeading` for password recovery. Invalid and expired links retain standalone destinations. Authorization and reset token scopes follow the same existing routes.
- **Recovery** shares `CustomerRecovery` between invalid Shared Design, auth error, account service unavailable, global error and missing pages. Recovery actions use the existing sign-in, retry or collection destinations. Product Detail resolves its optional model branch when a catalog read rejects, while the route displays the branded recovery.
- **Editorial documents** keep biometric policy text, revision and privacy request paths. Legal content uses its existing source. 
- **Transaction workspaces** reuse Folio paper, the money formatter and customer feedback. Guest linking previews the actual result set, paginates and keeps the original safe return link. Identity remains based on the authorized account email and the existing guest-order proof. Checkout phone preview and OTP behavior are independent of guest linking.
- **Immersive workspaces** keep Studio, Memory, scanners and biometric capture under their existing owners.

| Route family | Header owner and treatment | Footer |
| --- | --- | --- |
| Landing, Cabinet, Salon, editorial pages, Product Detail | Existing Editorial morph or Commerce header, per route | Existing page-owned Maison |
| Cart, Sizing, Orders, Claims, Privacy, verified Account and My Memories list | Storefront frame, existing Commerce policy | Essential |
| Sign in, reset, account linking, Memory invitation, Shared Design | Page masthead or existing reserved storefront navbar, per route | Micro |
| Checkout Details and Review | Checkout masthead | Micro |
| Pending Deposit and Checkout Complete | Checkout payment/complete workspace | No site footer |
| Studio, personalization workspace, Memory editor/showcase and Consultation | Workspace or existing reserved header, per route | No site footer |

## Dialog inventory

| Flow and component owner | Current treatment and status |
| --- | --- |
| Cart single and selected removals, clear Cart · `cart-controls` | Migrated in P1. One confirmation and the existing domain result. |
| Guest cart transfer · `cart-page`, `use-account-cart`, `guest-cart-transfer` | Migrated in P2. Delayed result and uncertain error stay in scope. The guard blocks a new attempt until Cart is rechecked after uncertainty. |
| Share Design and both revocations · `cart-controls`, `design-code-actions` | Migrated in P2. A matching parsed acknowledgement controls success. During the destructive decision, the share surface is hidden behind the child confirmation. After success, focus moves to the matching create action. |
| Design Code entry, preview, import and helper · `design-code-ticket`, `design-code-preview` | Migrated in P1. The contextual helper remains a popover. Expired-code feedback retains the entry. |
| Guest order linking · `guest-order-sync` | Migrated in P2. The confirmation retains the reviewed request ID for safe retry and routes success to the intended destination. |
| Product advice · `preset-shopping-services` | Migrated in P2. Call, copy, email and consultation destinations use existing availability. |
| Estimate, reviewed bill and issued receipt · `folio-dialogs`, `cart-layout`, `checkout-summary`, `checkout-deposit` | Migrated in P1. P2 retains the shared document and uses the compact signature only for an issued receipt. The separate invoice remains within its existing Orders flow. |
| Deposit confirmation and payment recovery · `order-pay-os-payment` | Confirmation migrated in P1. Uncertain payment status and its recovery action stay in the transaction workspace. |
| Bank transfer details and QR · `pay-os-transfer-panel` | Details migrated in P2. The QR preview retains its existing scan dimensions and amount validation. |
| Direct order cancellation · `pre-production-cancellation` | Migrated in P2. A cancelled order receipt must match the order. A failed write requires a new order check before another cancellation. |
| Order personalization unsaved changes · `personalization-workspace`, `unsaved-changes-dialog` | Migrated in P1. Escape and Close keep edits. Save must succeed before consequential navigation. |
| Order placement and checkout protection · `cart-place-order` | Existing transaction confirmation and recovery are preserved. Checkout remains responsible for eligibility, consents, ownership and writes. |
| Claims, contract review, consent, draft and source lifecycle · `account-claim-cancellation`, `account-consent-acceptance`, `account-design-review`, `account-order-quote`, `account-ring-draft`, `orders/ring-folio` | Legacy or specialized. Account-owned quote and claim workflows have their own authorized retry/reconciliation. Claim cancellation and design review still have older async alert call sites to review with receipt fixtures. |
| Account security, workspace utility, inbox and consultation · `account-security`, `account-workspace`, `notification-inbox`, `guest-consultation-transfer`, `consultation-launcher` | Existing protected ownership and utility surfaces. Consultation transfer still has a legacy async confirmation. The launcher and inbox stay dock/panel flows. |
| Memory, fitting and Product Detail personalization · `account-memory-cards`, `memory-poster-editor`, `memory-template-picker`, `memory-ar-scanner`, `memory-discovery-drawer`, `preset-product-media`, `personalization-section` | Protected editor, media and scanner flows. Memory discard and reload stay with the current editor. |
| Published and original Studio · `studio-save`, `studio-remove-ring`, `original-design-workspace`, `original-ring-size`, `original-signature-atelier`, `private-shape-workbench`, `published-ring-designer`, `published-ring-picker`, `add-ring-picker`, `cart-sync-dialog`, `components-menu`, `atelier-shell`, `studio-gate/gateway-drafts` | Protected workspace selection, leave/save and editor behavior. The independent Studio leave guard keeps its existing appearance and save protocol. |
| Studio prototype code · `design-code-modal` | Migrated in P1. The modal wrapper is shared and existing prototype callbacks own outcomes. |
| Studio media and benefits · `atelier-attachments`, `atelier-creative`, `studio-benefit-preview` | Protected media and canvas layouts. |
| Component demonstration · `app/demo/atelier-folio` | Development-only. Removed the duplicated sample status row. The fixture is excluded from customer visual acceptance. |

## Toast and money

The root layout renders one Sonner provider. `customerToast` supplies tone-specific durations, stable IDs for repeated messages, persistent loading and extra time for actions. `sonner.module.css` supplies the light ivory surface, navy text, semantic icons, 44 px controls and reduced motion. Shared viewport and route state place it below storefront navigation, above the Cart dock and away from the mobile keyboard dock. Payment and data-integrity errors retain their existing inline descriptions. Routine call sites cover Cart import, move, duplication and removal, Product Detail Add to bag and copy, and Studio draft feedback. The existing `View bag` action retains the matching draft ID. Fixtures exercise warning and loading styles internally.

`PriceAmount`, `FolioBillTotals`, `FolioDocument`, `formatVND` and `orderMoney` retain their existing owners. Cart compact and expanded values are derived from the same representation. A payable amount or issued receipt still needs the authoritative order/payment response. The existing QR validation uses the same amount. The diff adds no dependencies or new handwritten inline styles. It removes the labeled Checkout CTA’s decorative arrow. Arrow icons with navigation functions and the approved red Lunar Marquee Sparkles remain.

## Local verification and evidence

| Check | Result |
| --- | --- |
| Focused ESLint and TypeScript | Passed. The final production build also completed its TypeScript phase. |
| `npm test` with Node’s TypeScript stripping | 717 passed, 0 failed. |
| `npm.cmd run build -- --webpack` | Passed in the isolated worktree with matching application sources. Standalone browser checks passed at 1440 and 390 px. |
| Production route guards | The Folio fixture URL and workspace query variant, Custom Dossier, Geometry, Technical Geometry, fixture model and default WebAR access returned HTTP 404 directly. Development keeps its existing fixture and WebAR permissions. |
| Recovery and Commerce in Edge | 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 430 × 932, 390 × 844, 360 × 800 and 320 × 700. |
| Cart remove, code entry, bill and deposit confirmation/recovery | Same eight widths with synthetic reads and a deliberately failed synthetic payment response. |
| Pending QR, transfer details, payment Complete and issued receipt | 1440, 390 and 320 px. Matching synthetic reference, invoice balance and payment attempt; zero payment writes in the resumed fixture. |
| Product advice, add-to-bag and View bag | 1440 and 390 px on the real Product Detail route with a synthetic catalog read and exactly one intercepted Cart write. Toast cleared the desktop navigation and marquee. The action opened Cart with the returned draft ID. |
| Catalog unavailable | 1440 and 390 px on the standalone Product Detail route with an unavailable fixture catalog. Branded recovery exposed Try again and Browse collections. |
| Studio leave guard and local save failure | 1440 and 390 px in real Studio. Synthetic signed-in state and a forced storage failure. Escape restored focus and preserved the prompt. |
| Sonner semantic variants | Success, info, warning, error and loading passed at 1440 and 320 px in the internal component check. This check supplies no customer screenshots. |
| Interaction | Escape and focus restoration, trapped underlying interactions during a dialog, duplicate-confirm clicks, pending and failed states, narrow bounds, mobile dock clearance, reduced motion and Cart Back restoration. |
| Before and after | Real Cart route at 1440, 390 and 320 px shows the wider receipt, checkbox label, thumbnail treatment, Ruby CTA and selected count. The captures use different synthetic selections and illustrate visual changes. Same-state financial parity has its own assertions. The evidence package holds the PNGs and execution manifests. |

Checkout and Payment fixtures are scoped to loopback and intercept application calls. The released Gateway, Commerce, provider logins, live OTP delivery, SMS, order cancellation, device keyboards and PayOS settlement require their own evidence. The tests do not authorize or exercise production writes. The capability gates for larger live orders, official invoice data and shared source remain as supplied by existing backend contracts.

The checked-in runners are `scripts/quality/capture-private-salon-p2.mjs`, `scripts/quality/capture-private-salon.mjs` and `scripts/quality/capture-signature-receipt.mjs`. Use a local runtime and pass its origin and a writable output directory. The P2 runner’s third argument selects the scenario group. Its catalog scenarios need a seeded local catalog, and `guards` needs a standalone production runtime with its default QA restrictions.

## Remaining acceptance gaps

The route inventory is broader than the browser scripts. Legacy Claims and consultation completion, invitation redemption, Memory editor and WebAR hardware, protected order-personalization save and all keyboard/screen-reader/browser combinations require acceptance with the corresponding authorized fixtures or services. Deployment and Phase P3 remain pending review.

# Memora web handoff

The signed-out Claims and consultation screens share action sizing. Keep secondary actions as tall as the primary arrow action, including when they stack on small screens.

## My Designs · N

Quote ready keeps Revise in Studio below each tab and uses the same navy action and gold arrow as the other Studio states. Search retains its magnifier and expands in place. Enter applies the query. Escape returns focus without painting a ring or underline on the trigger. Tab resumes normal visible navigation. Idle models drift independently on an 8–10 second cycle, capped at 6 CSS pixels each way. The arcball tracks this offset. Holding one model pauses only its own clock. Page transitions and focus changes pause the group. Reduced motion, hidden documents and offscreen canvases stop the idle loop. Only page transitions generate a wake.

Guest opens a full-width My Designs sign-in screen. Completed designs confirm the ring name and lock before sending a quote request. Quote ready opens Quote details by default with a persistent total, Buy now and Add to cart. Only My Designs offers revision from the breakdown. Cart displays a read-only quote. A missing breakdown leaves the quoted total visible without inventing line items. The current fixture supplies itemized amounts for Éclat. Design progress and mutations still need a live provider.

The active tab indicator follows label position and width. Panels crossfade with a short vertical shift and inactive controls are inert. Only the outer panel can scroll, including when the brief is long. Ribbon hover and keyboard focus share motion. Reduced motion skips travel.

Panel A now uses a warm ivory fade, a silk edge, larger type and the N.2 status ribbon. Specifications shows the ring configuration. Design brief shows the prompt tied to the selected shape generation or the unchanged confirmed review before generation. Custom designs based on a preset can supply the approved text in the active ring's `confirmedRevision.prompt`. The gallery supplies seven mock briefs. The local preset workflow does not yet write consolidated prompt text. If unavailable, the panel states this explicitly and never substitutes a chat turn. W2 is the selected water shader. The projected shadow is set to 30% of the original intensity. The W2 study in Gallery offers 0 through 100 in steps of 10 for the overview and focused view on desktop and phone.

Rotation uses the Product Details virtual sphere in screen space. The camera stays still and the selected model rotates around its own pivot. A downward drag at opposite edges produces opposite rolls. A drag through the centre tilts the model.

Integrated `origin/dev` through `e66a982`. Studio, RingJourney, product details and My Rings loading use the new FE changes. `/account/designs` and `/cart` retain their separate routes and loading states. Unpaid orders live in Orders. The quoted purchase actions use the existing design progress boundary with isolated QA fixtures. The real provider is still unavailable.

My Designs has one water view. Selecting the name or ring moves the model to the left on desktop or above the details on mobile. Escape or My designs returns to the same group and orientation. The detail menu offers rename, copy and delete for eligible drafts. Page controls and rotation unlock as the labels finish appearing, independently of the water settling.

The selected treatments are N.2 (status ribbons above names) and A (details over water fading into ivory). On a page turn the descending rings displace the surface locally. Only the emerging rings throw a few low droplets. Rotation, focus and idle views stay still. Reduced motion bypasses the water transition. Use Preview-Gallery.cmd to open the interactive gallery in Chrome and launch My Designs or Orders from Video. Opening index.html directly keeps the gallery offline.

The signed-in collection at `/account/designs` shows up to four Custom designs per page. Drag or use the arrow keys to turn a ring about its own center. Type in search and press Enter or use the magnifier to apply the query. Search ignores Vietnamese accents and combines with one status filter. Only a change of visible designs emits waves. The gallery fixture has seven Custom records, five shapes exported from concept N and two catalog reference shapes. It runs in an isolated browser context through `Preview-Designs.cmd`. No mock records are served by the app.

## Shopping Bag empty and unavailable states

CartLayout keeps the H.6 cover for the selection, loading, empty and recovery views. EmptyCart and CartError share the gold thread and bag illustration. Keep retry and session recovery actions independent. Cart and Orders ring artwork, the saved engraving and My Rings previews have no visible source or version captions. Keep version history, accessible image descriptions, missing-preview feedback and reference warnings.


## Shopping Bag H.6 and Order Details

The specifications and quote dialogs share the H.6 ticket artwork. Quotes show one rule above the total, then a Studio revision link. Shared Design Code creation and redemption are removed from the shopping UI. An existing read-only preview link is separate. The API adapters are legacy. The bag footer offers Continue shopping and Ask Memora AI. The nine retired deposit captures are in the gallery archive. Older deposit deep links remain for recovery.

Shopping Bag H.6 is implemented at `/cart` for account and guest carts. Open `.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#shopping` for captures from the web app. The original prototype remains in Concept → Giỏ hàng. Preset and quoted Custom each have an icon and label. Selecting rings works across pages of five. Open specifications from the ring, or remove rings from specifications or the selection bar. My Designs stays in the navbar.

Run `node ../.workspace-artifacts/customer/cart-studies-20261230/verify-bag.cjs` from `memora-web` against the local build on port 5176 with multi-ring checkout enabled. The isolated browser fixture supplies 12 account rings including priced Custom revisions and three Guest presets. Review quote in Cart is read-only. Only My Designs offers Revise in Studio. The mock covers the cart UI only. Creating a new revision with the original blank and requesting another quote in Studio still require integration.

In the web app, both delivery calendars show “Either” with “Morning or afternoon” for `FLEXIBLE`. Fingerprint cards omit redundant consent notices. Pending consent still requires review, and only accepted rings enter the fingerprint flow.

## H.5 · Current design target

Checkout creates an order before payment. Orders lists unpaid and paid orders for the authorized account or verified guest. Only a verified deposit releases fulfillment. Preset has no draft or autosave. Shopping Bag contains explicitly added Presets and priced Custom designs. Only the bag supports multiple selections. My Designs contains only Custom in progress, complete before submission, awaiting quote (specifications only), quoted, or rejected as infeasible by Jeweler. Open a higher revision in Studio with the same blank and editable other choices. Keep old versions immutable. Payment and receiving methods are selected at checkout, with address only for delivery and no slot. Keep receiving read-only until Ready for handover after QC, then automatically ask to keep or change the method in Order Details. Schedule only confirmed home delivery.

See [Shopping workspace](mf01/SHOPPING_WORKSPACE.md) for the customer states. Earlier implementation evidence is historical.

**Prototype.** Open `.workspace-artifacts/customer/cart-studies-20261230/Cart-H5.html` under MEMORA. Use #designs for My Designs, #order814 for an unpaid order and #order813 for the post-QC decision. Review quote opens a separate Studio handoff study. The project gallery contains 16 H.5 scenes at 390 and 1920 px. No production UI, order creation API or payment behavior changed in this study.

**QA.** Edge with synthetic, session-only data. Checked 320, 390, 768, 1280, 1534 and 1920 px. Checked keyboard selection and removal, direct Studio checkout, same-order additions, an unpaid order in Orders, the QR dialog, read-only receiving before QC and both receiving choices after QC. Full Studio editing, real price issuance, live booking and settlement are outside the prototype.

## Cart H.4 · superseded visual study

[Shopping workspace](mf01/SHOPPING_WORKSPACE.md) describes the updated target. Studio works on one ring. A submitted Custom revision stays read-only in My Designs as **Awaiting quote**. Manager issuance leaves the priced revision here. Add to cart puts it in Shopping Bag. Buy now checks out just this ring. Review quote explains the breakdown. Editing and requesting a new price advances the revision. Checkout can include multiple quoted Custom rings and Presets together.

Open `.workspace-artifacts/customer/cart-studies-20261230/Cart-H4.html` from the MEMORA workspace or see Concept → Giỏ hàng in the QA gallery. Offline prototype only. The Manager action and amounts are illustrative. Production integration, persistence and payments remain outside this study.

Edge checks passed at 320, 390, 768, 1280, 1534 and 1920 px. The separate keyboard check covered selection across pages, tabs and sorting, two Custom rings, mixed checkout, resource reuse and quote revision. Gallery checks opened 13 states at both 390 and 1920 px.

See [Studio checkpoint and transaction handoff](mf01/STUDIO_STATE_HANDOFF.md) for local recovery, Review blockers and verification by scenario.

## Order details · 2026-12-30

The balance action is in the hero for account and guest orders. Order summary keeps the transaction history and invoice. The illustrated receiving card stays with the activity log, regardless of which action the hero targets. Production record expands below the events. Fingerprint guidance identifies each unfinished ring and links to Studio once its source is ready.

Home delivery offers scheduling on the receiving card and in Delivery details. Both use the same appointment availability. The optional addressLabel and recipientLabel are provisional order-scoped display fields, supplied only in isolated fixtures until the new backend is confirmed. MF03 limits ordinary booking to 30 calendar days starting tomorrow before 16:00 Vietnam time, or the day after tomorrow from 16:00. Editing a paid date closes at 16:00 the previous day. Only display available windows for the selected date. A date-only response still supports booking by day. The AM, PM and FLEXIBLE options are a provisional frontend contract tested against fixtures until the new backend is confirmed.

Initial booking and rescheduling share Schedule Delivery D. The selected date and time appear over the silk skyline. Changing the day clears the previous time. Show landscape choices only for windows offered on that day.

In transit, opening Handover Code G requests the recipient code for the current delivery attempt. Render its six digits as a string, including leading zeroes. The QR uses the same value, with four clear modules on every side. Closing the dialog removes the code. This presentation is specific to home delivery. Do not display a store pickup token as text.

## Deposit and delivery · 2026-12-30

For live checkout, Customer and verified Guest review the rings, recipient, receiving method and product-only 50% deposit in one place. Pay deposit saves the checkout and opens the PayOS dialog after the server validates the reviewed amount. Place order & pay later opens the new order without creating a payment. Resuming from Orders or reloading the URL never replays that click. Contact details stay in the original checkout component tree and are omitted when the resumed response lacks them.

The PayOS dialog shows validated bank data and the expiry of the transfer link only. The deposit has no displayed deadline. Seal the envelope only after a matching payment confirmation or verified post-deposit order state. The separate development SMS simulation does not initiate transfers.

MF01 records the recipient and delivery address with an estimate. MF03 schedules home delivery after all pieces pass QC. A booked delivery only shows replacement fields after **Change recipient**. Production record shows the authorization time and design versions separately from the visible order activity.

## Shopping and orders · 2026-12-30

The customer-facing Orders collection starts at verified deposit. An earlier checkout reference identifies a payment attempt, not a paid order. Preserve a recovery path for verified guests before removing unpaid references from Orders. Keep the post-QC balance in Orders. Only purchased rings with completed handover belong in My Rings. A verified gift grant must not reveal the purchaser's order.

Customer and verified Guest can see all their orders immediately after checkout. An unpaid order can open the same PayOS deposit dialog as checkout. Opening an order alone never starts a transfer. Old Cart deposit links redirect to Orders and retain the selected order and guest scope.

[My Designs](mf01/SHOPPING_WORKSPACE.md) lists only current Custom work for the signed-in owner. Statuses include work in progress, completed designs, read-only requests awaiting a quote, priced and expired quotes, and infeasible designs with an explanation. The shopping bag shows priced Custom revisions alongside Presets. Adding a priced revision to the bag requires an explicit customer action. The local gallery exercises this contract using fixtures.

The local checkout shows the product total, deposit, delivery estimate and balance. The optional estimatedDeliveryFee field is provisional. Without it, label the remaining product balance as excluding delivery. Store pickup is free. The integration with b374126 keeps both Cart artwork states, uses shared deposit validation for Awaiting Deposit, and forwards the optional Studio quote request callback to the draft. The quotation provider remains unconnected.

## Order flow audit · 2026-12-30

The [current mainflows](../../mainflows/LATEST/README.md) supersede earlier integration reports below. Use fixtures for pending contracts until the team announces the new backend. Never treat a preview as permission to charge.

- Presets use catalog pricing. Guest orders contain only unengraved presets. For Custom, the jeweler checks feasibility and the Manager quotes before checkout. Accept or decline there. After placement, retain pricing evidence for reference. Account and Guest order screens no longer request a Final Quote decision or an intermediate production payment.
- Calculate the deposit once on net products after discounts, rounded up to whole VND. Delivery is excluded. Only a verified deposit starts work. After QC settle the remaining order total including applicable delivery and adjustments. Check stage, amount and pricing snapshot before payment.
- SoundWave is final at attachment. Lock text before deposit. Only real fingerprints require a post-deposit step. After consent and in-store capture, allow scale and rotation at the fixed anchor and submit once. For mixed orders, keep these actions specific to FP rings.
- For home delivery, show the customer's six-digit handover code or its QR after departure. Keep the parcel code separate. The first customer retry is free. No redelivery payment is offered. Store pickup remains a separate path.
- Obsolete post-order confirmation, rejection and paid redelivery routes return HTTP 410. Keep historical transactions readable. Service claims have their own quotation flow.

See [QA coverage](redesign/QA_REPORT.md#mainflow-reconciliation--2026-12-30) for fixture coverage and integration limits.

## Order dialogs · 2026-12-30

Ring specifications and version history share the two-notch ticket with a softened silk edge. Keep the active version first. Verified guests see the preset specifications available for their ring. Keep design history scoped to the account flow.

Use the silk receipt layout for pending and paid transactions in both flows. The guest invoice uses the same artwork with a parchment seal. Quote feedback and fingerprint consent share the centered seal with ivory silk crossing onto the light surface. Keep the blue background clipped separately so it cannot hide the fabric. OrderSeal draws the decorative gold engravings and uses unique SVG identifiers. The adjacent text carries the status.

## Order detail rendering · 2026-12-29

ReceivingCard derives the illustration and small status icon from the same state as the visible text. Reserve the sealed gift for delivered orders. The open boutique indicates pickup readiness and the checked bag confirms collection. Keep decorative SVGs hidden from assistive technology.

Keep the same navy silk and fine gold outlines across all eight receiving states. Use the Memora symbol and wordmark from public/brand for the van and flat-roof storefront. The clock, calendar, movement lines, payment card and bag details communicate the state alongside the text.

Keep the delivery or pickup card beside activity. Show dispatch only on an explicit transport status. Pickup is separate from delivery and does not require an appointment under MF03. The separate order-wide invitation opens the AI drawer directly. The floating launcher yields while that invitation is visible. Demo transit codes are UI fixtures pending the replacement backend contract.

The hero and Your rings use the same showroom lighting and reuse catalog reads and loaded GLTF assets. Each visible ring has independent rotation. Only the current group of up to three mounts live viewers near the viewport. During a page change the previous group exits over the incoming posters. Use the matching light portraits in public/image/order-rings/showroom for loading and fallback.

The vertical selector and itemized prices share the same page. The progress arc shows the current stage. Order activity lists recorded events in reverse time order. Guest activity reads only the verified guest order. Account Transactions remains available with an explicit empty state. Guest transactions require payment access.

## Customer recovery screens · 2026-12-29

Direction C uses a full-width silk backdrop and a subject for each of Claims, Memories, Consultation, Shopping bag and saved cart designs. Keep the support drawer compact. The full consultation page and the floating AI chat share ConsultationWorkspace. Profile links to the full page, which also serves as a fallback for the drawer.

The saved design sign-in prompt belongs to `/design/edit/[draftId]`. An account draft that still requires authentication after session recovery preserves its return URL. A readable draft opens Studio directly. This page does not collect a fingerprint or reopen a paid order.

After deposit, fingerprint placement belongs to the selected order ring and version in `/orders/[orderId]/personalize`. Only scale and rotation are in scope after capture. The first successful SoundWave attachment in Studio is final for both preset and custom rings. After the 50% deposit, the jeweler can proceed without another recording or approval from the customer. Orders no longer accepts SoundWave uploads, recovery, placement changes or review submissions. Legacy links return to the order. Fingerprint previews use a separate read-only route. Keep order history, quote previews and authorized playback available.

Use mainflows/LATEST and the agreed Studio flow above for new work. Historical notes, published v1 consent text and legacy draft fields do not authorize reopening SoundWave. The Studio team owns the initial attachment and its persistence across draft resumes.

## Customer ring lighting

Orders (including guest and search), Order Details and My Jewelry share the live `OrderTurntable`. It and the Memory AR viewer use the `showroom` reflection environment in `public-ring-canvas.tsx`. Keep Studio presets, metal values, static images and thumbnail captures separate. For visual QA compare yellow, rose and white gold, including the inner engraving and a rotated view.

Edge on an isolated Webpack dev copy with fixture orders and local GLBs covered Orders and Order Details at 1920, 390 and 320 px, plus desktop search, rotation and a two-ring order. Captures are under `.workspace-artifacts/customer/ring-lighting-qa`. Focused ESLint and TypeScript passed. My Jewelry and AR share this lighting but were not exercised end to end.

## MF01 and MF02 · 2026-12-30

For Preset and Custom, Studio warns before adding SoundWave and locks the first successful attachment, including on draft resume. Verify Text and lock its content, font and placement when the Catalog price is confirmed or the Custom request is sent. Only Custom needs Jeweler feasibility review, a Manager quote and customer acceptance before checkout. Every order requires a verified deposit of 50% of the net product total, rounded up once per order to whole đồng and excluding delivery. No second quote, intermediate payment or Manager engraving approval follows it. Only rings with Fingerprint require customer action after deposit. Staff and the customer select the final sample in store with consent. The customer can keep or adjust only scale and rotation at the locked anchor, then submit the real derivative once per ring. Other eligible rings can proceed independently. Manager assigns work and performs Final QC. [Service combinations and exceptions](../../mainflows/LATEST/README.md). This is a documentation change. Earlier Audio Studio, deferred upload and review behavior below describe previous implementations. The Studio team owns the warning. Orders should expose only outstanding FP actions.

## Order Details · 2026-12-29

Account and verified guest orders use study D below the existing timeline. The receipt groups the amount, price breakdown, transactions, any older quotes and the invoice action. Show three rings per page. Only paginate prices when invoice ring numbers match the complete set of order rings. Keep aggregate costs intact. Guest tracking uses its available quote and invoice summary. Payment and receipt actions retain their original access checks.

## Order timeline · 2026-12-29

## Studio entrance and sound

Studio uses a paired veil on arrival, three seconds of gateway video and a separate directional reveal. The speaker control enables a local score and interaction cues for the current session. Audio pauses outside Studio, on hidden tabs and during SoundWave input. See `docs/mf01/STUDIO_SURGICAL_REFINEMENT.md` for the scoped Edge checks.

## Soft Precision V2 · Phase 01

Hợp đồng CTA theo vai trò, bề mặt và mật độ đã được ghi trong [Soft Precision V2 Phase 01](redesign/SOFT_PRECISION_V2_PHASE_01.md). Phase 02 dùng chung nền tảng Button và cần duyệt riêng trước khi triển khai.

## My Rings

My Rings uses the protected account routes `/account/rings` and `/account/rings/[physicalId]`. Existing bookmarks redirect to those routes. Ring actions use the authorized physical identity, and Order Detail owns the order, payment, invoice and handover data. See [My Rings QA](redesign/MY_RINGS_QA.md) for the isolated tests and [the ownership handoff](redesign/MY_JEWELRY_PHASE_01.md) for the remaining Gateway contract.

## My Designs Concept D

Giỏ hàng, My Designs và Orders là ba trang riêng. [Bảng trạng thái](mf01/SHOPPING_WORKSPACE.md) mô tả cách tiếp tục thiết kế và thanh toán.

My Designs now includes the actionable draft group and a Design Theatre for loaded previews on the current page. See the [Concept D handoff](mf01/MY_DESIGNS_CONCEPT_D_HANDOFF.md) for scope, evidence and unresolved data associations.

## Luminous Commerce Final

The follow-up [My Designs interaction refinement](mf01/MY_DESIGNS_INTERACTION_HANDOFF.md) records the approved compact list, shared Orders filter, full-row hover and Studio return checks.

My Designs and Shopping Bag use the scoped Luminous Commerce layout. See the [implementation and acceptance handoff](mf01/LUMINOUS_COMMERCE_HANDOFF.md) for the HTML reference, browser evidence and unavailable commerce states.

## Commerce V4 implementation history and navigation

Commerce V4 Phase 00 đã ghi nhận baseline My Designs và Shopping Bag trên `beccc86`. Phase 00 chỉ audit. Xem [authority map và gate từng phase](mf01/COMMERCE_V4_PHASE_00.md) trước khi triển khai tiếp.

Commerce V4 Phase 01 đưa draft Original và Preset hiện có vào cùng lớp dữ liệu My Designs, giữ scope chủ tài khoản, phân biệt bản phục hồi với bản đã lưu và ràng buộc lịch sử order với đúng revision ở tầng projection. Kiểm tra [kết quả và giới hạn Phase 01](mf01/COMMERCE_V4_PHASE_01.md) trước khi duyệt Phase 02.

Commerce V4 Phase 02 cập nhật ba phạm vi My Designs và preview thích ứng desktop/mobile trên cùng dữ liệu draft. Xem [báo cáo Phase 02](mf01/COMMERCE_V4_PHASE_02.md) trước khi duyệt Phase 03.

Commerce V4 Phase 03 bổ sung tìm kiếm, lọc, sắp xếp, phân trang và khôi phục trạng thái My Designs theo tài khoản. Xem [báo cáo Phase 03](mf01/COMMERCE_V4_PHASE_03.md) trước khi duyệt Phase 04.

Commerce V4 Phase 04 cập nhật bố cục Shopping Bag, hàng sản phẩm, Folio và checkout dock trên dữ liệu Cart hiện có. Xem [báo cáo Phase 04](mf01/COMMERCE_V4_PHASE_04.md) trước khi duyệt Phase 05.

Commerce V4 Final hoàn thiện các phần có thể triển khai của master Phase 01–06 trong cùng một lượt. Xem [kết quả QA, bảng acceptance và hợp đồng còn thiếu](mf01/COMMERCE_V4_FINAL_HANDOFF.md).

Theo yêu cầu tiếp theo, navbar desktop hiển thị My Designs giữa Studio và Orders. Menu thu gọn vẫn dẫn đến cùng thư viện và đánh dấu mục đang mở.

Sau khi hợp nhất với `origin/dev` tại `332b855`, Shopping Bag dùng code Cart, Folio và quy tắc chọn sản phẩm của bản pull. Báo cáo Phase 04 và V4 Final ở trên ghi lại kết quả trước khi hợp nhất. Mục Orders trên navbar dùng route `/orders`. Kiểm tra local ở 1440, 390 và 320 px xác nhận trang My Designs và Shopping Bag hiển thị, mục My Designs báo đúng trang đang mở và liên kết Orders dùng route mới. 22 test tập trung cho navigation, Cart selection và Orders Gallery đã qua.

## Customer recovery states · 2026-12-28

Orders uses the same light stage for account and verified Guest access, empty lists and blocking failures. Keep the selected order in view when search returns no matches. Refresh and document failures stay near the affected content when a verified overview is available. An empty filtered page must be checked against the first unfiltered page before showing a first-purchase message. An empty verified Guest list offers a change of email and skips the invitation to link orders.

Use the story layout of CustomerState for blocking states in a contained workspace, and inline or compact feedback where content remains usable. Claims, Memories, Consultation, Privacy Requests, the shopping bag and design entry points use the shared treatment. The local customer gallery has separate order-states and customer-states groups.

## Orders selection and motion · 2026-12-28

Replacement words fade on their final baseline. Only shared words travel between measured positions. Keep the full font height inside clamped titles and compensate the outer spacing with margins. Extending the clip edge on a multiline title can reveal accents from the hidden line.

Account and verified Guest orders share the same stage. Opening Find locates the selected ID after sorting and keeps its ring index. The results scroll independently of the controls. A pointer crossing the opening panel cannot switch orders. Keep the model positions keyed by slot so the canvas survives a change of order. Only a ready scene for the requested design is interactive. The two neighbouring orders can warm their first public model after 350 ms when data saving is off. A missing or failed model uses the thumbnail immediately. Slow loads show the thumbnail after 550 ms.

The stage transition moves the shared elements. Scoped GSAP tweens handle changes within each view, including ring arrangements, text and sorted rows. Shared words travel between measured positions, prices change as whole amounts and clamped lines use a crossfade. The live heading remains the accessible label. Reduced motion keeps the same selection, focus and controls.

Across orders, the outgoing WebGL pose is copied once on change. A soft wipe hands off to the incoming view once ready. Extra slots retire independently. Keep the live renderer on demand and avoid restarting an opacity or scale animation when readiness changes.

## Orders access · 2026-12-28

Use `/orders` for account orders and `/orders?view=guest` for Guest tracking. The proxy redirects old `/order-status` links with their query intact. Keep sign-in returns, Guest verification and delivery notices tied to the selected order. Same-path links need the post-navigation query check in `useOrdersLocation` because a router push can change the URL after render without a popstate event.

Signed-out account, checkout email and verification code screens share `OrderAccessScene`. The two rings are decorative artwork. The existing account session and separate Guest verification still control access to order data. Use the customer QA gallery for desktop and narrow-screen references.

## Order details · 2026-12-28

Keep the centering offset and search movement of the order preview in a single CSS transform. In Order Details the inline camera supports wheel zoom from its fitted distance down to 80% of that distance. A downward scroll at the original size continues to the order information. The order list and search preview remain rotation-only.

The order detail scene uses the concept's ocean-swell-soft.webp satin behind the model and a fine gold and blue guide above it. Finished and active steps retain their own gold glyph, navy face, gold edge and ivory rim. The active step adds an open perimeter and visible progress text. Upcoming steps use a pale background. Reduced motion leaves these cues intact. Keep the detail screenshot for a rotated ring full-page, with the same order sections visible as for the first ring.

Reuse the running development server at localhost:5176 for the external gallery. Starting a second Next development server on another port in this worktree still competes for .next/dev/lock. Preview-Orders.cmd in the customer gallery opens an isolated sample in Edge while the app is running.

Order document dialogs share the Orders typography, pale blue and ivory surface, and a ribbon motif at larger widths. Consent and quote feedback use the same heading and button treatment. Approval, payment, download and guest access rules are unchanged.

The account and verified guest views share the light Orders background, curved progress indicator, ring viewer and summary. Opening a detail from Orders preserves the selected ring by item number in browser history. A direct visit starts with the first available ring. The viewer supports rotation for matching 3D assets and keeps a still portrait when a matching model is unavailable.

The journey skips engraving for preset orders. Only a standalone payment can appear in the opening scene. Confirmation, quote and other required tasks keep their own actions. Ring specifications, price breakdown, transactions and documents remain in the order. Access to version history stays with the account holder.

Review the Order Details and Guest sections in the single customer QA gallery at 1920 px first. Captures use isolated fixtures. The current backend is still legacy.

## Source of truth · 2026-12-28

For new UI without a matching API, use isolated synthetic data based on LATEST and confirmed decisions. Identify it in QA evidence and keep live customer data separate.

The user confirmed that all available backend code and API behavior are legacy. Follow [LATEST](../../mainflows/LATEST/README.md) and the [Customer Web rules](../AGENTS.md#product-and-data) until the user explicitly announces the new backend. Existing integration and QA notes below document implementation history. They cannot establish guest eligibility, payment requirements or the new API contract. Guest orders are non-engraved Catalog Presets with verified checkout email. Text alone requires sign-in. Additional stones are Custom and require sign-in.

## Orders, Guest Tracking and Order Details rebrand

Verified guests and account owners share the Orders stage, carousel, multi-ring preview and search. The status next to the price uses a label, icon and tone. The carousel hides arrows whenever all orders fit and there are no other pages. It keeps the selected order visible when the viewport narrows. The regression suite is `tests/orders-reel.spec.ts`.

Guest navigation retains `view=guest` through filtering and opening an order. The preview reads batches of up to 12 via the verified guest endpoint. It includes the size when supplied on the guest order. Missing totals stay hidden. Design review state and quote identifiers remain account-specific. Guest verification, account linking, guest claims and ending access remain separate controls.

The light stage fades to solid ivory above the carousel. Find an order uses a navy button and guest tracking uses an ivory button. Order search and guest tracking share the select menus and calendar in `components/account/orders/order-fields.tsx`. The calendar uses the Vietnam date for Today and keeps selected days as date-only values. Ring selection works across the full order, including the rings outside the visible group.

The Orders stage defaults to ivory and Glacier blue. The existing `.dark` ancestor restores Midnight. The desktop carousel shares its full width evenly among three, four or five orders. The gallery starts with those three sizes and has a matching dark comparison.

For Account Orders, review 1920 × 1080 first. A group shows up to four independently rotatable rings with different camera angles. Selecting a ring updates its caption in place. The same canvases move into search. The extra-count control advances to the next set and the last set links back to the first. The carousel shows up to three stills and counts the remaining rings separately. These are display limits only.

Account Orders opens on the selected ring in 3D. A finite thumbnail carousel selects an order. A separate selector reaches every returned ring. Find an order moves the existing canvas and caption beside a searchable list with status, date and amount filters. The list matches the order reference or any available ring name. The row returns to the stage and the arrow opens Order Details. A missing or incompatible Catalog model falls back to a still preview. The history endpoint covers up to 120 orders. Larger histories support page-by-page browsing and search within each page. [Orders captures](../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#orders)

Guest Tracking pairs the campaign artwork with email verification on Glacier. Verified guests see Catalog ring previews in their list and order details from the order's recorded template and variant. The Guest BFF reads artwork for the visible page in bounded batches through the existing guest session and returns only display fields. A neutral drawing covers missing Catalog references. [Guest Tracking captures](../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#guest-tracking)

Order Details opens with a full-bleed Midnight spread. A silk strand joins the milestones. The champagne section reaches the ring that marks the current stage, with a contrasting cooler section ahead. Each milestone has its text label below the strand. The next action and consolidated Order Summary precede the full-width ring display. Documents & activity gives the invoice a prominent download and switches between available records in place. The create-order contract and downstream personalized flows retain their own limits. [Order Details captures](../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-details)

The presentation-led direction and per-screen sequence are recorded in [Art Direction](redesign/ART_DIRECTION.md#customer-web--rebrand-direction) and the [Customer rebrand plan](redesign/CUSTOMER_REBRAND_PLAN.md). Verification is recorded in [Milestone QA](redesign/QA_REPORT.md#customer-rebrand--orders-and-guest-tracking).

View specifications opens the selected ring in both Order Details views. The verified guest dialog uses the order's available Catalog image, template name, material and size, and opens without a separate read. The owning account's dialog also shows current configuration and a history tab when the ring has earlier versions or certificate records. History pins the backend-designated current version. The Gateway requires account access for the separate ring details and version reads. Existing ring URLs and the current post-deposit Studio return destinations still resolve through Your Design. [Ring specifications captures](../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#your-design)

The specifications dialog shows an Engraving Studio shortcut for an eligible ring with remaining engraving work. The shortcut currently reveals its availability message. Once the revised Studio is ready, connect it with the verified order, ring and current version, and return to the same ring in the order. Check draft recovery, status and replacement sources in the new Studio before retiring the compatibility view. [Customer rebrand plan](redesign/CUSTOMER_REBRAND_PLAN.md#studio-handoff-from-order-details)

Order Summary presents the current total, balance and price breakdown. Review of an actionable quote or an earlier version opens inline. Each payment row opens one dialog with its status, amount and an issued receipt PDF when available. Older receipt links open the same dialog. The verified guest invoice remains available from Order Details. [Payment and document captures](../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-documents)

## Collection curtain, route handoff and Digital Memory spread

The storefront mounts the Collection curtain on the pending route and reuses the same panels after the Cabinet commits. A direct entry renders the panels closed. Two animation frames separate readiness from the start of the existing door motion. History, chapter anchors, reduced motion and the dedicated Studio passage retain their separate entry behavior.

The shared destination with a pending skeleton uses that cover's exit as its reveal. Ready routes without a cover can use the shared opacity motion. The reveal owner persists across Suspense updates, and only matching local skeleton regions crossfade. This removes the second whole-page fade after a route already painted.

Digital Memory gives the poster spread more scroll travel and eases input to its current pose. The inner pair moves first and the outer pair follows. Gallery CSS transitions begin after both pairs land. Four neighbouring images decode on approach, and the gallery animates transforms and opacity while cruising through the spread. Touch still opens by button. [Motion ownership and scope](redesign/MOTION_SYSTEM.md#route-arrivals)

Local Edge checked the same closed panel through a held Collection request at 1440 and 390 px and Back/Forward restoration without a replay. A held Profile request used only the pending cover at 1440 px and with reduced motion at 320 px. The Memory spread reached both final poses after desktop scroll and a 390 px tap. Browser samples confirmed that the gallery transitions were disabled during the spread. Scoped ESLint and all ten navigation tests passed. Repo TypeScript still reported the four existing errors outside these files.

## First-use Landing motion and route arrivals

The Landing menu reserves its artwork geometry and requests the desktop WebP at low priority before the menu opens. The gold avatar keeps its own surface without a second hover or current-page disc. The curtain translates the photo and content directly, shares the silk outline between its two fills and publishes its state only when it changes. Chapter II keeps its existing scroll-driven poster visible during the curtain. Its 3D preparation and initial mount wait until the chapter is nearby, the curtain has cleared and scrolling has paused. The existing readback, retry and live-pose handoff remain.

The first-use pass verified Landing → Profile on desktop and touch layouts. The current route handoff and Collection curtain ownership are described above.

Local Edge verified Landing → Profile, menu opening and Escape, the avatar treatment at 1440, 390 and 320 px, and live Chapter II after the curtain. The desktop dev-server comparison used software WebGL. In that sample, first-menu scripting time fell from 192 to 100 ms and first-scroll scripting time fell from 3550 to 230 ms. The browser still dropped frames under software rendering. These are local cold-start samples without field performance data.

## Profile session and storefront route motion

Profile and the navbar reuse a short-lived, per-tab account presentation snapshot and share concurrent session reads. The Account BFF still validates its HttpOnly session and fetches missing account details. Cross-tab changes and completed writes invalidate the snapshot. A warm Profile draws the workspace immediately and rechecks in the background. A cold Profile uses the existing skeleton. A contextual sign-in resumes its destination after the session check settles.

The navbar interpolates icon widths, group spacing and the shell tint on the existing compact progress. The scroll thresholds and menu timeline remain. Shared route covers and local loading states fade across transaction screens as well as discovery. Shared arrivals use a 190 ms opacity reveal where there is no dedicated handoff. [Prior and shared route motion](redesign/MOTION_SYSTEM.md#route-arrivals)

Edge on the local dev server checked expand and compact at 1440, 390 and 320 px. A synthetic signed-in profile rendered before a delayed session response. The browser exercised Cart and Orders arrivals, Back to Profile, cold guest sign-in and reduced-motion navigation. Scoped ESLint and the eight account-client tests passed. The full suite passed 728 of 730 tests, with failures in the order-ring Memory expectation and the guest session response expectation. Repo TypeScript reported four errors in the unchanged consultation, public estimate, published designer and guest-session client files.

## MF01 · Studio pending edits and My Designs

My Designs now uses an adaptive Private Collection layout with full-width browsing, a desktop preview pane and a dedicated narrow-screen detail view. The same account-scoped selection and scroll are available on return from Studio or browser history. See the [workspace verification](mf01/CUSTOMER_JOURNEY_COMPLETION.md#my-designs-adaptive-workspace).

Original and Preset share pending-edit resolution and owner-scoped draft recovery. Studio can replace an expired SoundWave layout with a validated sample or remove only that layout and defer audio intake. Custom From Preset Review manages active requests per ring and keeps catalog references separate. My Designs shows the selected Original shape through the protected asset endpoint when available and identifies Preset reference images. Eligible Presets prioritize Add to bag and Custom Review prioritizes Save design while the quotation service is unavailable. Legacy Checkout places the order before the customer reviews the server-confirmed deposit and confirms payment. See the [customer journey handoff](mf01/CUSTOMER_JOURNEY_COMPLETION.md) for verification and integration requirements.

## Studio · B + A architectural reference

The [Studio Surgical Refinement handoff](mf01/STUDIO_SURGICAL_REFINEMENT.md) records the Original and Preset changes, browser evidence and remaining integration limits.

Original Design uses the original B artwork from `MEMORA_Studio_BA_Reference.html` for entry, guiding, direction ready, private notebook, prompt review, generation and recovery. Original and Preset share the A workbench artwork, horizontal progress, Studio appearance toggle, safe-zone proportions and panel styles. The ten photos are checked-in WebP files behind the shared scene map. The implementation uses the web project’s Tailwind v4 and scoped CSS modules. The reference inspector and scripted fixture controls were excluded.

The stage is shared across Shape Preview, Material, Gemstones, Ring Size, Personalization and Review. The existing configuration controls, scroll restoration, viewer commands, draft ownership and eligibility continue to drive those screens. In Original Design, Refine this shape opens the existing dialogue beside the selected preview. Exact prompt confirmation and generation use B with the parent canvas kept mounted but hidden. The displayed study supplies the parent revision and shape direction. Meshy produces a separate candidate from the confirmed text or permitted reference images. Preset’s shape-generation capability remains gated. Local browser checks used an isolated draft and sample GLB. Live shape generation remains outside that verification.

On desktop, one A photograph spans the model stage and settings. The original wall and arch provide the transition. Narrow screens keep the photo with the model and use the theme’s paper surface for the stacked settings. B keeps a readable wall behind the composer and dialogue. The shared preview grid places available fitting modes in a slim keyboard-accessible rail to the left and centers the zoom tools under the ring. The header holds the current design name and back arrow. Original Design keeps inline rename and its existing draft save behavior there.

Material, Shape Study, Ring Size and the Gemstones overview keep shorter content and actions together on desktop. Material shares a responsive swatch rail and a visual profile, and Original Shape Study uses the selected revision’s prompt and preview data. Original Gemstones presents Pure band and Add a gemstone as distinct options. Longer editors retain the dedicated panel scroll area.

Studio footers share the Ring Size button proportions, with an outlined secondary action and a flexible primary CTA. The same action primitives serve Original and Preset chapters and their placement editors.

Ring Size shares a circular editable readout across the Original and Preset workbenches. Its graphic responds to the selected size while the measurements come from the MEMORA chart. Continue validates and confirms a supported size before advancing.

The Studio Personalization overview lists engraving services with visible selection controls and an individual setup action. Original supports multiple selected services. Preset retains its published catalog package constraints.

The desktop workbench uses the available viewport below the header and progress. Long setting editors scroll inside the panel body. In a 1440×900 browser session with an isolated Original fixture, opening Add a gemstone and scrolling through its options preserved the same canvas element and the same stage and header bounds. Returning to Material kept that canvas mounted. At 1366×768, placing and confirming a sample stone kept that canvas mounted without increasing page height.

The prompt keeps one artwork and a stable composer while the Design brief grows. Turns use the labels “You” and “Memora”. Both Studio gates use the historical passage video and directional reveal at a combined target of 3 seconds of motion. A delayed Collection arrival keeps its Studio entry context after the loading feedback expires. See the [motion and dark contrast evidence](mf01/STUDIO_SURGICAL_REFINEMENT.md#follow-up--shape-dialogue-and-motion).

## Preset Studio · Shared atelier settings

Preset Studio uses the same ruler and desktop grid widths as Design New, the same metal cards and size ruler, and the shared gemstone cards and Signature Atelier editors. The shared primitives retain their original defaults for Design New. Preset filters materials, sizes and gemstones to its published catalog and keeps its fixed gemstone settings. The only prompt entry is Shape, with the catalog block and references preserved.

Text and font can be saved in the signed-in device draft as an atelier request. It requires quotation and never reaches catalog checkout as a purchased service. Preset-origin shape generation, arbitrary placements, combined production engraving and formal quotations remain capability-gated. Static source review only.

## CB-R1 · Shared shopping bag state

The existing Studio cart cache now provides the shared reactive snapshot for the storefront badge, Studio badge and bag counts on Cart. It keeps draft IDs and cart details in memory, coalesces reads, preserves confirmed counts during revalidation, and rejects reads invalidated by a newer write or session change. The browser verifies account identity through the existing account session client. The guest BFF returns an opaque scope derived from its verified HttpOnly session. Cart details and scope are never broadcast or persisted. A full reload re-reads the active identity and cart. A confirmed receipt received before the first full snapshot triggers reconciliation without presenting that one receipt as the entire bag.

Add, duplicate, removal, editing, Design Code import, guest claim and order placement notify the shared cache. Confirmed IDs update a known bag immediately. A claim publishes the returned account cart, while remaining guest lines stay in the existing transfer surface. Checkout removes only the selected drafts bound to a verified order receipt and then re-reads the cart. The 24-draft request bound and the Gateway multi-ring capability switch remain.

## SP-R2–SP-R8 · Signature Atelier workspace and capability boundaries

Design Chapters V2 keeps the Pavilion, stage and shared ruler. The workbench owns the action footer and catalog estimate. The floating canvas price card and separate Design Overview were removed. Material and Size share the existing catalog swatches, size wheel, size guide and validators. Studio no longer fetches engraving fee previews on unrelated chapters.

Shape opens with the original reference and an optional local refinement request. The shared composer keeps the preset references pinned and directs material, sizing, gemstone and engraving requests to their chapter. Shape editing and placement use only the 3D view and restore compatible fitting modes afterward. The fixed-setting gemstone editor keeps its staged changes until Apply or Cancel. Changing chapters with a pending placement requires an explicit discard decision. An incompatible gemstone whose setting no longer exists can be removed after confirmation.

Personalization uses the existing Signature Atelier, demo Text tooling, verified FP/SW Memory eligibility and Keepsake editor. Eligible guests can sign in from the chapter while carrying their catalog selections. Review uses committed choices and the shared price display. It separates catalog checkout from quotation-required briefs and acknowledges successful bag adds with a toast. The original preset model and full review are available in the same workspace.

Preset-origin generation, verified supplemental regions and arbitrary engraving surfaces are still gated. SoundWave may be previewed locally now or supplied through the existing post-deposit flow. Production text/multi-service engraving, authoritative pre-deposit source transfer and formal quote submission need backend contracts. No unsupported variation, geometry, upload or quotation is shown as successful. The approved Design Chapters HTML was unavailable for source comparison. Verification was limited to source inspection and Git whitespace checks at the owner's request.

## SP-R1 · Design Chapters V2

Preset Studio opens on Shape from the general Product Detail entry. Specific catalog and refinement links open the relevant chapter. Shape, Material, Gemstones, Ring Size, Personalization and Review are independently accessible. Material and size reuse the published catalog controls. The editor keeps existing selections when the variant changes and flags conflicts through the existing validators. Review links back to the affected chapter. A staged gemstone edit must be applied or canceled before changing chapters.

Standard Preset Studio is available to guests. Private refinement and purchasing a ring with Fingerprint or SoundWave retain the account requirement. Valid catalog choices continue through the existing estimate, bag and checkout APIs. New workspaces start with one ring. Previously saved two-ring workspaces still recover, and existing Studio checkout handoff limits remain scoped to that legacy transport. Customers can configure rings separately and combine them in the bag.

Equivalent drafts resume automatically. For conflicting drafts, the Concept C dialog compares the current selections with the saved design before Review becomes available. A draft from another selection is retained. If both versions use the same device slot, choosing the current selections explicitly replaces that unfinished draft after a successful local write. Existing bag items and unresolved write safeguards are retained.

Live shape generation for a Preset remains gated by an immutable source/artifact contract. The Shape chapter keeps the approved blank and references and can save a direction locally. Supplemental geometry, advanced engraving placement and combined production services, device Memory transfer and formal quotation submission retain their existing capability gates. Only static source inspection was performed for SP-R1.

## SP8 · Signature Atelier source consolidation

Preset Studio keeps the independent Design Chapters. The unused Configure/Customize tab renderer and its dangling panel labels were removed. Each panel is now named by its own heading. The saved workspace mode and the separate cart-edit navigation are retained for draft compatibility. Chapter controls preserve desktop keyboard focus and support wrapping and 44px touch targets on mobile.

The 3D stage keeps its existing canvas and temporarily suspends fitted photos while editing. Engraving focus is scoped to the editor so closing it no longer clears the previous supported On Hand or On Model choice. Studio Review uses the shared PriceAmount for the estimate, ring subtotals and price rows. The catalog configuration rules, local brief save, Signature Atelier, Digital Memory, the original-design workspace and existing provider authorization remain in place.

Preset-origin generated artifacts and attachment revalidation, supplemental gemstone regions, production Text and combined engraving purchases, device Memory association and formal quotation remain contract-gated. On Hand and On Model depend on supported calibration for the ring and on model or image availability. The Design Chapters HTML was unavailable locally. SP8 follows the written brief and existing implementation. No runtime or visual verification was performed.

## SP7 · Preset Design Review

Review compares published catalog defaults with the working configuration independently of Product Detail handoff defaults. It groups catalog changes separately from applied atelier requests. The current preview retains the published shape. Pending ideas stay in the draft, and the existing catalog confirmation explains their exclusion from purchase.

Catalog review uses the existing estimate and cart/checkout actions. Applied atelier requests keep the device brief and block catalog purchase. Official quotation submission, technical assessment and Manager quotation remain contract-blocked. The custom review displays no estimated payable price or deposit. The Lunar display preview is not pricing authority. The approved Deposit 1 target is 50% of eligible discounted merchandise excluding delivery, and the documented pre-release 30% runtime policy remains a contract discrepancy. No payment calculations changed in SP7.

SP7 is source-reviewed only. Runtime and manual visual verification are pending.

## SP6 · Memory Invitation and Design Overview

Preset Studio reuses the shared Memory benefit and Keepsake editor. The invitation applies the published package eligibility and omits the no-extra-cost statement. Timing and letter status come from the existing owner-scoped device draft. The checkout inclusion flag is cleared when no eligible Fingerprint or SoundWave package is selected. Local content remains recoverable through the retained design ID.

Design Overview and Review share configuration rows. Overview adds the original preset and current shape, live estimate or quotation state, applicable issues and shortcuts into Shape, Gemstones, Engraving, Memory and missing standard size. Material changes go through Product Detail with the current compatible selection and the existing Studio departure policy.

Order Detail still authorizes editing after verified Deposit 1. Automatic device-draft transfer and official activation depend on the [Keepsake contracts](redesign/KEEPSAKE_ATELIER.md). Source review and Git whitespace inspection only.

## SP5 · Signature Engraving

Preset Studio reuses the catalog and demo swatches and the shared Signature Atelier. Catalog mode exposes the published package list. Selecting No engraving confirms removal when a prepared preview or Digital Memory is selected. Switching between eligible catalog services retains the Memory selection. Preview details are scoped to account, ring and variant for the life of the workspace. Audio remains temporary. Sample styles use the existing draft persistence.

Studio applies validated previews from the existing editor and shows a toast. Fingerprint capture remains in store after the first deposit. SoundWave uses the customer's locally processed audio or deferral. The authorized demo opens on Engraving and retains Text, multi-service choices and sample placement constraints. The catalog editor uses the published area. Arbitrary engraving position, width, orientation, physical overlap and shape revision revalidation require verified geometry and backend support.

Source review and Git whitespace inspection only.

## SP4 · Preset gemstones

Preset Studio lists occupied, required and empty published settings. Choosing Edit or Add opens the shared catalog options and stages one setting without changing the committed configuration or estimate. The existing GLB viewer shows the candidate in 3D and reports whether its published setting can render it. Apply checks the catalog combination and candidate preview. Cancel restores the committed preview and previous viewing mode. Required settings cannot be emptied.

Placement uses published fixed settings. Arbitrary surface positioning, freeform moves, manufacturing collision and fit verification, and revalidation against a generated shape require verified supplemental-region and geometry contracts. The renderer's result describes its preview only. Checkout retains its existing pricing, certificate and inventory validation.

Source review and Git whitespace inspection only. Manual verification remains pending.

## PF1 · Signature Account foundation

The signed-in Profile uses Cormorant Garamond headings, Memora Manrope for controls, a warm porcelain sidebar, and a 54 px navy monogram. The workspace shell shares identity spacing and navigation labels with the loading state. The horizontal gold indicator retains its left origin and scale animation, with room for the Lucide icons and the existing desktop label displacement. Mobile keeps the account overview navigation. Profile reuses the Folio input and button styles within its own workspace.

PF1 follows the written brief. The referenced `MEMORA_Profile_Before_After.html` was unavailable for comparison. Source review and Git whitespace inspection only. Manual verification remains with the project owner.

## PF2 · Signature Account content and controls

Personal Details uses one Folio panel across read and edit modes. Name and optional phone remain editable in place. Email stays read-only and the verification label uses the existing verification timestamp. Profile keeps validation, normalized phone removal, confirmed-save updates, draft preservation on failure, and recovery from cross-tab conflicts. Eligible customers can still review and confirm the link for guest orders.

Security groups the existing actions with icons and descriptions. Google-only accounts omit password changes and only HYBRID accounts can disconnect Google. Security and discard dialogs use the shared Private Salon appearance, with the existing write guards and focus rules. Privacy requests and session revocation retain their existing destinations and behavior. PF1 navigation and its horizontal gold indicator are preserved.

PF2 uses the written brief. Focused ESLint and Git whitespace review passed. Repository TypeScript checking reported errors in concurrent work outside PF2 in `account-consultation.tsx` and `public-ring-estimate.tsx`. Visual comparison with the referenced HTML and runtime verification remain pending. The PF2 brief excludes tests, builds and screenshots.

## PF3 · Signature Account final polish

Profile keeps two desktop columns and the original horizontal gold selection line. The information rows adapt to the width of the content column. Mobile retains the overview, Back to account and focus and scroll restoration to the overview. Section changes animate the content for 220 ms with a 5 px translation and respect reduced motion. The initial Profile session check uses the workspace skeleton. Contextual sign-in retains Authentication, and a refresh of a signed-in session keeps the workspace mounted while it checks the current identity.

Unsaved edits continue to use the shared navigation guard. A pending confirmation keeps its original target and is cleared on history navigation. Security errors are scoped to their action. Profile writes, verification, provider eligibility, guest-order linking, privacy, consultation and logout use their existing contracts.

Signed-in Profile renders the shared Maison footer with the same silk curve as Collections. The footer sits outside the workspace and is shared across its sections. Authentication keeps its focused layout. Orders, Claims and Memories retain their utility footer.

The After HTML was unavailable. Runtime verification remains with the project owner. Check the desktop and mobile views with Vietnamese names and long emails, direct section links and browser history, rapid leave attempts with a dirty draft, session recovery and provider-specific security dialogs. Same-document history interception depends on the existing browser Navigation API support. The PF3 brief excludes tests, builds, browser automation and screenshots.

## SP3 · Preset Shape chapter

The Shape chapter reuses the Atelier composer, owner-scoped brief, locked published references and removable inspiration uploads. Local guidance separates shape directions from gemstone and engraving requests, offers the corresponding chapters, and routes clearly unrelated requests to Original Design only on explicit user action. The published model stays mounted while customers review or save the direction.

Preset generation, generated revision acceptance and original-versus-revision comparison remain gated by G07. The existing generation endpoint verifies ownership and shape-only text, but does not bind the job and returned artifact to an immutable preset source. Placement revalidation also needs verified geometry and protected zones. The Shape chapter displays the actual original GLB and explains that generation and comparison are unavailable. The saved brief does not submit a quotation.

Source and Git whitespace review only. Manual verification remains pending.

## SP2 · Signature Atelier workspace

Preset Studio uses a numberless chapter ruler, a central GLB stage, inherited specifications and a compact estimate and review area. Design overview opens the existing operational dialog. The chapter layout reuses the Pavilion background, responsive panel, fitting controls and Signature Atelier editor. Short desktops scroll the workspace, tablets use a chapter row over two columns, and mobile places the chapter row, viewer and editor in one column.

Implemented from the written SP2 requirements. The mandatory Design Chapters HTML was unavailable for visual comparison. Source review and Git whitespace inspection only.

## SP1 · Preset Studio chapters

Preset Studio uses Shape, Gemstones, Engraving and Review as independently accessible chapters. It reuses the saved workspace, inherited preset configuration, model preview, published gemstone settings, Signature Atelier, Keepsake and the existing catalog purchase gates. Material is read-only in Studio. Review offers published size shortcuts when an inherited valid size is absent. Material conflicts return to Product Detail. The cart-edit workspace retains its existing controls.

Shape changes can be recorded in the existing review brief. Preset-origin generation and attachment revalidation still require a verified artifact and geometry contract. Supplemental surfaces, production Text and combined engraving purchases, and online quotation require their corresponding backend contracts. Catalog choices still run through the existing estimate and checkout validation.

Source review and Git whitespace inspection only. Browser and owner verification are pending.

## The Atelier Companion · MC1–MC6

The mascot opens contextual Quick Help first. Customers can use it with AI disabled, choose to open the existing Consultation Workspace, or contact MEMORA through a configured channel. A silent launcher and a three-per-session greeting policy replace greetings on every navigation. [Architecture, capabilities and owner checks](redesign/ATELIER_COMPANION.md)

## MEMORA Concierge

One shared launcher and conversation shell support the customer storefront. Product Detail Get advice opens the same shell. Closing it or moving between customer pages retains the active conversation, unsent draft and pending request in memory. The shell uses the existing guest and account AI transport. Store contact uses configured phone and email channels. [C0–C4 implementation and owner checks](redesign/MEMORA_CONCIERGE.md)

## Product Detail · First-viewport purchase and consultation

The finer details, Warranty & Care, Wear & Care Guide and Discover other pieces share the same editorial heading style and spacing. Detail groups use a shared label and value grid for product identity, configuration and personalization. [Product Detail editorial notes](redesign/PRODUCT_DETAIL_PD_R5.md)

Buy Now and Add to bag stay in the Lunar ticket. A slightly shorter gallery and smaller ticket amount leave room for them. On narrow screens the ticket follows the product name and gallery, ahead of the benefits and configurator.

Published presets use the existing catalog quote and cart path. Make it truly yours opens Studio with compatible choices and same-tab drafts. Demo checkout controls can reopen an exact compatible choice on Product Detail at live pricing. Text engraving, unsupported placement, combined engravings and local SoundWave audio remain demo only under the current cart contract.

See [purchase and consultation owner checks](redesign/PRODUCT_DETAIL_PURCHASE_HELP.md).

## S2.2 · Original Studio navigation and copy

Configuration footers use the preceding step’s name from the shared journey. Edit design returns from Review to Personalization. Back to options keeps the gemstone specification and its unconfirmed position available to resume. Cancel move retains the saved position. Clean editors close directly and steps with pending edits use the existing apply/discard guard.

Normal configuration omits the technical shape subtitle and generation count. Selection and comparison use study names, with a Demo preview label for sample shapes. The three-generation cap and the artifact and revision metadata remain part of the existing session. Development simulation controls are available with `?studioQA=1` in local development.

Source review only. Interactive verification is pending.

## S2.1 · Studio gemstone placement

Rotate and Place stone or Move stone share a segmented control in the Original Studio toolbar. The same canvas keeps the camera and the candidate. Pointer guidance is localized to the preview, and the settings shortcut appears on narrow screens when the panel is outside the viewport.

The gemstone list counts committed stones, groups canonical pairs, and exposes edit, reposition, removal and undo. An unsupported Flush preview offers an explicit switch to Prong or a review preference. Geometry checks, revision binding, and assessment gates remain in the existing flow. Original and Preset Studio omit unavailable fitting modes and show a fitting status only when the requested photo fails.

Source inspection and `git diff --check` only. Runtime and owner verification are pending. Official stone inventory, exact physical geometry, supported settings and technical feasibility remain subject to the existing [integration contract](mf01/MNK_STUDIO_INTEGRATION_CONTRACT.md).

## Studio · Fitting previews and design title

Original Studio offers metal selection without a Finish picker. Saved finish preferences still render on resumed drafts. Both Studio fitting views apply subject mattes to the original calibrated photos, using the same finger anchors and skin-tone regions. Original Studio edits the serif design name in place with a text-width underline, Enter and Escape, and focus return to the title.

Studio hides the mounted 3D canvas as soon as a fitted photo is ready. Returning to 3D reveals the same canvas. At default zoom, each transparent subject fits inside the preview using its silhouette bounds. The photo and ring use the same transform to preserve their alignment.

The three matte images match the master dimensions and cover the finger anchors. In an isolated Original Studio fixture, Edge confirmed exclusive views, centered subjects with room around their contours, and the same canvas on return at 1920×1080, 1366×768, 768×560, 390×844 and 320×568. Both portrait options were exercised.

## S4 · Studio interaction and motion consistency

Original and Preset Studio retain their preview canvas and source model through configuration changes. Studio updates mesh visibility and attachment previews in place and keeps the same metadata request when opening Personalization. Panel scroll is remembered per ring, revision, step and editor, including gemstone placement and individual engraving sessions. Keepsake returns to its captured panel position. Step and editor transitions reveal panel content, and placement guidance stays in the existing viewer stage.

Preset configuration follows sequential Continue and Back actions and retains its separate Review and purchase actions. Original Save design draft remains an explicit action on the same screen, with feedback after persistence succeeds. Opening an empty placement tool does not by itself block departure. Saved configuration, active uncommitted edits and outstanding commerce mutations retain their separate guards.

Source review only. See [S4 owner checks](redesign/QA_REPORT.md#s4-studio-owner-checks). Existing quotation, authorized personalization and Memory transfer contracts remain unchanged.

## S3 · Personalization and Digital Memory

Original and Preset Studio use the same direct Keepsake entry as Product Detail. Memory timing stays in the benefit card and Original Studio sends real unapplied edits through the existing revision-scoped dialog before opening it. The editor retains the device letter, envelope and visibility settings and returns focus and scroll to the opener. Engraving service cards contain their own setup actions. Local previews illustrate selected FP/SW visibility and preserve the separate source and confirmation states.

Source review only. See [Keepsake contract limits](redesign/KEEPSAKE_ATELIER.md#s3--studio-interaction-recovery) for the remaining backend work and owner checks.

## S2 · Original Studio gemstone interaction

Gemstones move from overview to specification, explicit 3D placement and management. Configuration changes stay local to the editor. The canvas shows a temporary stone only during placement and keeps the selected candidate visible until reselected, cancelled or confirmed. The shared revision-bound planner, surface collision validation and exact-head Undo still govern writes. Saved preferences remain separate from placed-stone counts. MNK remains a capability reference. Catalog availability, verified dimensions and manufacturing approval are open backend concerns.

Source review only. Owner verification is pending for rapid edits, photo-to-3D placement, cancellation, pair edit/move/removal, Undo, unsupported Flush and unscaled shapes. No tests, build, browser automation or screenshots were run in S2.

## S1 · Studio Visual Recovery

Original Studio uses the Living Pavilion assets introduced at `55d89e4` and the six-step editorial ruler carried through `0a031f0`. The desktop image starts below the in-flow header and shares the actual preview column's horizontal axis. The scene can extend on short, wide screens to keep the plinth in the photograph. The ruler uses an edge-faded ivory veil, a champagne tick and a steady type size. The name editor shares the title slot and existing draft autosave. The settings track stays fixed between steps with the action footer outside the independently scrolling body.

Source and asset inspection only. Owner verification remains pending for crop and contrast at desktop, tablet and mobile widths, short viewport reachability, and Vietnamese name composition, confirmation and cancellation.

## Studio · Living Pavilion backdrop

Restored the existing curtain and stone plinth photographs in the current Studio shell. Desktop crops use the center of the preview column and the plinth in the source image. Phones use the portrait photograph. Visual alignment is pending browser review.

The Original Studio desktop ruler fades its ivory veil within the scrollable content to soften all four edges against the curtain. Its bronze active tick uses a single soft shadow.

## F4 · Studio interaction consistency

The shared header omits successful autosave labels. Explicit saves acknowledge successful writes through the existing toast ID. Original and preset use one panel reveal, independent of the viewer, with reduced-motion cancellation. Scrollbar styling is local to scrollable controls and panels. The existing inscription, fitting, quotation and purchase gates remain in place.

Source review only. See [owner checks](redesign/QA_REPORT.md#f4-studio-owner-checks). No production or backend acceptance is implied.

## F3 · Setting panels and personalization

Studio uses the shared illustrated engraving selector. Original supports independent services and confirms removal of active layouts. Published choices still follow the available packages. The Studio Memory footer delegates to the existing device draft editor. Only Fingerprint and SoundWave qualify. A custom draft is not a quotation or a deposit.

Owner checks pending: multi-service setup, protected layout removal, cancel and undo, saved versus deferred letters, preset ring switching, and short viewport footer access. Source edits only. No automated checks, browser runs or captures.

## F2 · Studio product presentation

Original and preset Atelier previews use the pavilion light rig and shared zoom/orbit controls. Neutral fit targets 72% width or 84% height, whichever limits the projected sphere. Static meshes use visible vertex distances from the orbit pivot. Dynamic meshes retain the box fallback. Finish selection still takes precedence. No changes to GLB files, physical specifications, calibrated photo support or architectural imagery.

Source review only. Owner checks pending for metal highlights and stone edges, asymmetric shapes at reset, retained orbit/zoom across edits and fitting switches, and toolbar wrapping on narrow screens. No automated checks or captures requested.

## F1 · Atelier of Light

Original, loading and preset shells now anchor the existing photograph below the in-flow header. Desktop stage clearance follows the photographed skylight rim. Refine shape is available in Shape design. Owner visual checks remain pending for short desktops, long titles, review metadata, tablet and mobile scrolling. No runtime checks were performed.

## F0 · Studio ruler

The historical reference is `0a031f0`, the last committed workspace before the local R0–R5 edits. Its shared ruler also appears at `7c1cbfe`. Git does not record explicit owner approval. The Original ruler uses the historical 48 px marker, serif labels, tick rhythm and completion check within the current 200–240 px desktop track. Scrolling remains local and accessible without a visible ruler scrollbar. Owner review of short screens, keyboard focus and localized labels is pending.

## Product Detail PD-R6 · Design-system consolidation

The Product Detail benefits strip owns one contextual assistance entry. Memory uses the shared Atelier checkbox, the engraving grid owns its validation styling, and public SEO shares one catalog description across metadata and Product structured data. [Source handoff and remaining limits](redesign/PRODUCT_DETAIL_PD_R6.md)

## Product Detail PD-R5 · Editorial details and collection showcase

The PDP groups current specifications into identity, configuration and personalization. It labels catalog and previous previews, keeps the responsive warranty comparison and original care illustrations, and shows catalog photography first in related pieces. [Source handoff and asset limits](redesign/PRODUCT_DETAIL_PD_R5.md)

## Product Detail PD-R4 · Balanced viewport and configurator

Product Detail uses a wider shared rail, a viewport-aware gallery and a mobile estimate ahead of configuration. The single purchase ticket still handles the current quote and checkout actions. [Source review and owner checks](redesign/PRODUCT_DETAIL_PD_R4.md)

## Product Detail PD-R2 · The Memory Invitation

Product Detail, the demo and Studio share the compact Digital Memory & WebAR invitation. Eligible selections can open Keepsake Atelier directly or defer until After Deposit 1. The workspace keeps its close and save controls outside the scrollable editing area. [Source changes and remaining contract limits](redesign/PRODUCT_DETAIL_PD_R2.md)

## Product Detail PD-R1 · Compact Signature Swatches

Product Detail, demo, Preset and Original Studio share a responsive engraving grid with setup below the selections. Original placement and sample placement reuse the same control with their existing capability and validation rules. [Source handoff and verification limits](redesign/PRODUCT_DETAIL_PD_R1.md)

## Product Detail PD-R3 · Pricing, capability and purchase

Lunar Ticket and Checkout preview share the 50% net-merchandise deposit calculation. Published PDP prices come from matched catalog estimates and purchase still revalidates before writing. PDP and Preset Studio demos show sample figures and route back through explicit catalog selection. [Review and Commerce contract boundary](redesign/PRODUCT_DETAIL_PD_R3.md)

## Product Detail D5 · Final source polish

Purchase actions accommodate wrapped labels, the mobile ticket shortcut uses the visual viewport, and the warranty benefit uses its existing image and link without an extra arrow. [Manual handoff and contract limits](redesign/PRODUCT_DETAIL_D5.md)

## Product Detail D4 · SEO, performance and interaction

Published Product Detail URLs use catalog metadata and public canonical URLs. Clean production routes emit Product and BreadcrumbList data. Configured or private URLs and preview hosts carry noindex. The gallery keeps its model and camera mounted across views and suspends drawing offscreen. Quote inputs and verification are memoized, and routine loading uses compact ticket feedback. [Source review and limitations](redesign/PRODUCT_DETAIL_D4.md)

## Product Detail D3 · Rich editorial story

The finer details, aftercare and related pieces use the D1 content rail. Warranty keeps its comparison table with mobile service groups, and the care guide keeps all three original illustrations. Details reuse the queued static preview and related pieces use published catalog assets. [Source review and limitations](redesign/PRODUCT_DETAIL_D3.md)

## Product Detail D2 · Configuration and personalization

Product Detail shares catalog swatches, the size ruler, engraving controls and the Keepsake editor with Studio. It groups compatible options more tightly, uses existing material and gemstone artwork, opens the existing custom-sizing topic for an unavailable size, and shows Memory timing and device-draft status only for eligible selections. [Source changes and owner checks](redesign/PRODUCT_DETAIL_D2.md)

## Product Detail D1 · Viewport and purchase composition

Product Detail follows the approved Editorial Atelier HTML for its first-viewport composition. The desktop media gallery, benefits and Lunar ticket share one left rail that sticks only when its rendered height fits. Narrow screens place the gallery above configuration and keep the ticket below it. The ticket has no empty status, summary or deposit rows. [Source changes and owner checks](redesign/PRODUCT_DETAIL_D1.md)

## Product Detail D0 · Configuration integrity

Product Detail now requires an explicit engraving choice and can still show a catalog reference estimate for a published non-engraved configuration. Demo previews and their retained edits stay separate from live selections. The finer details reflects each selected service and the eligible device Memory draft status. Purchase revalidation and the Cart write use the current configuration and account. [Source changes, contract limits and owner checks](redesign/PRODUCT_DETAIL_D0.md)

## Original Studio scene continuity

Original Studio now shares the Atelier of Light background from loading and prompt entry through generation, recovery and configuration. This supersedes the earlier R2 and R5 prompt background notes. The model readiness gate controls the workbench layout only.

## Studio R5 · Final polish and source review

Preset loading uses the same Atelier of Light composition as the ready workspace. Studio headers and Review rows adapt to their available width, Original action footers wrap without a second sticky layer, and Preset keeps unreadable gemstone selections flagged until explicitly resolved. The existing integration review covers Original Digital Memory eligibility and the confirmed first-deposit gate for order-side editing. [Source review, open contracts and owner checklist](redesign/STUDIO_R5_INTEGRATION.md)

## Studio R4 · Interaction and motion

Original, Preset and Keepsake share accessible controls and the Atelier dialog motion profile. Step transitions animate only the settings content after an active step changes. Studio uses a navy primary action and confirms explicit device saves once per saved snapshot. Floating Dialogue preserves the reading position and cancels pending sends when its panel closes. The viewer indicator follows the displayed asset, and the letter can be read while its envelope loads or opens. [Implementation and manual acceptance](redesign/STUDIO_R4_INTERACTION.md)

## Studio R3 · Settings and design review

Original designs can be renamed inline through the existing draft title. Gemstone positions remain previews until confirmed against the current surface. No gemstones is an explicit choice for an empty band, and removing saved placements requires confirmation. Personalization gives No engraving the same selection treatment as the independent Original services. Both reviews show eligible device Keepsake draft progress. Preset keeps catalog purchase rules and lets customers confirm the same size when a carried selection requires rechecking. [Implementation and contract boundaries](redesign/STUDIO_R3_SETTINGS.md)

## Studio R2 · Atelier of Light

Original Workbench and Preset Studio share the owner's exact skylight photograph and one responsive crop. The crop positions the lower rim above the title and viewer controls, with wider and portrait framing from the same asset. The settings use near-opaque ivory and the ruler retains its editorial typography and muted bronze accent. The Original prompt keeps its Pavilion scene. [Asset, implementation and open checks](redesign/STUDIO_R2_ATELIER_OF_LIGHT.md)

## Studio R1 · Stable workspace

Original and Preset Studio share the desktop ruler, preview and settings proportions. On desktop the workspace fits beneath its in-flow header. The settings body scrolls with its footer in view, and the viewer fills the space between its identity and toolbar. Tablet and mobile use a horizontal ruler and natural document scrolling. Studio fitting switches the active view when the calibrated image is ready. The Keepsake dialog keeps its header, progress and actions in place while the active content scrolls. [Implementation and open checks](redesign/STUDIO_R1_WORKSPACE.md)

## Studio R0 · Business and state reliability

Preset device drafts retain the active ring, Configure or Customize tab, placement in the workflow and unresolved size checks from product handoff. Original saves use the latest local snapshot and check for a competing saved draft before writing. Review status reflects missing or unresolved selections. Digital Memory still uses the owner-scoped draft contract and rechecks the active ring and eligible engraving after authentication. Local SoundWave previews, technical assessment and production authorization retain their existing boundaries. Runtime and manual acceptance are pending.

## Unified Configuration and Personalization · P3-R2

Original, Preset and Product Detail share engraving selection rows and editor fields. Original stages a service choice separately from placing a mark, hides fitting modes during engraving, and exposes Digital Memory when Fingerprint or SoundWave is selected. Product Detail retains the catalog package and quote gates. [Implementation and acceptance](redesign/UNIFIED_CONFIGURATION_P3R2.md)

## Luminous Atelier · Customer authentication

Signature Refinement keeps the original editorial composition across authentication and Google linking. Account form actions now use the shared 50 px Folio geometry with the 10 px field radius. Checkout keeps its existing pill-shaped dock actions. An explicit IAM response after password verification can guide an unverified customer into the existing email confirmation flow. Storefront Back context stays separate from the validated sign-in destination.

Profile sign-in, registration, email verification, password recovery and Google errors share a focused layout and the Atelier Folio Checkout controls. The existing account client and Gateway contracts still own sessions, OTP delivery, reset links and Google account linking. Validated destinations and Studio handoff references continue through authentication. The browser fixtures in `tests/authentication.spec.ts` exercise local UI and handoffs without using live credentials or email.

## Signature Atelier · P3-R

Original Studio uses the shared SoundWave recorder and renders the resulting local waveform through the surface geometry preview. Position selection and Apply are separate. Width and area stay available while positioning. Fingerprint keeps its official sample styles and hand and finger preferences on the layout. Original Keepsake timing is a device preference. The fixture route passed the eight-size matrix. Physical audio verification, shared Product Detail checks and Original order linking remain open. [Audit and verification](redesign/SIGNATURE_ATELIER_P3R.md)

## Digital Memory · The Keepsake Atelier

Preset Studio offers optional design timing within the selected ring’s Personalization controls. Original Studio offers a device-only keepsake preview for eligible engraving concepts. The shared owner editor uses the Memory Kit, a four-step album, registered envelope assets and the existing private poster contract. Studio drafts are owner- and ring-scoped on the device. Order Detail continues through the authoritative card and deposit checks. [Capability matrix, implementation and verification](redesign/KEEPSAKE_ATELIER.md)

DM2.1 separates in-place saving from returning or leaving, updates the local draft revision after each save, and remembers the last saved editor step and tab. The shared gallery, action area, tabs, photo controls and engraving visibility now use the existing customer primitives. [DM2.1 implementation and verification](redesign/KEEPSAKE_ATELIER.md#dm21--editor-interaction)

## Private Salon · Phase P2

Customer recovery uses a shared MEMORA presentation. The storefront frame owns the Essential and Micro footer variants, with processing, complete and immersive screens resolving their own footer policy. Guest order linking, Cart transfer, share management, Product Detail advice, bank transfer details and direct order cancellation use the existing Concept C primitives. The single global Sonner provider styles routine updates and keeps mobile Cart notifications above the Checkout dock. See the local verification and remaining acceptance gaps. [P2 route inventory](redesign/PRIVATE_SALON_P2_ROUTE_INVENTORY.md) · [P2 verification](redesign/PRIVATE_SALON_P2_VERIFICATION.md)

## Atelier Folio · Cart Signature Receipt

The Cart receipt shares its financial lines with the expanded bill. Selected ring identities survive the normal browser Back flow from Checkout. Cart shows the current Lunar and first-deposit estimate only where preview pricing supplies those amounts. The Checkout quote and issued payment documents retain their own authority. [Signature Receipt implementation and verification](redesign/ATELIER_FOLIO_SIGNATURE_RECEIPT.md)

## Private Salon · Phase P1

Concept C is the shared dialog appearance for Cart removals, Design Code entry, Checkout deposit confirmation, Folio bills and receipts, and the personalization leave guard. Formal receipts keep a small original MEMORA signature. The modal reuses Checkout pricing presentation and the current payment snapshot. Decorative CTA arrows and Sparkles were removed, with the red Lunar Marquee retaining its animated Sparkles. [Private Salon scope and verification](redesign/PRIVATE_SALON_P1.md)

## Adaptive Navigation N2 · Stable Heritage Header

Editorial pages retain the animated capsule and menu. Product Detail, Cart, Sizing, Studio Gateway, Orders, Claims and Privacy use the stable 64 px Commerce header. Profile and the My Memories shelf adopt it after their existing authorized reads resolve. Maison keeps the approved silk curve, uses a responsive logo, and distinguishes AI consultation from a configured store contact. Edge verified the 11-width matrix and additional standalone route and motion checks with fixtures. The isolated production build passed. [N2 implementation and verification](redesign/ADAPTIVE_NAVIGATION_N2.md)

## Adaptive Navigation N1 · Maison Signature Footer

The shared storefront policy records intended navigation separately from active rendering ownership. Landing, Cabinet, Salon and Product Detail use the Maison Footer, with the short silk transition on Landing and a standard edge on Product Detail. Sizing uses the global navbar alone. Profile, Checkout and Memory can report resolved screen states through their existing data and workflow owners. Commerce, Essential, Micro and Workspace rollout remains phased. [Policy and route inventory](redesign/ADAPTIVE_NAVIGATION_N1.md)

## Atelier Folio C3 · Independent personalization

Cart and Checkout use one capability check for combined orders. Review shows the remaining capture or recording steps in the matching ring rows. The server supplies `SEPARATE` for legacy matching Fingerprint or SoundWave pairs using the signed draft revisions. The shared-source question has been removed from Checkout. Gateway and Commerce still cap validation and placement at two drafts, and the web preserves the full Cart bill and keeps larger orders gated. [C3 implementation and verification](redesign/ATELIER_FOLIO_C3.md)

## Atelier Folio C2 · Shopping bag

Cart follows Concept A from `MEMORA_Cart_Concepts.html`. The bag pairs configured product imagery with a shared Folio summary and shows the same checkout action and merchandise estimate in the mobile bar. Guest transfer and Design Code collapse in place, and item and bulk removal retain confirmation. Browser QA covered 11 viewport sizes with synthetic fixtures, including desktop and mobile checks on the isolated production build. Price eligibility, the 24-draft transport bound and the live capability gate remain with C1. [C2 implementation and verification](redesign/ATELIER_FOLIO_C2.md)

## Atelier Folio C1 · Cart and multi-item orders

The approved order target supports multiple eligible drafts in one order. Cart now shares Folio bills and preview pricing with Checkout and preserves the exact selection through the bounded checkout link, authentication and Cart editing. The web accepts up to 24 drafts per request. The current Gateway and Commerce still reject larger orders, so live review and placement remain gated. Studio keeps its pair-specific draft and source rules. [C1 implementation and verification](redesign/ATELIER_FOLIO_C1.md)

## Atelier Folio V3 · The Purchase Atelier

Buy Now, Cart and Studio converge on the Folio frame in `/checkout`. The masthead and compact receipt each center the MEMORA logo. The three steps use equal-width columns. Name and email share the first desktop row, with phone and its verification controls below. The compact receipt uses a stronger outline and a soft shadow. The compact receipt and full bill share one pricing presentation. While the preview delivery fee is unknown, both show the net merchandise estimate and 50% merchandise-only deposit. Review groups contact, receiving and the payment schedule above the responsive action dock. Complete pairs the configured pieces with payment details where authorized imagery is available. The receipt action requires a matching issued document. Actual checkout continues to use the verified quote and PayOS terms. Live backend acceptance and rollout remain open. [AF2 refinement verification](redesign/ATELIER_FOLIO_AF2_REFINEMENT.md)

## MF01 · Studio Capability Parity

P6.2 scopes engraving activation to the saved layout and protects archived source references across service reselection. SoundWave timing saves independently of geometry. Signature Atelier, the ruler and Design Dossier share the same status projection. Text editing shows a full lettering proof, and placement uses the existing revision and collision checks. [P6.2 implementation and verification](mf01/MNK_P6_2_VERIFICATION.md)

P6.1 refines Original Studio service cards, mark management, text validation, placement and camera interaction, typed sizing and technical assessment states. Existing marked layouts stay revision-scoped, and protected details open read-only. [P6.1 implementation and verification](mf01/MNK_P6_1_VERIFICATION.md)

P6 refines the Original Studio ruler, contextual panel and Signature Atelier. The size input shares the pending-edit guard, the 3D placement view allows safe camera adjustment, and Review returns to My design with local draft save as the primary action. Signature uses sample artwork, existing fonts, revision-scoped placement and explicit No engraving with Undo. Production Custom quotation and protected source integration remain gated. [P6 implementation and verification](mf01/MNK_P6_VERIFICATION.md)

P5 adds Design Dossier Review in Original Studio, a shared Custom quotation contract, a disabled production adapter and a development-only both-origin Direct Checkout fixture. The target deposit is half of confirmed net merchandise and excludes delivery. Production submission, assessment, quote, checkout and deposit require exact authorized backend contracts. [P4 closure](mf01/MNK_P4_CLOSURE.md) · [P5 verification](mf01/MNK_P5_VERIFICATION.md)

Original Studio uses revision-scoped gemstone and signature transactions, pending-edit protection, shared Undo, private inscription recovery and an Atelier Lens for temporary appearance, lighting and camera controls. The technical fixture uses the same renderer and procedural models. B03/B09/B10 gate authorized calibration, Blender operations and export. [Gemstone hardening](mf01/MNK_P2_1_HARDENING.md) · [Signature hardening](mf01/MNK_P3_HARDENING.md) · [Atelier Lens verification](mf01/MNK_P4_VERIFICATION.md)

P1 hardening and P2 add typed local guidance, exact revision/asset readiness, pending catalog identity across revisions and the Original Studio material, finish and gemstone sample editor. Original configuration is local and revision-scoped. The [P2 verification](mf01/MNK_P2_VERIFICATION.md) records evidence and open dependencies.

Original Studio P1 V2 uses Creative Space for entry, dialogue, prompt review and generation, then opens Design Workspace after the actual 3D artifact loads. Shape selection preserves the mounted viewer into Material. Service deselection preserves recoverable engravings without using them for active collision checks. The P1 adapter contract keeps concept and multi-view activation gated. [Field mapping](mf01/MNK_FIELD_TO_UI_MAPPING.md) · [Provider contract](mf01/STUDIO_PROVIDER_ADAPTER_CONTRACT.md) · [P1 verification](mf01/MNK_P1_VERIFICATION.md)

P0 binds gemstone placement and local configuration edits to the active design revision. Unresolved gemstone records count toward the 24-stone cap, and a cancelled or rejected placement preserves the customer's last choice. [Capability mapping, phase gates and verification](mf01/STUDIO_CAPABILITY_PARITY.md)

The completed source audit adds optional catalog and engraving geometry fields to the existing Original draft, shared footprint collision checks, revision-bound Undo and backend adapter contracts. Flush is representable in saved geometry and requires technical evidence before preview or production use. The P1–P5 gates remain in place. [Source capability matrix](mf01/MNK_STUDIO_CAPABILITY_MATRIX.md) · [P0 implementation and verification](mf01/MNK_STUDIO_INTEGRATION_CONTRACT.md)

## Seamless Experience

The shared navigation owner handles reload placement, semantic routes, entry-scoped Back/Forward restoration and delayed anchors. Product Detail keeps a stable stage across quote states, maintains the Lunar figures and retains compatible decoded previews through configuration changes. [Route inventory, implementation and QA evidence](redesign/SEAMLESS_EXPERIENCE.md)

## Landing scroll pacing

- New destinations start at the top. The route reset clears ScrollTrigger's previous measurement position while browser history and section links keep their normal placement. If the Chapter II assets fail, the timeline continues with scroll-linked stills and the model load retries once. Navbar uses a 15 px Menu label where space permits and a gold profile badge. [Verification](redesign/QA_REPORT.md#scroll-recovery-and-route-placement)

- The packing and delivery follow-up gives the lid, van arrival, doors, lift and loading separate scroll distances. The pinned Assembly stage uses 700 svh on desktop and 600 svh on narrow viewports. Gallery starts to appear when the van departs. The Gallery overview sizes each picture above its own label, including the two stacked panels. [Landing rhythm and verification](redesign/QA_REPORT.md#landing-scroll-rhythm)

- The recording exposed stationary poses in Delivery and short bursts of motion in Gallery and Digital Memory. Home uses continuous scroll-to-pose pacing for the hero curtain, Assembly and the desktop Memory opening. Assembly keeps physical contact cues while spreading the finished engravings, box closure and dispatch over more scroll. Gallery spends more of its runway opening and changing exhibits. Its featured panel keeps growing while the two smaller panels separate and rise.
- Small wheel deltas retain their travel, and touch and reduced motion remain native. Gallery artwork tracks scroll during short reading holds, and Mini Studio holds for 4 svh before the Memory overlap.
- The compact storefront navbar keeps the 39 px icon-center spacing and anchors the action row near the trailing edge. Edge measured 8 px of trailing padding at 1440, 390 and 320 px.

## Google sign-in recovery and storefront navbar

- The duplicate-email Google callback offers password sign-in and an explicit same-email connection via Gateway `POST /auth/google/link`. The page opens the verified Google destination in a separate tab and checks the current account before resuming the original destination. Gateway fixtures covered the authenticated link start and redirect validation. Live Google consent and link completion still need account acceptance.
- Home keeps the Lunar banner and the portrait in their approved positions. The silk gently rises from the bottom of the campaign. The portrait remains underneath the troughs in the fabric through the handoff. The narrow hero keeps the original navy gradient below the portrait where the introductory text sits.
- The Home navbar starts compacting at 48 px and starts expanding on the way back at 32 px from the top. It uses one tween per threshold crossing. The compact action row keeps 44 px tall targets. The glass blur runs only once the pill reaches its compact size. Product Detail retains scroll clearance for focused controls and keeps the area around the floating navbar visible.
- Edge checked the curtain in both directions at 1440 and 390 px. At desktop widths the portrait covered the deepest visible part of the mask throughout the sampled handoff. The compact icon centers measured 39 px apart. Browser checks also covered the signed-in row at 320 px with reduced motion and at 1536 px with motion enabled.
- A browser fixture confirmed the Google collision recovery returns to the original order after the account reports a linked Google identity.

## Emotional Signature Typography

The homepage uses an opt-in signature treatment for “Made tangible.” and “of forever.” The local Great Vibes Regular WOFF2 includes English and Vietnamese coverage and carries its OFL 1.1 notice. Studio entry continues to use its established editorial and functional type hierarchy. [Font provenance, specimens and browser verification](redesign/EMOTIONAL_SIGNATURE_TYPE.md)

## MF01 · Original Studio generation demo

Original Design has an opt-in, server-backed Meshy adapter alongside the existing default fixtures. AI-D1-R binds attempt inputs and detects stale full-draft saves. AI-D2 enables normalized gemstone previews on generated bodies that pass the topology and through-hole checks. Other shapes remain view only. The capability check has no effect on physical fit, commerce or production access. [Hardening, capability matrix and evidence](mf01/STUDIO_GENERATION_HARDENING.md) · [Demo setup](mf01/MESHY_GENERATION_DEMO.md)

AI-D2-P keeps one composer for the local shape guide, with a single generation action after input approval. The authorized demo preflight checks the provider's credit availability and the MEMORA ledger through a read-only request. Shape Study compares revisions in one 3D canvas. The workbench includes an in-place size guide and editable local review. [Implementation and verification](mf01/LIVING_PAVILION_AI_D2_P.md)

## MF01 · Living Pavilion P1

The Atelier Lens shares the Studio mode selector and preview toolbar across Original and Preset. Original keeps one fixed stage footprint, calibrated photo views retain their pose and tone, and compatible gemstones use the same verified geometry as the 3D view. [Atelier Lens implementation and evidence](mf01/ATELIER_LENS.md)

Original Design keeps the Pavilion in view through long panels, uses consistent 12 px action corners and shows placement errors as readable status text below the model. The transition from Gemstones waits at Ring Size for the next user action. [Scroll and placement verification](mf01/ATELIER_LENS.md#original-design-placement-feedback-and-scroll)

The Original Shape Design stage uses Floating Dialogue. The original composer docks when the first message settles, guide options fill the same editable input, and a separate review presents the exact shape prompt for approval. The route uses the existing local shape guide, private device drafts and generation adapters. [Floating Dialogue implementation and verification](mf01/FLOATING_DIALOGUE.md)

Original Design now shows illustrated metal finishes and a Ring Size panel with editable size, step controls, and the MEMORA measurements. The workbench fits short desktop and tablet viewports by scrolling long panel content, while narrow screens scroll through the model and active panel. [Workbench verification and browser captures](mf01/LIVING_PAVILION_P1.md#material-ring-size-and-workbench-scroll)

Original Design's wider panel leaves the model stage with a compact 3D View, On Hand and On Model selector. The fitted views reuse the MEMORA hand and portrait photographs and show the selected finish on the two calibrated local shapes. Generated shapes without calibration continue in 3D. [Fitted views and captures](mf01/LIVING_PAVILION_P1.md#original-design-fitted-views)

Original Studio uses one six-step editorial ruler from Shape design through Review. The immersive variant leaves the composer centered. The workbench unlocks configuration after explicit selection and can reopen the selected Shape Study without consuming an attempt. The saved view and configuration remain revision-scoped. The preview uses the Pavilion-specific metal and camera profile, and the shared dock pauses incompatible actions during placement. [P1 implementation and browser evidence](mf01/LIVING_PAVILION_P1.md)

The Original Studio ruler uses the existing Cormorant Garamond Medium and Semibold faces, full-opacity slate and navy copy, and a bronze marker. A localized ivory gradient gives the labels contrast over the Pavilion photograph. The same Manrope reading sizes carry from the composer through Review. [Typography verification and before/after captures](mf01/LIVING_PAVILION_P1.md#editorial-medium-typography-refinement)

## MF01 · Living Pavilion P0

Original Design opens in the ivory pavilion while the account check runs. The same backdrop continues through the shape guide and manual brief. The workbench uses the anchored settings panel and a stable shared 3D stage. This remains a visual shell and asset phase under the existing MF01 business contracts. [Reuse, assets and verification](mf01/LIVING_PAVILION_P0.md)

## MF01 Design Studio business rule amendment · 2026-12-21

The authoritative Studio amendment defines the approved target for `FROM_PRESET` and `FROM_SCRATCH` Custom designs. Both use one shape-only generation architecture and a shared manual workbench. Preserve immutable published source identity and references for `FROM_PRESET`. An unchanged Preset can be configured without AI. Multiple supplemental stones remain Preset when their placements satisfy verified regions, limits and compatibility. Invalid points receive feedback and correction options while the existing configuration and classification are retained.

B1 requires editing and confirming the exact shape prompt before a generation submission. B2 uses supported catalog materials, B3 validates revision-bound placements, B4 uses listed MEMORA sizes independently of physical diameter, and B5 is Preset-only. The three-generation maximum includes the first. Conversation, model selection and manual configuration consume zero. Failure, cancellation, retry, renewal and server accounting remain open. The amendment authorizes documentation reconciliation. See the [business contract](mf01/BUSINESS_CONTRACT.md#preset-and-custom) for the approved target and the [API gates](mf01/API_CONTRACT_GAPS.md#contract-matrix) for runtime limits.

The sibling `mainflows/LATEST` was unavailable in this checkout. The reconciliation uses the user-supplied Studio amendment and the checked-in mainflow update. The mainflow update records pre-release examples and verified email for guest Preset checkout. The first release still needs verified payment terms and compatible consumers.

## MF01 · M4A.2 The Private Atelier

- The Screenbook revision is ready for visual review. The boutique carries the first shape study and notebook screens. Refinement keeps the selected canvas and camera at the center of the editorial workbench. The notebook saves through a single composer. [Screenbook revision and captures](mf01/M4A_2_PRIVATE_ATELIER.md#screenbook-revision-for-visual-review)
- M4A.2-R restores the editorial ruler for Original Studio, with a central model and one active panel from Material through Review. Reference and parent changes invalidate prompt confirmation, vague refinements receive a shape question, and extracted preferences stay distinct from selections. The Original review retains independent engraving intentions and reads earlier single-service drafts.
- Original Design keeps the boutique arrival and now uses a local shape guide, an editable confirmed prompt, explicit revision selection and the shared Sculptural Workbench. Configuration is stored per selected revision. The owner-scoped draft can still reopen notes and older illustrated revisions.
- Development exposes two labeled procedural GLBs and counts three started attempts per draft, including failures and cancellations. Production can save a private manual brief. Live generation, physical calibration, Jeweler assessment, Manager quotation and checkout require separate contracts. [Implementation and verification](mf01/M4A_2_PRIVATE_ATELIER.md)

## MF01 · M4A.1 Shared geometry foundation

- The development-only `/qa/geometry` route runs custom gemstone preview on two MEMORA procedural GLBs. It reuses the Studio canvas and keeps canonical placements scoped to the exact local model revision.
- The approved future AI direction is bare ring shape. The customer sets stones and placement manually. Surface warnings are advisory and the live catalog, checkout and manufacturing gates retain their current contracts. [Geometry contract and evidence](mf01/M4A_1_GEOMETRY.md)

## MF01 · M4A The Ivory Atelier · historical

- Original Design opens in the full-viewport Ivory Creation Flow with one composer. Contextual guidance leads to direction review and a revision-aware, development-only concept exhibition. Preset retains its own Configure and Customize workspace, catalog preview and estimate.
- The guide has a manual path and an explicitly labeled development simulation. The production AI and pre-order custom quotation contracts remain open. [Implementation, verification and contract gaps](mf01/M4A_VERIFICATION.md)

## MF01 · The Signature Atelier

- Product Detail and Preset Studio share an in-place engraving editor. Mobile uses a collapsible sheet. The mounted ring remains available behind the editor, and Fingerprint and SoundWave drafts use the published engraving preview and verified model placement.
- Text and extra placement proofs remain in the development adapter. Discard restores the prior sample, and checkout remains bound to the last explicitly saved configuration. [Implementation, verification and contract gaps](mf01/SIGNATURE_ATELIER.md)

## MF01 · Phase M3.1

- The normal Product Detail URL in Next dev shows the multi-service selector in the existing personalization layout. **Make it truly yours** carries the same local configuration into Preset Studio. Published single packages still use the live PDP estimate and purchase gates. Text, combined services and early recordings use the simulated ticket.
- Product Detail and Preset Studio now share official Fingerprint and SoundWave samples and render the selected sample directly on the published 3D ring once its anchor and GLB placement pass validation. The deployed single-package path benefits from the same preview. [Implementation and verification](mf01/M3_1_VERIFICATION.md)

## MF01 · Phase M3

- M3 adds the shared Personal Signature sample experience in PDP and Preset Studio and closes the scoped M2 recovery gaps. See the [M3 implementation and verification](mf01/M3_VERIFICATION.md). The current post-deposit source flows still own real input. Text, early SoundWave and combined-service writes require the documented contract and rollout gates before activation.

## MF01 · Phase M2

- M2 covers PDP and Preset Studio continuity on the current Web catalog and commerce contracts. See the [M2 implementation and verification](mf01/M2_VERIFICATION.md) for the M1 corrections, D07–D09, release gates and test coverage. Target engraving editors and M3 require separate authorization.

## MF01 · Phase M1

- The M1 brief authorizes the shared configuration foundation. See the [M1 implementation and evidence](mf01/M1_VERIFICATION.md). Target profiles, Text, combined-service writes and new-policy terms remain contract-gated. M2 and later work require separate authorization.

## MF01 · Phase M0

- The [MF01 business contract](mf01/BUSINESS_CONTRACT.md) is canonical for approved target behavior. The [matrix](mf01/FLOW_AND_STATE_MATRIX.md), [UI guardrails](mf01/UI_UX_GUARDRAILS.md), [contract gaps](mf01/API_CONTRACT_GAPS.md) and [Roadmap V3](mf01/MIGRATION_ROADMAP.md) define the migration and evidence gates.
- M0 is documentation-only. Existing Web policy, older financial obligations, signed snapshots, consent, capture boundaries, guest recovery and protected UI continue under their current contracts. M1 and A2 are separate authorization gates.

## Collection entrance and Gateway media

- The Studio Gateway uses the new five-second 1080p clips. The left entrance opens Collections and the right entrance opens Original Design.
- Intentional Collection entries play the double-door opening. The Gateway keeps the clip endpoint across navigation and reveals the ready destination with a mask moving from the selected entrance. History restores the saved Cabinet or Salon scroll position. [Implementation and verification](redesign/COLLECTION_ENTRANCE_AND_GATEWAY_MEDIA.md)

## The House of MEMORA · Phase A1

- `/design` uses the supplied shared lobby frame and two muted architectural passages. The doorways link to Collections and the existing Original Design entry. Portrait, reduced-motion and media-failure paths keep both links usable.
- Saved designs is visible from the first view and resumes owner-scoped original designs by their existing ID. [Implementation, media and browser evidence](redesign/HOUSE_OF_MEMORA_PHASE_A1.md)

## Homepage · The O Reveal

- A first direct visit opens with MEMORA on porcelain, then the O becomes an aperture for two published ring images and the existing responsive Hero portrait. The aperture expands to the measured media stage and the real Hero copy settles over it. [Implementation and timing](redesign/O_REVEAL.md)
- Skip, Escape, resize and navigation settle the intro and release scrolling. The existing silk reveal still runs when visitors scroll into Chapter II.
- Local development replays the intro at `/?intro=1`. Chrome verified replay after refresh with a previously viewed tab, successful completion with a 2.2 s image delay, and scroll recovery without marking the intro as viewed when the image times out.

## The House of MEMORA · Phase A Revision

- `/design` is a wall-to-wall boutique with distinct gallery and atelier rooms. Standard links sit in the foreground. The camera follows clear aisles, with a single in-scene status if the storefront route is still loading.
- Account holders open their owner-scoped saved designs from the initial viewport. The shared Sheet provides the desktop drawer and mobile bottom sheet. [Implementation, assets and browser evidence](redesign/HOUSE_OF_MEMORA_PHASE_A_REVISION.md)

## The Ivory Gateway · Phase A

- `/design` is a light architectural entrance with one shared Three.js scene. Its two portals lead to the existing Collections and Original Design routes. Reduced motion, mobile and unavailable WebGL use a still from the same scene.
- The portal camera crosses the entrance geometry, then hands off to the shared storefront navigation cover. Owner-scoped draft rows resume the original design ID and can use an excerpt from a saved note. [Implementation and browser evidence](redesign/IVORY_GATEWAY_PHASE_A.md)

## Luminous Atelier · Phase 02C

- Landing and Collections use sculptural actions. The Studio entry presents Preset Design and Original Design through separate jewelry and inspiration compositions. Device drafts show their real title and a Resume action.
- Studio groups its mode switch with ring identity on wide screens, uses an icon palette for creative requests and keeps 3D, On Hand and On Model controls together. Its live metal preview uses the Product Detail color mapping. [Design ownership and before/after browser evidence](redesign/LUMINOUS_ATELIER_PHASE_02C.md)

## Luminous Atelier · Phase 02B

- PDP and Studio share jewelry swatches and a Digital Memory / WebAR benefits presentation. Relevant dialogs adopt the Luminous Radix appearance. Studio exit distinguishes unsaved edits from an existing device draft and keeps cart reconciliation available.
- `/design` presents preset and original paths. Hero, Mini Studio, Collections, navbar and footer link to the existing routes. [Component inventory, routes and verification](redesign/LUMINOUS_ATELIER_PHASE_02B.md)

## Luminous Atelier · Phase 02A

- The tool strip now sits apart from ring identity. Configure uses the shared catalog controls, with an eligible-only Digital Memory section. Customize uses a single private composer, contextual choice controls and a compact way to reveal additional starters.
- Inspiration stays separate from typed text. Saved notes retain their own image and inspiration references. Original autosave advances the saved snapshot only after storage succeeds. Catalog Review and custom brief review have distinct actions. [Implementation, state rules and verification](redesign/LUMINOUS_ATELIER_PHASE_02A.md)

## Luminous Atelier · Phase 02

- Customize now uses a ring-scoped device conversation. Writing a draft keeps the catalog price and eligibility. Sending creates a local candidate request. Applying that request puts it into a separate custom review, while pending requests require explicit confirmation before a catalog purchase.
- Preset and original designs share the composer. Private images are device-only, original catalog references are locked, and original-design preferences and inspiration use the same local brief. Production Atelier conversation, remote images, generated geometry and custom quotation require verified contracts. [Architecture, capability matrix and browser evidence](redesign/LUMINOUS_ATELIER_PHASE_02.md)

## Luminous Atelier · Phase 01B

- Configure brings the four catalog fields together, shares the Product Detail size rail and reaches Review through the estimate. The viewer uses a separate toolbar and a flexible fullscreen canvas.
- New working drafts estimate without the former polishing plan. Existing cart lines preserve the saved entitlement. Creative notes stay associated with the opening preset and Ring 2 keeps its own catalog configuration. [Implementation and evidence](redesign/LUMINOUS_ATELIER_PHASE_01B.md)

## Luminous Atelier V2 · Phase 01

- The shopping Studio has Configure and Customize modes, a Navy canvas, locked catalog references and a Design Brief. The existing catalog configuration and renderer stay mounted as the mode changes.
- `/design` opens the Studio entry. `/design/new` opens an independent original design and saves its private brief under the signed-in device draft scope. AI conversation, reference uploads, generation and custom quotations require later integration.
- Preset pricing and cart eligibility use the existing estimate and commerce paths. The account gate, exact product return and existing cart revisions are preserved. [Phase 01 architecture and evidence](redesign/LUMINOUS_ATELIER_V2_PHASE_01.md)

## Product Detail to Studio · Phase 2

- Studio uses a shared preset handoff with validated entry tools and an exact Back to product destination. A missing size stays unselected. Long sign-in destinations use an expiring reference in the same browser tab. The product selection and the Studio working draft have independent lifecycles.
- The device recovery store isolates working drafts by account, product and initiating selection. Earlier designs remain available when the customer customizes a new selection. The existing cart-edit and checkout revision checks remain in use.
- Product Detail uses native narrow-page reading order. Firefox and Edge verified focus and purchase-jump clearance. The desktop viewer and price stack use measured sticky offsets. [Phase 2 audit, contracts and evidence](redesign/PDP_STUDIO_HANDOFF_PHASE_2.md)

## Product Detail refinement · Phase 1

- The existing Studio banner follows the product introduction, and Configure your ring groups the published options. The Studio link accepts a partial preset and keeps the existing account gate. Direct purchase continues through the Lunar ticket.
- Narrow layouts place purchase before shopping benefits. Smart Focus clears corrected validation and accounts for the navbar and the fixed purchase jump. [Phase 1 audit and evidence](redesign/PDP_REFINEMENT_PHASE_1.md)

## On Hand and On Model skin tone

- The Bar and Signet previews use their existing hand and portrait masters with three aligned lossless skin-region masks. The continuous slider preserves the original pixels at 50 and adjusts the photographed skin while protecting the ring layer and presentation-independent product configuration. Fullscreen and zoom render from the 1536 × 1024 masters.
- [Rendering, mask authoring and comparison evidence](redesign/ON_MODEL_PHASE_2.md#skin-tone-photorealism) · [Regression results](redesign/QA_REPORT.md#on-hand-and-on-model-skin-tone)

## Golden Thread checkout and storefront navigation

- Preset and supported Cart checkout use Details → Review & Pay → Complete. Continue to review validates the current draft and displays read-only contact, receiving, order and deposit information. Real placement happens on the Review & Pay action. The authorized PayOS view checks the order's current first deposit before opening payment, and completion requires the matching provider transaction.
- Development shows optional email, the server-verified test phone code `123456` and an isolated Simulate payment success action. The result uses a demo reference only. Set `MEMORA_CHECKOUT_SMS_PREVIEW=0` and restart to exercise the existing email-based checkout locally.
- The storefront uses the shared Luminous navbar wherever the storefront frame mounts navigation. Focused checkout and Studio have their own task headers. Checkout uses one compact page header and Golden Thread across all three steps. Lunar price groups use distinct spacing for the amount, savings, configuration and actions.
- [Gateway and payment integration notes](redesign/GUEST_CHECKOUT.md#golden-thread-checkout) · [Browser and test evidence](redesign/QA_REPORT.md#golden-thread-checkout-and-storefront-navigation)

## Lunar pricing across Product Detail and Checkout

- Product Detail keeps its matched estimate visible after the 30-second client cache window. Buy Now, Add to bag and Save & return revalidate an older estimate before submitting and require confirmation if the price changed.
- Product Detail, Edit ring and Checkout share the Lunar header and development preview figures. The preview derives the original amount, proposed savings, adjusted total and applicable deposit from the selected estimate. Checkout also shows the current transaction amounts. Cart writes and order review use Gateway pricing.

## Compact Product Detail ticket and validation · 2026-12-18

- Buy Now and Add to bag surface missing selections by the affected size, gemstone setting or personalization control. The first issue receives focus, with native scrolling only when the field falls outside the unobscured viewport. Choosing a size resumes estimate updates and leaves purchase initiation with the customer.
- The compact Lunar Edition Ticket keeps the navy benefits above the price. Its champagne header uses the central campaign schedule and the dev-only 5% preview. The current quote and estimated deposit use the existing financial contract. The lighter ticket frees space for the gallery.
- The female and male On Model portraits use updated ring-finger centers, angles and camera poses for the Bar and Signet GLBs. [Calibration and evidence](redesign/ON_MODEL_PHASE_2.md)

## Checkout phone verification preview · 2026-12-18

- Development checkout requires a matching phone verification and valid contact details before opening the Deposit preview. The server accepts the test code `123456` only in development. Set `MEMORA_CHECKOUT_SMS_PREVIEW=0` to exercise the existing checkout locally. The preview creates no order or PayOS payment.
- Store pickup displays the Operations store address and phone when provided to the web runtime. Set `OPERATIONS_DELIVERY_STORE_ADDRESS` and `OPERATIONS_DELIVERY_STORE_PHONE`, or supply the same public values through `MEMORA_STORE_ADDRESS` and `MEMORA_STORE_PHONE`. The deployed customer Gateway has no checkout store-details endpoint.
- Production guest checkout uses the verified email tied to the active cart. Live SMS needs Gateway issuance, resend, expiration and attempt policies, verification bound to the checkout actor and normalized number, and enforcement during order creation.

## Product Detail On Model pilot · 2026-12-18

- Bar Ring and Signet Fingerprint Classic have an On Model gallery mode with two calibrated portraits, shared skin-tone control, and configured metal and gemstone rendering. Gallery scroll controls appear at the outer ends. The navy shopping-benefits strip appears above the price when editing a ring from checkout, too. [Assets, architecture and verification](redesign/ON_MODEL_PHASE_2.md)

## Lunar New Year 2027 presentation · 2026-12-18

- Development displays the labelled seasonal design preview on eligible routes by default. A bounded production editorial window is optional. The current Gateway needs campaign eligibility and persisted financial breakdowns before 5% is advertised or applied as a live offer. [Architecture and backend handoff](redesign/LUNAR_NEW_YEAR_2027.md)

## Product Detail On Hand pilot · 2026-12-18

- On Hand and On Model are available in Product Detail and the shopping Studio for all five published ring presets. Availability follows the published template and matching GLB in both development and production. The Studio fitting previews render the configured metal and gemstones. Engraving remains visible in 3D View. [Calibration and verification](redesign/ON_MODEL_PHASE_2.md)

## Product Detail Shopping Experience V2 · 2026-12-17

- The preset page puts the purchase ticket below the viewer on desktop and after configuration on mobile. It uses the existing quote and checkout contracts, with per-setting gemstone swatches, a size ruler, a signed-in handoff to Studio, and the shared Digital Memory and Web AR examples. [Implementation and backend mapping](redesign/PDP_SHOPPING_V2.md)
- Navy marks selected preset options, Gold highlights benefits and the navbar cart count, and Ruby accents the price and purchase CTA. [Browser verification](redesign/QA_REPORT.md#purchase-feedback-and-cart-badge)

## Checkout contact, verification and receiving · 2026-12-17

- Checkout validates contact fields in place and focuses the first issue on submit. Guest email verification lives beside the email field. A current signed address review is required for delivery. Pickup and delivery dates become available through Order Detail.
- The order form retries the same signed command after an uncertain response. A same-tab reload directs the customer to Orders for readback. The browser marker contains only an unresolved status keyed to the selected cart and drafts. [Contract mapping](redesign/GUEST_CHECKOUT.md#checkout-contact-verification-and-receiving) · [Verification](redesign/QA_REPORT.md#checkout-contact-verification-and-receiving--2026-12-17)

## Bright Porcelain guest checkout foundation · 2026-12-17

- The checkout shell presents Details, Deposit and Confirmation for eligible guest No engraving orders. Checkout reviews the selected draft and uses cart-bound email verification. PayOS uses the current order-authorized amount and deadline. A matching payment receipt opens Confirmation, and Order Detail owns receiving instructions and booking.
- Edit ring opens the saved preset, updates the same draft with its revision and reviews the price again on return. Contact and receiving selection are held in the current browser session's navigation memory. An expired address review needs a new lookup. [Checkout source mapping and verification](redesign/GUEST_CHECKOUT.md#bright-porcelain-checkout-foundation)

## Preset product navigation and purchase refinement · 2026-12-17

- Product Detail uses native scrolling. The fixed navbar has a porcelain clearance region and separate compact and expand thresholds. The desktop media rail measures its available viewport space and releases at the end of the purchase section. Breadcrumbs scroll with the page.
- Eligible guest presets with No engraving keep Buy Now. Guests who select Fingerprint or SoundWave see Sign in to order before checkout. Authenticated customers return to their preset and review the saved configuration before they purchase. [Scope and verification](redesign/QA_REPORT.md#preset-navigation-and-purchase-refinement--2026-12-17)

## Preset pricing latency and purchase revalidation · 2026-12-17

- The PDP retains the last verified amount during a quote update, labels its state, and waits briefly before showing background checking feedback. An idle quote still expires after 30 seconds. A purchase click rechecks an expired exact quote and continues once if the amount matches. A changed amount needs confirmation. Changing the ring or cancelling invalidates a pending continuation.
- The public estimate BFF overlaps independent catalog reads and the two Commerce calls for the standard-size plain blank path. Both Commerce results must validate. No quote TTL or checkout authorization changed. [Timings, test evidence and backend proposal](redesign/QA_REPORT.md#preset-pricing-latency-and-purchase-revalidation--2026-12-17)

## Product Detail and Checkout review · 2026-12-17

- Buy Now keeps guest ordering available for No engraving. Creating or updating FP/SW designs requires an account. Existing personalized guest drafts remain recoverable for sign-in and review. Design yours checks the account before opening the custom reference and preserves the validated preset as the sign-in destination.
- The PDP names the collection and edition up front, puts the existing Design Yours artwork under the model, and uses circular material samples, a shorter size wheel and a purchase ticket. Digital Memory uses slower paper motion and a rounded sliding tab selection. [Review, screenshots and regressions](redesign/QA_REPORT.md#product-detail-and-checkout-review--2026-12-17)

## Preset and Digital Memory discovery · Phase 4 · 2026-12-17

- **Buy Now** orders the selected catalog preset. The midnight **Design yours** banner opens the validated, read-only reference for that preset. A custom geometry request and quotation contract is still unavailable. The existing Ring Studio configures published designs.
- FP and SW show a compact Digital Memory preview and a separate order opt-in. The drawer uses the original envelope, 14 curated Memory Kit samples and the existing WebAR film. Personal editing stays on the authenticated order-backed Memory route. [Routes, dependencies and screenshots](redesign/QA_REPORT.md#preset-and-digital-memory-discovery--phase-4--2026-12-17)

## Preset interaction and quote verification · 2026-12-17

- Product configuration updates before pricing finishes. The PDP keeps the previous verified amount during an update, reuses short-lived exact quotes, and checks quote freshness again before a cart write. The server still reprices checkout.
- The existing GLB canvas keeps its camera through material and stone edits. Rotation stops after manual interaction, and configured stills do their render work near the viewport. [Pricing audit and browser evidence](redesign/QA_REPORT.md#preset-interaction-and-quote-verification--2026-12-17)

## Preset shopping layout · 2026-12-17

- The PDP leads with the live jewelry viewer and separates product identity, Your ring, Make it personal and one purchase summary. Its total reflects the current catalog configuration, and all-NONE shows an estimated first deposit using the current 30% calculation.
- The real viewer, Finer Details, Warranty & Care and midnight Design Yours banner use their existing components and visual rules. Size 14 remains selectable where the catalog supports it. The verified Mobile table has no size 14 measurement, so the PDP reserves the measurement row and shows that the dimensions are unavailable. [Verification and screenshots](redesign/QA_REPORT.md#preset-shopping-layout--2026-12-17)

## Guest checkout recovery · 2026-12-17

- Local Guest and Account settings now follow the ignored `.env` setup. The configured Gateway issued and reused a scoped browser guest session. No account login is required for confirmed all-NONE checkout eligibility.
- Checkout keeps the preset edit link, a sticky desktop summary, collapsible mobile details and a first-deposit estimate from the current all-NONE quote. The PayOS return verifies the exact attempt through the authorized order endpoint. [Root cause, endpoint inventory and business rules](redesign/GUEST_CHECKOUT.md#local-recovery-and-purchase-review--2026-12-17)

## Final preset product and checkout refinement · 2026-12-17

- The preset page gives the jewelry gallery, current estimate and Buy Now the strongest emphasis. It uses compact selection groups, a distinct Custom reference and a shared feedback treatment through checkout, payment, Memory edits and handover.
- Warranty & Care uses an ivory three-column table with separate champagne headers. The updated lifetime cleaning and six-month technical coverage passed fixture verification. The deployment flag stays unset while Operations uses the 12-month claim window and Commerce has no verified automatic lifetime entitlement for the new cohort. [Aftercare policy and activation](redesign/RING_AFTERCARE.md) · [QA results, screenshots and source files](redesign/QA_REPORT.md#final-preset-product-and-checkout-refinement--2026-12-17)

## Preset discovery and personalization · 2026-12-17

- The PDP invites visitors to explore a custom design reference using MEMORA artwork for the current ring. The reference carries the published template and validated configuration. Starting a custom design and obtaining a quote require dedicated backend contracts.
- Digital Memory discovery has Experience, Templates and WebAR tabs. A scoped 920 ms reveal uses the Landing Page envelope layers and poses. Sample browsing is independent of Digital Memory opt-in. [Interaction verification and Custom contract gaps](redesign/QA_REPORT.md#preset-discovery-and-personalization--2026-12-17)

## Premium preset product detail · Phase 2 · 2026-12-17

- The PDP uses a centered MEMORA size wheel, catalog gemstone and engraving controls, a stable price display and a direct return to the configured ring. The sample Memory drawer opens the matching layered envelope without changing the ring configuration. [Implementation and browser evidence](redesign/PRESET_PRODUCT_PHASE_2.md)

## Preset Guest Checkout · 2026-12-17

- Buy Now distinguishes anonymous visitors from expired account sessions and service outages. The checkout form preserves the recipient and fulfillment through price re-review, and return from a direct preset purchase restores its configuration.
- Guest `NONE` still requires cart-bound email verification. FP/SW guest review preserves the draft, its quoted price and Digital Memory selection. Order creation for FP/SW guests, secure post-deposit access and the new payment schedule require the updated Commerce contract. [Contract and implementation audit](redesign/GUEST_CHECKOUT.md)

## Preset Product Detail V2 · 2026-12-17

- The PDP offers catalog-backed size shortcuts and decimal entry, compatible stones, published personalization packages, Buy Now and Add to bag. Both purchase actions use the same validated cart and checkout contracts.
- The desktop gallery sticks beside taller purchase information. The default 3D view rotates slowly and has a pause control. Its configured illustration uses the same published model, selected metal and supported gemstone settings. The PDP also shares the Collections footer and uses the mobile app's aftercare artwork.
- Design yours opens a read-only Custom reference while the authenticated geometry and quotation flow has no verified backend contract. The new ring aftercare terms are marked as pending rollout. [Audit and changed files](redesign/PRESET_PRODUCT_DETAIL_V2.md) · [Verification](redesign/QA_REPORT.md#preset-product-detail-v2--2026-12-17)

## Preset Product Detail · 2026-12-17

- Published rings have a purchase configuration for compatible metals, stones and size. Buy Now uses the existing cart and checkout, and Design Yours carries the validated configuration into Studio.
- The page uses published photography where available, a shared interactive 3D preview and separate warranty and care guidance. [Catalog audit and source changes](redesign/PRESET_PRODUCT_DETAIL.md) · [Verification](redesign/QA_REPORT.md#preset-product-detail--2026-12-17)

## Landing experience · Phase 3 · 2026-12-16

- The Hero holds copy slightly longer during the initial lift and gates interactive links against the visible silk edge. Assembly holds the fingerprint source, finished Signet, recording source, finished Bar and paired composition without camera drift. The packaging and delivery contacts remain in the original pose order. Gallery direct selections cache their destination geometry.
- The production build and runtime configuration are separate checks. [Timeline, browser evidence and runtime limitations](redesign/QA_REPORT.md#landing-experience--phase-3--2026-12-16)

## Collection Showroom · Weighted Cabinet Morph · 2026-12-16

- Cabinet rail selections now reach their destination directly while keeping the existing natural-scroll exhibition. Homepage reloads start at the campaign, and the Luminous navbar shell uses a transparent border. [Cabinet QA](redesign/QA_REPORT.md#collection-showroom--weighted-cabinet-morph--2026-12-16)

## Landing experience · Phase 2 · 2026-12-16

- Home retains responsive Lenis wheel input and native touch. The silk follows document position with its own tension and hem response. Assembly uses a .52 s scrub and loads the 3D scene when approached. Deep links set up the same score as the root URL.
- Gallery starts its overview after the Assembly overlap. Exhibit navigation uses the shared interruptible scroll bridge. The Atelier has a shorter settling hold and leads into the same opaque Digital Memory reveal. Envelope replay yields to scrolling and the muted Memory Lens film can resume after leaving view.
- Ring Studio uses published model configuration and prepared concept data. The source audit found no verified AI design flow. [Phase 2 evidence and follow-up](redesign/QA_REPORT.md#landing-experience--phase-2--2026-12-16)

## Landing experience · Phase 1 · 2026-12-16

- The Mini Studio intro wraps within the desktop copy column and follows the standard flow on mobile. The design CTA sits below the description.
- The hero names the two engraving options. Assembly identifies Fingerprint and SoundWave on separate rings, including in the still storyboard. The Collection link names the Mini Studio destination, and the prompt composer identifies its prepared design examples.
- The Digital Memory gallery labels its sample preview and points to the scanning explanation. Memory Lens explains engraving eligibility and sharing alongside the supplied video. Hero, Assembly, Showroom and the Atelier-to-Memory sequence share a landing gutter.
- Phase 2 starts with the scroll and transition audit. Phase 1 uses the existing models, media, timelines, CTA routes, catalog and access contracts. [Phase 1 evidence](redesign/QA_REPORT.md#landing-experience--phase-1--2026-12-16)

## Storefront navbar refinement · 2026-12-16

- The Luminous navbar keeps its existing menu score and measures compact width from the mounted action row, symbol, padding and clearances. It settles at a 52 px shell height and a 26 px radius. The full navbar stays 64 px tall with centered navigation.
- Utility controls use 18 px Lucide icons and keep 44 px hit areas. The storefront preserves the account, inbox, cart and order destinations and reduces the wordmark on narrow screens.

## Collections podium · 2026-12-16

- Aurelia, Nocturne and Roseraie use the supplied round ceramic podium in the Cabinet and their lead chapter images. The offline renderer seats each verified ring at the GLB's RingAnchor and outputs WebP artwork for the existing Collections layout.
- The source is in `scripts/quality/assets/ring-podium.glb`. Regenerate the six Collections images with `node --experimental-strip-types scripts/quality/render-showroom-assets.mjs public/showcase/cabinet --collection-podium`.
- The Collection Detail heroes use transparent renders of that same podium in warm cream for Aurelia, cool blue-gray for Nocturne and muted rose for Roseraie. Regenerate them with `node --experimental-strip-types scripts/quality/render-showroom-assets.mjs public/showcase/cabinet --collection-salon`. The hero selects the artwork only after the existing catalog checks. If the artwork fails to load, the ring image remains available without a CSS podium. Lavender remains an editorial chapter without a published hero ring.

## Memory Lens · One Continuous Story · 2026-12-16

- The homepage hero uses a new daylight portrait with desktop and mobile crops. Its typography and scroll choreography use the existing First Encounter implementation.
- Memory Lens uses the supplied MEMORA AR Phone Promo with a dedicated mobile framing. It plays muted the first time the film enters view and pauses offscreen or in a hidden tab. Reduced-motion visitors start playback on request, and all visitors can control sound and replay.
- The homepage and Collections use the shared curved SiteFooter. The home footer points to the atelier, Digital Memory and customer help. The Collections footer prioritizes sizing, design and engraving.

## Digital Memory · The Sealed Memory · 2026-12-15

- The Creative Atelier leads directly into Digital Memory. On desktops where the room fits, it holds for 25svh before the opaque Porcelain page scrolls over it. One shared 100svh overlap extends the sticky track and offsets the next section equally, keeping the document length stable. The reveal reverses with the existing scroll and uses a clean cut on narrower or shorter viewports and with reduced motion. The old `#journey` link lands at the start of Digital Memory.
- `#memory` is now `components/showcase/digital-memory/`. It replaces the earlier Living Archive component and its CSS-drawn envelope (`memory-archive.tsx` and `memory-archive-motion.ts` are removed). The sample data, the full-size preview and the Memory Lens closing are reused.
- **Envelope.** `EnvelopeScene` uses the five V3 styles: Midnight Signature, Ivory Vow, Sage Ripple, Rose Keepsake and Saigon Heritage. The opening sample is Sweet Ribbon in Rose Keepsake. The opening envelope and featured print use more of the available width and height.
  - All five layers share the 1200 × 1400 artboard at one scale. Hinge, flap length, seal and pocket footprint are read from the pack's `manifest.json`.
  - The scene is the only stacking context, so the poster can sit between the back and the pocket.
  - The flap turns back on its hinge (`rotateX` 0 → −180°). The outer face gives way to the lining at edge-on. The open lining sits behind the body.
  - The seal lifts and is set down on the pocket's lower right.
  - The poster uses the rotated footprint and pocket bounds in each style's manifest. It slides out sideways before turning upright and moving to the gallery. Replay recalculates the footprint, seal position and clearance for the selected style.
- **Score.** On desktop (≥ 981 × 700, motion allowed), the reversible score follows the shared Lenis scroll position across an 82svh sticky hold.
  - The beats are: arrive and hold, seal, flap, extraction, fan, then the settled hold.
  - The envelope and poster share a timed pose. The scene recalculates that pose against current stage geometry on resize.
  - The opening flap tip is kept below the navbar.
  - Phones, short viewports and reduced motion use document flow and "Open the envelope". This plays the same timeline by time, or jumps to the open state with reduced motion, and hands focus to the gallery.
- **Gallery.** Prev/next, side-poster click, horizontal drag and arrow keys change the active memory. Gallery controls are inert until the score settles, and focus moves to the heading when they become inert.
  - Selection survives scrolling back. "Replay opening" loads the selected template's own envelope and plays the same score on desktop, where scrolling can take over at any time. In document flow, Replay returns to the sealed state so the visitor can open it again.
  - If an envelope layer fails, the gallery remains available. The full-size preview can fall back to the Kit thumbnail and then to the existing `MemoryPoster` renderer with public sample artwork.
- Ten samples still use their 480 × 640 Kit thumbnails, which soften at the larger desktop display sizes on 2× screens. Higher-resolution renders would need their sample photos. [Art direction and assets](redesign/ART_DIRECTION.md#digital-memory--the-sealed-memory)
- Viewed the curtain at 0%, 25%, 50%, 75% and 100% in Edge and checked reverse scroll, Mini Studio prompt retention, and the focus handoff. The cut and pink opening were checked at tablet and phone widths. Headless WebKit verified iPhone-sized reduced motion. Focused ESLint, TypeScript and the Webpack production build passed.

## Chapter II stuck on the poster stills · 2026-12-15

- **Symptom.** Sometimes after a reload, the chapter stayed on a still image ("A chosen detail" in a boxed caption) with no 3D, no notes and no motion.
- **Root cause.** `offerLive()` let the late renderer take over only at the foundation (score ≤ .052) or after .99. A reader who entered the chapter while the GLBs and engraving textures were still loading passed the foundation first. Loading takes seconds on a cold dev compile or a slow connection. When the renderer then became ready it was refused, and the page stayed on the phase stills for the rest of the chapter, unless the reader scrolled back to the top of it.
- **Fix.**
  - The renderer now takes over as soon as it is ready, at any point of the score. The only thing that still holds the swap is a curtain in mid-reveal, and the handoff observer offers it again once the curtain is revealed.
  - Poster and canvas crossfade over 480 ms instead of switching visibility, so a takeover mid-chapter does not pop. The live stage already shows the current pose.
  - While the models load, the still's opaque frame is feathered at its sides and foot, and the caption uses the live note style (bronze rule, serif title, copy, no panel).
- **Verified** on local `next dev` (Edge), with catalog, sample and GLB requests each delayed by 3.5 s and the reader at score .155 before loading finished. The stage took over at about 12 s without the reader scrolling back. Before the fix it stayed on the still. The normal path at 1440×900 and 390×844 and the reduced-motion storyboard are unchanged, and `tsc` and ESLint are clean.
- The `bis_skin_checked` hydration warning seen in the same session comes from a browser extension (Bitdefender) rewriting the DOM before hydration. It is not an app mismatch.

## Chapter II sample trace and step index · 2026-12-15

- **Trace to material.** At the start of the Touch and Voice beats, the published sample (the same `/api/engraving-examples` SVG the relief uses) appears as a flat specimen in free space beside the ring. It is labelled "Sample fingerprint" or "Sample recording", and both labels sit under the existing "Sample traces" disclosure.
  - The print is read top to bottom under a thin bronze capture line. The recording plays left to right under a playhead.
  - The specimen then travels onto the floating source plane. An affine map from the plane's four projected corners brings it there in the plane's own perspective.
  - Over the last part of that flight the stage fades the source in whole beneath it. The source's former left-to-right sweep is gone, so the trace is drawn once. Descent and relief reveal are unchanged.
  - Timing is in `assemblyTraces` (`assembly-score.ts`): the scan is in scroll units, and the flight uses the existing `tracePose` draw and approach poses.
  - Placement follows the note docking. Each specimen keeps clear of both rings and of the note on screen:
    - The fingerprint goes on the side with more room.
    - The recording stays on the left or top, because the Bar enters from the right.
    - On phones both go above the ring.
  - The specimen keeps its place once it is flying. The SVG is a mask on a blob URL, rasterized once and revoked on teardown.
- **Step index.** "01 Form · 02 Stone · 03 Touch · 04 Voice · 05 Box · 06 Journey" sits on the bottom edge opposite the disclosure, with one hairline per step and the current step in ink.
  - Touch and Voice start with their beats, so the step changes as the trace appears.
  - On phones it becomes six ticks under the navigation, with the current step named below. It appears once the heading has faded.
  - It renders only in the live 3D path. The reduced-motion storyboard is unchanged.
- Verified on local `next dev` (Edge, catalog via the dev API) at 1440×900, 1366×768, 1920×1080, 390×844 and 320×700, through the scan, flight and hand-off frames of both beats and the van beats. There were no page errors. Reduced motion shows the storyboard with no specimen or index. `tsc` and ESLint are clean.

## Chapter II type and van scale · 2026-12-15

- The type is now larger, in the spirit of an editorial display headline, so it holds its own beside the 3D pieces:
  - The heading is `clamp(46px, min(5vw, 8svh), 100px)`, 72 px at 1440×900 and about 86 px at 1920×1080. It follows the smaller of width and height because the opening poster's ring scales with viewport height, and the heading must stay clear of the ring's top face.
  - Note titles are `clamp(36px, 3.6vw, 62px)` and note copy `clamp(17px, 1.3vw, 21px)`.
  - The note column is `clamp(240px, 22vw, 380px)`, so every note still finds a clear dock.
  - Mobile has a larger heading (38–50 px), titles of 30–36 px and copy of 16 px.
- The van shots frame tighter on desktop (spans 4.3 and 4.55, previously 5.75 and 6.04), so the van grows from about 36% to 48% of the width and sits a little lower.
- On phones the van shots gain a centred `narrowTarget`. The van used to be cut off at the right edge there, because the desktop target offsets it to make room for a left-hand note.
- Verified on local `next dev` (Edge) at 1440×900, 1920×1080, 390×844 and 320×700. Every note that appeared before still appears, with no page errors, and `tsc` and ESLint are clean.

## Chapter II weighted score · 2026-12-14

- The Art of Becoming moves in eight weighted beats: an eased onset, a steady glide and a long settle, with short rests between them. Each beat's scroll budget follows its visible movement. The cargo sequence now has about three times its former travel, and sticky travel is 470 svh on desktop and 420 svh at 720 px and below. The camera keeps a slow scroll-driven orbit and push-in during rests. Camera moves span their beats, and a 1 s assembly scrub carries momentum after the wheel stops. Annotation rule, title and copy enter and leave as one rising block. The heading, notes and captions are larger. [Motion system](redesign/MOTION_SYSTEM.md#v8-showcase-choreography)
- Verified 2026-12-14 on local `next dev` (Edge, catalog via the dev API): `capture-v8.mjs stage` and `interruptions` pass at 1440×900 and 390×844, ESLint and `tsc --noEmit` are clean, and the GPU wheel trace runs at 60 fps with the camera drifting through holds. `assembly-capture.mjs` now enters at the foundation, as V8 requires, and passes at 390, 320, 1024 and 1920 widths and in the short-viewport storyboard. At 1440 every pose, note, hold and reverse check passes. The final `#showroom` check expects an 84 px offset, but the desktop Gallery journey lands at 0 (`scroll-margin-top: 0`). That stale V7 expectation is still open.

## Chapter IV · The Creative Atelier · 2026-12-15

- The central ring sits beneath a shared editorial heading and compact light switch. The filled Ring Studio CTA sits below the heading’s supporting copy. Floating Metal, Stone and Engraving controls open one adjacent tray at a time by hover, touch or keyboard. Desktop adds a 25svh hold when the room fits. Narrow and reduced-motion layouts follow the document.
- Daylight opens with broad diffused reflection panels and a soft floor bounce. Midnight uses a warmer overhead strip and a stronger, cooler rim. One demand-rendered Canvas reuses the room’s reflection probe during rotation. The accessories use offline metal and synthetic engraving swatches, with faceted gemstone previews reflecting the catalog cut and color.
- Shuffle types a different prepared prompt into the composer. Sending it loads the corresponding catalog model. The current ring stays visible during loading, then recedes into low light before the new ring arrives in a reflection sweep. Drag gives a full horizontal turn. Auto rotate runs on demand while the sculpture is visible and stops when the visitor drags or resets the view.
- Ring Studio receives the active template, variant, compatible stones and personalization package. Existing drafts and cart edits keep precedence. [Prepared prompts and handoff](redesign/ATELIER_CONCEPTS.md)

## Chapter IV refinement · The Personal Atelier

- Home presents a wide Midnight studio with an upper editorial header, an unframed ring on the left, and configuration controls on the right. The phone stacks the header, ring, controls and design link in document flow.
- Published Signet, Bar and Bypass forms offer three 18K finishes where active. The selected variant determines the supported gemstone seats. Fingerprint and SoundWave use the corresponding published form and sample placement. [Art direction](redesign/ART_DIRECTION.md#chapter-iv-refinement--the-personal-atelier) · [Motion](redesign/MOTION_SYSTEM.md#chapter-iv-refinement--the-personal-atelier) · [Catalog](redesign/BE_HANDOFF.md#the-personal-atelier-preview-contract) · [QA](redesign/QA_REPORT.md#chapter-iv-refinement--the-personal-atelier)

## Chapter IV · The Living Atelier · 2026-12-13

- The homepage now opens a Midnight studio between the Gallery and Customer Journey. The published Signet fills the right side of the desktop layout. On phones the copy, sculpture and metal samples stack in document flow.
- Three verified 18K gold finishes drive the 3D preview and the matching Ring Studio route. When the live scene is unavailable the same model is shown as a render in the selected finish. [Art direction](redesign/ART_DIRECTION.md#chapter-iv--the-living-atelier) · [Motion](redesign/MOTION_SYSTEM.md#chapter-iv--the-living-atelier) · [Catalog](redesign/BE_HANDOFF.md#the-living-atelier-catalog-and-studio-handoff) · [Verification](redesign/QA_REPORT.md#chapter-iv--the-living-atelier)

## The Moving Anthology · 2026-12-13

- The Cabinet on `/collection` is the in-page index for Aurelia, Nocturne and Roseraie. The next sections use a warm portrait, a Deep Ocean panorama and a reverse Warm Porcelain portrait. The Explore links still open the existing Salon routes.
- Champagne, ocean-blue and rose-gold fabric overlap the three chapter boundaries. The Gallery Relay animates the artwork over normal scrolling. The Cabinet and chapter jewelry imagery remain bound to confirmed catalog membership. [Art direction](redesign/ART_DIRECTION.md#the-moving-anthology) · [Motion score](redesign/MOTION_SYSTEM.md#the-moving-anthology) · [Catalog and pricing](redesign/BE_HANDOFF.md#moving-anthology-pricing-and-provenance) · [Verification](redesign/QA_REPORT.md#the-moving-anthology--2026-12-13)

## Chapter II annotations · 2026-12-13

- Live assembly annotations use a short horizontal brass rule. The text keeps a clear margin around the product and retains its scroll-based entrance and exit. [Art direction](redesign/ART_DIRECTION.md) · [QA](redesign/QA_REPORT.md)

## Chapter III full-viewport journey · 2026-12-13

- The homepage Gallery holds its complete architectural overview, then unfolds Aurelia, Nocturne and Roseraie with the document scroll. The primary Collection action stays in the header. Three shared campaign plates use verified catalog geometry. Tablet portrait, phone, short viewports and reduced motion present the same stories in normal flow. [Art direction](redesign/ART_DIRECTION.md) · [Motion score](redesign/MOTION_SYSTEM.md) · [Verification](redesign/QA_REPORT.md)

## Jewelry Cabinet and Collection Salon · 2026-12-13

- `/collection` presents the confirmed collection exhibits in one Porcelain room. `/collection/[id]` puts the published designs directly below a compact portrait. Both routes use the Luminous navbar and scroll in document flow. Product Detail shares the brand treatment and retains its product and Studio entry.
- Three representative and five supplemental images come from published MEMORA GLBs. Each local poster requires an exact collection variant and matching asset version at runtime. The Salon uses catalog images where available and reserves the image area for designs without suitable media. [Art direction](redesign/ART_DIRECTION.md#jewelry-cabinet-and-collection-salon) · [Catalog handoff](redesign/BE_HANDOFF.md#collection-cabinet-and-salon) · [Verification](redesign/QA_REPORT.md#jewelry-cabinet-and-collection-salon--2026-12-13)

## Navbar motion restoration · 2026-12-13

- The Storefront Menu restores the `2f0a77d` 1,020 ms reversible score, including the delayed height and staggered link reveal. Its current compact header remains 54 px and the page scrollbar stays hidden across Customer Web. [Motion contract](redesign/MOTION_SYSTEM.md) · [QA](redesign/QA_REPORT.md)

## Chapter III Gallery refinement · 2026-12-13

- The Gallery uses newly lit desktop and phone views of the three verified rings. Aurelia leads the composition, and Nocturne and Roseraie place their labels below full-width art. Hover and keyboard focus leave the artwork in place.
- The delivery transition uses one structural reveal. The document and full-page loading cover hide scrollbar indicators. Scroll policies, nested controls and links keep their current ownership. [Art direction](redesign/ART_DIRECTION.md) · [Verification](redesign/QA_REPORT.md)

## Renaissance V8 · 2026-12-13

- First Encounter blends early scroll into the silk lift and resolves onto the same Signet composition across the poster and live renderer. The existing global wheel and native touch policies govern the sequence.
- The Art of Becoming uses a monotone scroll score, deliberate camera holds and measured packaging contacts. The ring reaches the velvet before the lid moves, and the van leaves after its hatch closes. Its departure opens the actual Gallery of Identities. [Art direction](redesign/ART_DIRECTION.md) · [Motion system](redesign/MOTION_SYSTEM.md) · [Evidence and validation](redesign/QA_REPORT.md)

## Renaissance Chapter III · 2026-12-13

- The homepage showroom presents Aurelia, Nocturne and Roseraie as architectural exhibits. Each uses an offline render of a published model and an active finish. The homepage resolves the catalog on the server and links directly to existing collection routes.
- Chapter II's departure opens the actual Glacier gallery. Showroom scroll, keyboard and touch stay native, and the closing row leads into the existing Digital Atelier. [Art and assets](redesign/ART_DIRECTION.md#chapter-iii--the-gallery-of-identities) · [Browser and catalog QA](redesign/QA_REPORT.md#chapter-iii--the-gallery-of-identities)

## Customer Web Global Motion · 2026-12-13

- The root layout applies four motion policies. Home and discovery use one Lenis wheel owner with native touch. Studio, forms, account and transaction routes use native scrolling. Collection chapters and the design rail share the document with the rest of the page.
- Storefront navigation starts immediately. Feedback comes from the existing destination and local loading state. Shared control and overlay timings, menu focus, scrollbar access and reduced motion apply across the Customer Web. [Usage and ownership](redesign/MOTION_SYSTEM.md) · [Verification and environment limits](redesign/QA_REPORT.md)

## Renaissance V7 · 2026-12-13

- The homepage silk, assembly and Showroom now share a continuous scroll sequence. The 3D score holds the blank ring, the seated sapphire, the finished traces and the packaging before the next movement. The cargo floor, door and presentation insert use measured model-space coordinates.
- The floating homepage bar measures 54 px at compact, with the original 64 px flat and expanded header heights. An unanchored hard reload of the homepage returns to First Encounter. Explicit chapter links and history retain browser navigation. [Motion and art direction](redesign/ART_DIRECTION.md) · [V7 verification](redesign/QA_REPORT.md)

## Renaissance Chapter II · 2026-12-13

- The Art of Becoming is restored behind the V6 silk curtain. The title sits at the top left. The shared camera centers the two rings, the packaging and the delivery van through their contact beats.
- Annotations follow their projected contact points, sit outside the rendered product bounds where space permits and fade when the beat ends. The chapter reserves 395 viewport-height units of travel on desktop and 350 on mobile. The poster sequence remains available in normal flow for reduced motion and rendering failure. [Art direction](redesign/ART_DIRECTION.md) · [Browser QA](redesign/QA_REPORT.md)

## Renaissance V6 · 2026-12-13

- First Encounter on dev uses Luminous Silk Fold. The Soft Radiance photo and copy leave above a separately shaded silk hem. The existing Trace to Metal controls become available at the handoff. Direct chapter links, reduced motion and short viewports keep normal flow.
- The hero accepts a generic incoming plane marked ready or poster. The plane and its initial presentation are owned by the incoming chapter. [Art direction and integration contract](redesign/ART_DIRECTION.md) · [Rendered evidence](redesign/QA_REPORT.md)

## Renaissance V5 · 2026-12-13

- First Encounter on `dev` uses Soft Radiance from baseline `8b4087d1dbed008b9c43adb384b676ea124e3b14`. A bounded native-scroll curtain reveals the single, actual Trace to Metal section. Direct chapter links and reduced-motion layouts use normal flow. The approved navbar and adaptive MEMORA mark use their existing presentation.
- [Art direction](redesign/ART_DIRECTION.md) covers the imagery and curtain score. [Browser QA](redesign/QA_REPORT.md) links both scroll directions, videos, measured reveal coverage and remaining environment limits.

## Renaissance V4 · 2026-12-13

- First Encounter on `dev` uses the Warm Luminous Luxury campaign based on `d1d9c4794a036bbb3b7965a83b5f0148591b75ed`. The native Silk Reveal enters the existing Trace to Metal chapter directly. The navbar uses its original rounded geometry and the official adaptive MEMORA artwork.
- [Art direction](redesign/ART_DIRECTION.md) records the campaign studies, imagery and scroll beats. [Browser QA](redesign/QA_REPORT.md) records the intermediate frames, continuous recording and interaction results. Runtime work covers First Encounter, its incoming Trace boundary and homepage navigation presentation.

## Renaissance V3 · 2026-12-13

- V3 is in the `dev` working tree at `4aa202674b049c8bab8b5a1d3f77b846f147de3e`. The active homepage uses the human-led First Encounter, the supplied MEMORA logo and a scoped portrait-to-macro-to-Fingerprint sequence into `#capabilities`.
- [Art direction and brand system](redesign/ART_DIRECTION.md) record the reusable lockups, art provenance and motion score. [QA](redesign/QA_REPORT.md) records actual browser runs and runtime acceptance still open. This phase adds no Gateway requirement or commerce and personalization writes.

## Renaissance V2 · 2026-12-13

- `dev` baseline is `84bfcd4676bccd8668a39d214ef704e4bbba89b3`. The active homepage now covers the layered hero, trace-to-metal experience, four-chapter showroom, illustrative Ring Studio finishes, customer journey, Digital Memory and support closing.
- Follow the [scene plan](redesign/V2_SCENES.md), [art direction](redesign/ART_DIRECTION.md), [QA handoff](redesign/QA_REPORT.md) and [backend boundaries](redesign/BE_HANDOFF.md). This phase covers the flagship landing and its navbar presentation. Product, cart, checkout and account routes use their existing business integration.

## Renaissance · 2026-12-12

- Work is on `dev` at baseline `13b523a` per the latest user instruction. The homepage entry now renders Luminous Identity. See [direction and assets](redesign/ART_DIRECTION.md), [reference research](redesign/REFERENCE_RESEARCH.md), [route impact map](redesign/ROUTE_INVENTORY.md) and [skill registry](skills/REGISTRY.md).
- The campaign serves independent desktop and mobile WebP crops. Fingerprint and SoundWave in the engraving reveal are illustrative. Catalog, Orders, Checkout, Studio and private Memory retain their normal routes and Gateway ownership.
- Pruned Taste Skill's starter and demo asset library from the project after checking application references. Removed the two temporary QA checkouts and archived intermediate screenshots outside the workspace. The original baseline and final QA evidence remain available. See the [skill registry](skills/REGISTRY.md) for restore behavior.
- [Milestone QA](redesign/QA_REPORT.md) tracks browser evidence and open gates. Continue with the Collection and Product showroom after the flagship is verified. Follow the route map for subsequent Studio and protected workflows.

Updated 2026-12-11. Scope `memora-web`. Use [Portal main flows](../../memora-portal/docs/new-flow/) for the product baseline and `DECISIONS.md` for customer web context. The [BE review guide](../../memora-portal/docs/implementation/WEB_REVIEW.md) lists route coverage and environment settings.

## My Orders and direct Memory editing

- My Orders and Order Details show baked GLB previews for the five published ring templates and five known metals. The current order material selects the image directly. Unmapped configurations use the live catalog renderer. Design & Versions opens a ring-specific loading view. The ring folio groups status, revision and Studio actions together and keeps source details separate from history.
- Order Details and My Orders revalidate pending design and quote status from the existing account inbox stream, with a periodic visible-tab check. They show partial approval by ring, wait for Manager publication after full approval, and offer the review and P2 flow once the Gateway identifies the issued Final Quote. Edge verified these transitions in both views with controlled responses at 1440 and 390 px. The reported order needs its authenticated account session for live verification.
- Order Details opens the exact Memory editor after P1. A Memory without a template opens its template picker. The owner poster automatically displays verified engraving artwork or offers a link back to setup. New template selections enable the production engraving as their signature. Previously shared posters honor their saved signature visibility.
- My Memories opens on Activated and has separate Pending activation and Archive tabs. The activated card opens a dedicated view of the saved poster. Editing and card settings are separate links. The SoundWave vinyl control sits with the artwork in both the editor and the display view and plays the full authorized recording on demand. One PIN unlock covers the poster and permits the server to issue a separate, card-bound media proof. Recipient access follows its existing media policy.
- The Memory editor reserves independent space for its preview controls, entire poster and audio player. The gallery places the player alongside the poster on wide screens and below it at narrower widths.
- Edge verified delayed order reads, direct editor and gallery entry, the saved engraving and empty prompt at 1440, 390 and 320 px. These checks used controlled customer data and real published ring models. The authenticated Gateway scenario remains open.

## Checkout recovery, engraving review and owner Memory

- A failed Studio availability check offers Material editing on the affected ring. Unsaved rings go directly to Material. Saved rings open the same Studio with their current cart revision, then return to the original selection after saving. Checkout reviews the same draft IDs again.
- Artwork, Placement and Review now share the Fingerprint Studio. A saved Fingerprint crop supplies the exact frame, including Heart. Dragging the crop edits a local framing guide. Placement previews update on the supported plane before a save. The Gateway still validates and saves the placement. SoundWave and Fingerprint send the exact saved engraving for review from Studio.
- Folio and Studio both show Revise design when the Gateway allows the customer to open a revision. The Review step opens the newly verified draft in Studio. Active Manager review shows why the edit is temporarily unavailable. Manager-requested changes remain separate from the customer's one revision.
- Order Details explains the physical handover and scan target requirements and links to Memory Lens for active cards. Consent loading keeps the policy skeleton clear of the dialog header.
- The signed-in and guest Delivery QR endpoints distinguish a missing delivery date, an unpublished trip, handover recovery, and an expired or unreadable QR session using the Gateway handover read. QR issuance remains tied to publishing the delivery trip. The reported order requires an authenticated owner session to verify its specific reason.
- Completed home deliveries show a delivery confirmation in Order Details. Both account and guest QR endpoints close the flow as soon as the authorized order read returns Completed, including requests from a stale tab.
- Edge verified the same draft survives Material changes, both review submissions, a live Fingerprint placement change on the published Signet GLB, and full Memory playback and the scanner dialog. Private order and recording responses used controlled fixtures. A physical scan and authenticated Gateway order test remain open.
- Gallery verification used the real pages with controlled account data at 1440, 390 and 320 px. It covered tab separation, delayed artwork and audio, a protected card, keyboard playback, reusing the audio after pausing, opening the editor from the display, and separate poster and player bounds. At the same widths, Edge verified immediate published-ring thumbnails, the delayed Ring Folio shell, entering a verified revision draft, and the active-review lock. Authenticated Gateway acceptance remains open.

## WebAR · Memory Lens

- My Memories places the scanner card above the poster. The owner view distinguishes a missing target, a target that could not be verified and a loading read. The order link opens this section directly. The navbar bell uses the same circular hover treatment as adjacent icons, with the unread count positioned separately.
- My Memories and Shared Memory use the signed target for on-device matching. After a local match on a card with a PIN, the scanner sends one frame through the storefront to the Gateway's `POST /memory/ar-scan`. The camera stops after the success transition. The renderer opens automatically with the matched ring's catalog model, selected metal and ordered size label. Digital Memory keeps its existing protected poster and PIN flow.
- BE `c781bd87` carries the production-locked ring design from `4870a98f`. The public lookup requires an active card with a PIN. Stone placements must be explicit or uniquely resolvable for the purchased variant. The preview uses the approved planar engraving when the SVG, GLB UV origin and mapping version are available. Cylindrical engraving requires an angular-to-UV mapping. The standalone public entry and PIN-from-scan flow remain separate. [AR clarifications](MEMORA_FE_to_BE_AR_Scan_Clarifications.md)
- Edge at 320, 390 and 1440 px verified the circular bell, above-poster scanner, delayed responses, one frame sent after a real OpenCV match, camera release and rotation of the published GLB. The camera and Gateway match response were controlled fixtures. Authenticated acceptance with the reported order and a physical ring remains open.
- HungND includes KhanhnhuPham's recipient loading fix and gated WebAR QA page with Fingerprint and SoundWave targets. QA uses the same recognition transition and reads its test images from the QA routes. The demo's sample Digital Memory uses the storefront poster renderer and opens independently. Edge verified both targets with a simulated camera and verified that the QA page and its images are unavailable with default settings. [QA instructions](WEBAR_QA.md)
- TypeScript, scoped lint and 24 focused tests passed. Edge verified the full-width card, real worker match and camera shutdown with synthetic inputs at 320, 390 and 1440 px. The 320 px run used reduced motion.
- Scoped lint, TypeScript, 563 domain tests, Webpack and controlled Chromium QA passed. The real OpenCV worker matched a synthetic target through a simulated camera. Physical-ring and live protected Gateway acceptance remain open. [Memory Lens report and screenshots](MEMORY_LENS_REPORT.md)
- Phase 01 compacts the scanner for landscape feeds on portrait devices, separates camera permission from preparation, and rechecks access through the existing Memory read. Owner and recipient posters use signed processed signature artwork through private BFF reads. Recipient notes and photos already represented on the poster have accessible equivalents. [Phase 01 report and screenshots](MEMORY_EXPERIENCE_PHASE_01_REPORT.md)

## Digital Memory Kit · Gateway `a06fcfb0`

- The Memory editor uses a larger poster on a dark stage. Sample shows the intact artwork and Your poster shows the editable version. The large template sample fits between the dialog header and footer without scrolling. The gallery scrolls separately. Luminance masks clip rotated photos to their authored frames. Photo upload validates the format from file contents and applies the 8 MiB limit per photo.
- The editor opens the saved poster directly from Ring Design and My Memories. For a pending card opened without an order, the BFF checks the exact ring against a bounded owner order lookup and verifies P1. Order entry points link back to the same order, including after save. Private photo data stays in the mounted view across ordinary focus changes and is released at proof expiry or unmount. The editor renews expired proof in place and retains the draft.
- MF01 allows poster editing after confirmed P1 on eligible FP/SW rings with Memory enabled. Order Details and the Ring Folio link to the editor without waiting for Manager review. The owner can preview the exact saved placement SVG as a signature. Recipient posters use the production-locked signature from BE when visible on the shared template.
- An ambiguous poster save reads back the updated revision and matching fields and photo keys before confirming success. The editor allows for the server’s upload window and retains drafts on failure. The signature preview refreshes at its own expiry and indicates when it has actually loaded. Live acceptance still needs the affected owner’s session.
- The gallery displays the Gateway's active, supported template versions under Available and the remaining complete Kit layouts under Preview only. The Kit has 14 complete layouts with local thumbnails. Always with Me still lacks source artwork. The current BE handoff lists six active and eight additional complete previews.
- The template dialog scrolls independently and opens a large sample with its original text and photos. Returning restores the gallery scroll and focus. A template change carries edits for shared text and photo slots, including crop, and warns before leaving out edits that do not fit the new layout. The next explicit poster save uses the new layout's revision. Saved content for older layouts stays available.
- The shared editor and recipient renderer now use the Kit's Vietnamese-capable fonts by field. Một chút nắng thương uses Nunito Bold. Letters of a Lifetime uses Great Vibes for its title as the open substitute for Anastasia Script. The distributed font files include the corresponding license files.
- Edge verified the gallery, poster scroll stability, rendered Vietnamese fonts, text fit, photo crop, saves and the custom dialogs at 1440, 390 and 320 px. These checks used controlled owner responses. TypeScript, scoped ESLint and the eight Memory contract tests passed.
- The font audit matched 36 rendered fields across all 14 complete posters to the Kit font manifest in Edge at 1440 and 390 px. All 22 bundled faces cover the checked Vietnamese letters. Barlow Condensed, Lora and Playfair Display use a fallback for the đồng sign.
- Ring Design links to the exact Memory card and order. Pending cards open the gallery and editor after the owner’s order, ring and confirmed P1 have been checked. Activated cards can also be edited from My Memories. Poster edits stay outside the physical V2 quota. The v1 Kit provides 14 layouts, with Gateway activation controlling the selectable set. The `always-with-me` template still needs its original source layers. Switching templates preserves stored contents.
- The poster editor and recipient view share the authored geometry, PNG masks and layer order. Owner edits save changed fields and crops against the contents revision. PIN and private photo access stay in force. The local font archive includes 14 original families and the OFL-licensed Cardo VN adaptation. All six Cardo VN TTF and OTF files cover 135 checked Vietnamese characters, including the currency sign. Edge opened all three TTF styles. Artwork distribution rights are still pending.
- The shared renderer uses locally hosted OFL fonts for the Maison des Souvenirs title (Barlow Condensed Regular) and To My Dearest title (Great Vibes Regular). The WOFF2 files cover all 146 Vietnamese letter forms and their combining marks. Barlow Condensed uses the storefront fallback for the đồng symbol. Edge confirmed both typefaces render the original titles and Vietnamese samples within the template boxes at 390px and 1440px. Scoped ESLint, TypeScript and the three Memory Kit tests passed. [Google Fonts sources](https://github.com/google/fonts/tree/main/ofl/greatvibes) · [Barlow Condensed source](https://github.com/google/fonts/tree/main/ofl/barlowcondensed)
- The Kit's suggested OFL substitutes are now loaded locally. Sobre Mí uses Patrick Hand for its title. Maison des Souvenirs uses Lora Regular for the recipient name, and Eternal Vow uses Lora Italic for its title. The poster normalizes rendered text to NFC. Edge verified the original sample text and Vietnamese input in all three fields at 390px and 1440px. [Patrick Hand source](https://github.com/google/fonts/tree/main/ofl/patrickhand) · [Lora source](https://github.com/googlefonts/Lora-Cyrillic/tree/2d53b449b60e185b39f671b44fded83e0910ad30)
- The template contract reads and writes `signatureVisible` separately from the pinned template version. Check v2 field limits before activating a new version because Experience Service looks up the current template definition on writes.
- Deployed Swagger and Gateway readiness were checked. All 555 tests passed. The owner tests cover P1, exact ring scope, revision conflicts, NFC limits, original photo bytes and preserved history. Edge with controlled responses verified that an unpaid card hides editing and that a paid ring opens its own Memory editor. Earlier checks covered the two-photo save and recipient photo access. Authenticated production use still needs a customer test account. [BE contract](TEMPLATE.md)

## Report 6 visual QA

- Local QA screenshots for Cart, Orders Gallery, Studio, Profile and Personalization Atelier were checked in the Git-ignored `coverage/` directory.
- At `aa83dfa`, the Playwright harness produced five verified PNGs covering three P01 figures. Six figures still need an approved QA Gateway, authorized owner records or a separate recipient verification session. The external ZIP contains a 15-row manifest and rerun instructions. The capture recorded 7,200 VND for the size 12, Yellow Gold 18K Bar with no personalization on both the BFF and Gateway. The 09/12 audit recorded 7,200,000 VND for that configuration.

## Studio merge · 2026-12-11

- `HungND` includes the four Studio commits through `aa83dfa`. The working tree combines owner-scoped recovery, the Save lifecycle, configured thumbnails, PBR engraving relief, the Gateway anchor and published asset path, and cached ring picking. Order Details keeps consent, payment and support behavior while linking to Audio Studio.
- Audio Studio uploads the complete audio. Engraving uses an inline style selector and a light waveform track for scrubbing and looping the fixed three-second cut. Validate runs after release. Try renders the official artwork for the current design. Order Details reads the current personalized versions to show review or confirmation progress within `DESIGN_IN_PROGRESS`, with one entry to Ring Folio and its ring switcher.
- Against BE `69b06378`, Audio Studio offers recording replacement after processing fails or when the source is ready and its style remains unaccepted. Every ring sharing that source must remain editable. A replacement upload returns to automatic processing. A confirmation dialog on customer-initiated design revision explains that the one-revision limit is per ring and counted on submission. The 3D preview uses a lower bevel and attenuates reflections inside the engraving groove.
- Collection View pieces aligns the desktop heading 24 px from the viewport top at 1917 × 1088. The pager stays below the image within the pinned stage. Studio’s Digital Memory examples show all 14 complete Kit samples and display published availability when the Gateway returns it. Desktop and mobile Edge checks covered both surfaces. A controlled delayed processing failure offered replacement automatically. All 565 domain tests, TypeScript, scoped ESLint and the Webpack production build passed. Protected Gateway acceptance for recording replacement and owner signature remains open.
- TypeScript, scoped ESLint and 552 Node tests passed on the merged worktree. The final placement eligibility adjustment also passed the focused placement and upload test batch. Edge used a synthetic WAV and controlled responses to verify navigation from Order Details, full playback and byte-for-byte upload, then the processing handoff, local selection, validation, Try and advisory AR.

## Customer checkout and order refinements

- The My Orders journal and order details use the same current ring review rules for partial submission, team review, requested changes, waiting for the final quote, and confirmed design. The journal loads a separate batch for visible signed-in orders in the design phase. Guest lists and complete-history search keep their existing reads.
- For FP/SW orders with an issued Final Quote at `AWAITING_P2`, the customer sees the approved engraving, prices and P2 in one view. P2 confirms both the design and the quote. Declining the quote is available until a P2 payment is pending or succeeded. All-NONE orders and personalized quotes already issued under the previous confirmation flow keep their existing payment sequence. [BE contract](2026-12-11_BE-to-FE_final-quote-two-step-flow.md)
- Storefront controls share pointer cursors and section links smooth-scroll with reduced-motion support. Checkout reserves its inline validation area and clearly highlights missing acknowledgements. Ring switching preserves the folio shell, uses the known ring name and loads only the selected ring data.
- The sticky Order Summary shows price breakdowns using the current quote or invoice when available. Order Support uses a distinct destructive button for cancellation. Consent opens in a wider dialog with a separate close control, remembers each scope's acknowledgement while open, and shows the saved consent section expanded.
- The PayOS poll recovers an expired account access session before retrying a read. It uses the exact PayOS attempt and verified payment status to show confirmation. Rounded VietQR modules retain the full quiet zone. Edge covered checkout layout stability, delayed ring switching, consent, account recovery and settlement with controlled responses. OpenCV decoded the styled ACB QR to the original payload. The reported live session failure and a real bank transfer remain unverified.

## Consent and SoundWave after P1

- Order Details reads verified consent coverage for the current rings. Once the Gateway confirms P1, pending consent opens automatically once per order in the browser session. Review consent remains available after dismissal. Accepting refreshes Order Details and reveals the authorized upload cards directly. Declining in the dialog leaves consent ungranted. The Gateway currently exposes accept and revoke operations.
- The Customer Web uses `https://storage.memora.style` to verify signed SoundWave upload URLs. This is the current public Operations storage origin. Browser PUT authorization still uses the Gateway-issued signed URL and storage CORS.
- After consent, Order Details has one SoundWave Studio entry. Two SoundWave rings share the Studio shell and retain their backend recording scopes. Either ring can be reviewed and submitted independently. After submission the customer can switch to an unfinished second ring or return later. Recording, Processing and Engraving use the same progress ruler and 3D stage. The viewer reads the selected ring version and uses the signed SVG for saved placement.
- Order Details shows the source status for each Fingerprint ring and links directly to its design when ready. Saved artwork comes directly from the processing worker.
- The engraving style controls sit above the trim timeline. Hairline draws disconnected bars, Classic adds a center line, and Continuous wave draws a zigzag. The highlighted three-second window and the approximate 3D engraving use the same geometry from the decoded recording. Sliding the window updates locally. The debounce still validates the final selection before Try on ring requests the signed preview.
- Upload identifies the audio container from its bytes. Gateway-supported formats keep their original bytes. Decodable Ogg recordings are converted to WAV in the browser before upload. Choosing another input clears the previous upload error. Status reads recover from temporary failures and stop when audio is ready or processing fails. Customer Web also rechecks claim payments, delivery recipient updates, redelivery payments, pickup and production authorization in their own views. Explicit retry remains available when a read cannot be recovered automatically.
- A page reload leaves focus in its default position. The PayOS frame uses Memora colors and keeps the VietQR quiet zone clear.
- Edge checked desktop and 390 px layouts, microphone input, ID3-tagged MP3 upload, corrupt audio rejection, byte-for-byte upload, automatic processing, recovery from a temporary engraving error and both preview types on the published Bar GLB. Order and private-media responses in this check were controlled fixtures. Scoped ESLint, TypeScript and 558 tests passed. The protected order and private worker output still need authenticated acceptance.

## Checkout, order details and 3D loading

- Ring Studio uses its real header, timeline, viewer controls and configuration shell while the catalog loads. Studio, Product Details and Shared Design use the same decorative silver ring placeholder during model loads.
- Studio checks availability for the exact saved drafts before opening Checkout. Stock or price changes stay in Studio. Checkout still obtains its signed price review for placement. Edge checked delayed preflight, stock rejection and retry without duplicating the Cart draft.
- Checkout opens the address field as soon as Home delivery is chosen. VietMap suggestions use a debounced keyboard-accessible dropdown with independent scrolling. Selection checks coverage and accepts the signed address in one step. The compact footer includes sizing, tracking, contact and privacy links.
- The original Order Summary sits in a sticky desktop column. Quote, payment, document and activity rows are visible directly. Order activity fetches near the viewport. Existing cancellation and refund eligibility still governs actions.
- The PayOS card shows VietQR, the bank mark, copyable account details and transfer memo from the checked QR. The transfer dialog includes the amount, expiry and recipient when the QR supplies it. Commerce receives `accountName` from PayOS, while the Gateway response omits that field. The hosted PayOS page remains available to verify missing details.
- Focused lint, TypeScript, all 524 tests and the Webpack production build passed. Edge verified matching Studio timeline geometry with a delayed route, a delayed Product Details model with reduced motion, address selection at desktop and mobile widths, a sticky summary, automatic activity and the transfer dialog with controlled responses. An authenticated PayOS transaction is still pending.

## Order Details, PayOS and ring controls

- Wheel zoom in the shared 3D viewer damps the camera toward a bounded target, responds to direction changes and stops rendering after it settles. Pinch continues to follow the fingers directly. Edge verified multiple camera frames, reversal, reset, pointer cursors on the interactive timeline and direct zoom with reduced motion.

- Product Details, Studio and the shared viewer use pointer-relative rotation around the ring. The grabbed edge follows the drag, wheel and pinch still zoom, and resting frames render on demand. The navbar reveals its central links after the morph leaves clearance from the brand and action buttons.
- Order Details now includes the current payment card. Waiting orders keep the receiving method in the summary and show physical handover controls only at the receiving or completed stage. Guest tracking links and guest claim links are shown in the relevant list or access recovery. Order record disclosures animate open and closed, and order activity loads on expansion.
- PayOS returns a hosted URL and QR payload. Next validates the pending attempt, amount, currency and transfer QR checksum before rendering the code. It checks the order service for settlement, with a hosted PayOS link available when an inline code cannot be shown. Legacy payment task URLs use the inline card. The real payment settlement flow still needs an authenticated transaction.
- Scoped ESLint, TypeScript, all 523 tests and the Webpack production build passed. Edge verified inline QR, hosted fallback, status refresh and animated order activity with controlled responses. The production build also passed a real Bar Ring edge drag, zoom and navbar clearance check.

## Storefront motion and loading

- The landing hero's inset frame shows a still from the ring video before fading in playback. Video errors keep the still visible, and the frame is visible with reduced motion. Edge verified a delayed media request, playback recovery, navigation to Collection and Back, and the poster with a failed video request on mobile.
- The shared route cover and loading regions crossfade into ready content. Collection Detail shares its hero with the loading shell and streams the design count and carousel separately. The hero keeps its art during loading and skips its second entrance on the handoff. Product Details uses the collection tone and silk treatment during loading. The Collection slider uses a button-shaped placeholder until Explore is available.
- Fresh route navigation resets scroll with Lenis or native scrolling. Explicit anchors and browser Back keep their own scroll behavior. The two landing Browse Rings transitions and Home's progress line still use their existing behavior.
- Memora AI expands in the same dialog. The footer curve is shallower, Cart's bulk removal label stays on one line, Design Code hides its lower separator while closed, and Browse collections sits closer to the gallery heading and carousel.
- Scoped ESLint, TypeScript and the Webpack production build passed. Edge verified the delayed Collection shell, the hero handoff, Cart crossfade and scroll reset, Back restoration, in-place chat expansion, stable footer, and the 390 px layout with reduced motion and pending bulk removal.

## Storefront loading, Studio and checkout

- Product Details and Studio share the material and lighting pipeline. The 3D viewer supports free rotation and wheel or pinch zoom. Studio highlights unavailable gemstones and renders engraving with the ring’s lighting and metallic reflections.
- Studio and Cart reuse a session-scoped in-memory Cart read for up to 45 seconds. The Navbar prefetches for signed-in customers, and Studio warms the guest cart before its picker opens. Session and cart changes invalidate the read. Checkout still uses a current cart and price review. Collection picker rows use collection and template IDs together. Gateway publishes the same Bypass template in Aurelia and Roseraie with distinct variants.
- Fixed storefront controls and headings stay visible during route loading. Orders reuses recently viewed status pages while the gallery is open. Continue designing restores the current in-tab Studio visit. Cart reserves the Design Code disclosure space. The Ring 2 picker scrolls independently of the page.
- Checkout separates known rejection, expired review, missing customer identity and uncertain submission. Orders explains the missing identity and links to Profile. The affected new password account still needs an authenticated verification with IAM. [BE evidence](BE_CUSTOMER_IDENTITY_HANDOFF.md)
- Studio checkout treats incomplete catalog reads and preflight timeouts as unavailable rather than stock rejection. If reading resize policies fails, the public estimate uses Commerce validation for the exact variant and size. Partial checkout keeps confirmed draft IDs, names the rings still in Cart and links back to the exact Studio route. It neither repeats a cart write nor starts order review for an incomplete selection. Live public SoundWave estimates returned 200 at standard and resized sizes. The original authenticated failure remains unverified.
- Focused ESLint, TypeScript, all 521 unit tests and the Webpack production build passed. Edge verified Cart and Catalog picker cache, single-row progress, wheel scrolling, stable footer, Studio return, static Orders and Checkout controls, order status page cache, and checkout recovery with controlled responses. Product Details rendered the real catalog model and responded to wheel zoom and vertical drag.
- Phase 03.3B applies PBR relief on the authored engraving surface. Strict audit and WebGL exercised five GLBs and 18 official samples. All 527 tests and the production build passed. Chromium verified retained Sapphire, delayed style changes and two-ring isolation. Physical GPU and manufacturing checks remain open. [A/B report](STUDIO_ENGRAVING_REALISM_REPORT.md)

## Personalization Atelier · Phase 07A

- Audio Studio handles full audio upload, microphone recording and processing. SoundWave and Fingerprint have ring/version-specific editors, validated saves and a return to Ring Folio review. Fingerprint capture remains store-only.
- The Atelier uses signed saved artwork verified against the current placement. Try on ring needs the BE candidate endpoint. Production 3D needs an immutable ring model and surface mapping. Live protected mutations and physical capture need acceptance. [Phase 07A report](PHASE_07A_PERSONALIZATION_ATELIER_REPORT.md) · [BE handoff](BE_PERSONALIZATION_ATELIER_HANDOFF.md)

## Studio save and recovery · Phase 03.3

- Phase 03.4 manual Save stays in Studio and advances the baseline and revision from Cart read-back. Cart, Checkout and eligible design previews use verified variants and gemstone options. Scoped lint, TypeScript, 533 tests, Webpack, strict asset audit and controlled Chromium QA passed. BE atomic revisions and persistent thumbnails remain open. [Phase 03.4 report](STUDIO_SAVE_THUMBNAIL_AND_UX_REPORT.md) · [BE handoff](BE_DESIGN_THUMBNAIL_HANDOFF.md)
- Studio saves device drafts and confirmed Cart designs through separate actions. The owner-scoped workspace preserves partial configuration, ring order, style, and progress. The leave dialog protects edits and replays the intended destination.
- Exact Cart receipts clear the corresponding unsaved ring. Partial or uncertain writes keep the outstanding workspace. Draft updates still depend on the BFF revision checks. BE atomic revision comparison and authenticated production acceptance remain open. [Studio save report](STUDIO_SAVE_AND_RECOVERY_REPORT.md)
- Phase 03.3A keeps ring management visible in New Design and scopes Edit to its Cart draft. Snapshot-based dirty state enables local recovery while gemstone or quote verification blocks the Cart write. SoundWave style and sample retries are separate. Scoped lint, TypeScript, 530 tests, Webpack build and desktop/mobile Chromium checks passed. [Regression report and screenshots](STUDIO_SAVE_REGRESSION_REPORT.md)
- The Phase 05A.1 follow-up refines recovery actions and keeps Memory detail mutations disabled during authorization revalidation while preserving editable inputs.

## Customer collections · Phase 05A.1

- Orders and My Memories distinguish confirmed empty, filtered, identity, guest sync, access and transient failure states. Orders, My Memories and Claims share a list shell, route skeletons and the account utility footer.
- Scoped lint, TypeScript, all 519 tests and the production Webpack build passed. Chromium covered 320–1920 px, delayed retry, guest-sync return and Profile regression. [Phase report and screenshots](CUSTOMER_EMPTY_STATES_REPORT.md)
- Live Gateway returned `401 UNAUTHORIZED` on the three unauthenticated probes. The affected account and IAM deployment require authenticated BE verification. [BE handoff](BE_CUSTOMER_IDENTITY_HANDOFF.md)

## Atelier Account Workspace · Phase 05A

- Signed-in `/profile` uses the approved desktop sidebar and mobile account overview. Personal details default to read-only. One save updates changed name and phone fields and publishes the existing session event for Navbar.
- Same-account refresh preserves the draft and detects overlapping changes. Account identity changes reset protected data. Security uses existing operations and confirmations. A pending guest sync notice opens the existing review.
- The shared workspace skeleton covers route and session loading. See the Phase 05A report for screenshots, verification and live acceptance. [Profile handoff](PROFILE_ATELIER_REFINEMENT_REPORT.md)
- Scoped ESLint, TypeScript, all 512 tests and the production Webpack build passed. Chromium covered ten viewport widths and controlled session, profile, security and navigation scenarios. Live protected account writes still require an issued test account.

## Editorial integration · `99d8e71`

- Integrated KhanhnhuPham's CTA, Studio Review, gemstone and engraving previews, remove-ring dialog and WebAR demo. A saved ring kept in Studio resolves Same collection through published template membership. [Studio QA](RING_STUDIO_REFINEMENT_REPORT.md) · [Gemstone QA](GEMSTONE_3D_REFINEMENT_REPORT.md) · [CTA QA](CONTEXTUAL_ACTION_SYSTEM_REPORT.md)
- Combined the Orders refresh and quote safeguards with D-1 delivery notices, guest-order sync and storefront navigation. Guest Claims returns after an authorized read. Fingerprint returns to the correct Ring Folio after any required discard confirmation. [Orders QA](ORDER_STABILITY_REPORT.md)
- The integrated tree passed 508 tests, TypeScript, affected-file ESLint and a production Webpack build. Edge verified the new Product Details CTA and navbar overlay at 1440 and 390 px, and confirmed that a saved ring retains its Same collection option after removing the original ring at 390 px using controlled Cart and Catalog responses.
- Local Next on `http://localhost:5176` returned `303` with its PKCE cookie against the live Gateway. The Gateway reached Google and kept its own HTTPS OAuth callback. The local exchange and exact Checkout return passed with a controlled response. Completing the Google consent screen with a real customer account remains open.

## Customer session and navigation

- Profile, Cart and the storefront navigation can show the current account from an encrypted HttpOnly cookie scoped to `/api/account`. The profile is bound to the same Gateway and access token. Sign-in, email confirmation, Google sign-in, token renewal and verified profile changes update it. Existing sessions populate the cookie when a page first needs the profile.
- Customer resource calls still go to Gateway with the current bearer. A rejected read can renew the session in the background and retry once. Concurrent requests share recovery, and a permission denial stays on the affected view. Account settings and Studio actions that depend on a current account still verify it before changing data.
- Guest sessions, guest checkout and personalized checkout keep their existing entry points and authorization rules.
- Registration shares the same validation between the form and the Next route. Field errors focus the input before submission, and the form displays the Gateway password rules. Edge at 390 px verified invalid email, mismatched passwords and valid submission to OTP with a controlled response. TypeScript, affected-file ESLint and all 508 tests passed.
- Production Webpack build, affected-file lint and all 493 tests passed. Edge with an isolated HTTPS Gateway observed zero `GET /me` calls while opening Profile, Cart and Orders after sign-in. The browser run also checked an existing session without a profile cookie, Orders recovery after a rejected bearer, Cart denial without renewal, logout and the guest session state. Google sign-in is covered by the Gateway PKCE contract tests.

## Shared Memory WebAR

- `/memory/invitation` can open a SoundWave camera scanner from an authorized Memory view. The same-origin route verifies the live Access Grant and PIN, checks the signed target PNG against its worker manifest, and sends a private raster. Camera frames are matched in a local Web Worker with OpenCV and are never uploaded.
- WebAR starts on demand. Missing targets, denied camera access and recognition failures let recipients return to the shared content and any audio the Memory owner made available. Production acceptance needs a card with a published worker 1.1.0 target and a physical SoundWave ring on mobile.
- Production Webpack build, affected-file lint, and 11 focused tests passed. Edge exercised delayed setup, denied permission, successful matching with a simulated camera, camera shutdown, and the Fingerprint variant. OpenCV loads in the worker when the scanner starts.

## Gateway follow-up 10/12/2026 · main bc72cb4c

- Signed-in and verified-guest order details explain a recorded switch from delivery to Store pickup. The account order activity uses the recorded timestamp from `GET /orders/{orderId}/timeline`.
- Signed-in and verified-guest order details handle the holiday rejection on `PUT /orders/{orderId}/pickup-appointment` and let customers refresh the available dates.
- TypeScript, affected-file ESLint and all 490 Customer Web tests passed.

## Gateway release 10/12/2026 · main fcaeb2c

- Customer Checkout sends the reviewed `expectedTotal` for All-NONE, FP/SW and mixed orders. On price drift the web checks the exact drafts again and requires a new confirmation. A stale saved estimate is updated through Edit Design. Guest cart writes and transfers handle the new conflicts and coordinate the transfer across tabs. For pre-Lock cancellation, the selected eligible refund account is sent to Gateway.
- My Memora previews pending guest orders by page and syncs only after explicit confirmation. Checkout and cart conflicts link back to this flow, which uses `GET /identities/me` and `GET/POST` on the BE guest orders and sync routes. Existing guest OTP access remains available.
- Orders opens the current D-1 delivery window through the notification link. It sends the reviewed appointment and notice IDs, rereads on conflict and covers the first free rebooking and second-decline switch to Store pickup.
- The signed-in navbar connects the notification inbox and SSE, including unread count, cursor pagination and read/unread/remove actions. The Memory recipient view uses the saved template colors and reports AR readiness independently of the content.
- The Customer Web notification badge uses a red background and white count. Edge verified regular counts, 99+ and the hidden zero state.
- Both Next servers sign IP for request-bound Gateway calls when `TRUSTED_CLIENT_IP_SECRET` and the verified Cloudflare ingress header are present. Keep the key server-side and prevent direct public ingress. Shared public catalog cache fills have no per-customer IP context.
- Verification for this release covers all 489 unit and contract tests, TypeScript, affected-file ESLint and a production Webpack build. Edge against an isolated Gateway covered the notification badge while the inbox was closed, the D-1 link, mark read and the empty Unread filter. Live protected orders and PayOS acceptance remain open.

## Studio and shared actions

- Studio Review uses matched Commerce estimates for current rings and authoritative receipts for saved rings. Single-ring price appears in the footer. Two rings show individual estimates and the combined total. [Studio handoff](RING_STUDIO_REFINEMENT_REPORT.md)
- Studio uses the official SoundWave and Fingerprint CDN examples and the exact authored GLB placement. Preview style stays on its configured ring outside estimates, Cart and Design Code. Chromium checked all seven styles on Bar and Signet Classic, Sapphire retention and NONE cleanup. [SoundWave](../coverage/phase03/official-oscilloscope-1440.png) · [Fingerprint](../coverage/phase03/official-heart-1440.png)
- Storefront gemstone positions use the published GLB metadata and Catalog diameter constraints. Standard and Certified previews and draft restoration were checked across five published GLBs. [Gemstone handoff](GEMSTONE_3D_REFINEMENT_REPORT.md)
- Shared customer actions use the 6px radius token, scoped pending feedback and the customer hierarchy. [Button handoff](BUTTON_SYSTEM_REFINEMENT_REPORT.md)

## Storefront navigation

StorefrontLink starts Next navigation and shows the destination skeleton during the request. Home retains its current page with a progress line. The two Browse Rings buttons open Collection once their 1.15-second cover fills the screen. Reduced motion makes them navigate immediately. Shared skeletons use the silver palette. Edge checked delayed Cart and Collection routes, keyboard navigation and mobile Home. [Immediate UI feedback](../AGENTS.md#immediate-ui-feedback)

## Editorial integration · `1177b72`

- Studio, Cart, Checkout and Orders use the published templates, exact gemstone slot identities and owner-scoped records. Cart checkout accepts exactly one or two eligible drafts. Ring Folio keeps certified stones when editing a compatible standard slot. MF03 permits a capacity hold while P3 is due and requires final payment before dispatch. [Studio report](EDITORIAL_STUDIO_REPORT.md) · [Orders report](EDITORIAL_ORDERS_REPORT.md) · [Ring Folio report](EDITORIAL_ATELIER_REPORT.md)

## Storefront navbar

Product Details and Collection extend behind the overlay navbar. Utility pages keep their reserved spacing. The reversible OrchidPal-inspired expansion was checked with keyboard, interrupted transitions, account changes, mobile widths and reduced motion. Profile initials use the existing session events.

## Consultation chat

The launcher and standalone Consultation share Account/Guest APIs and retain drafts and messages when switching views. First send opens the conversation on demand. After an uncertain send, refresh the active conversation before retry.

The chat renders links, suggested rings, estimated prices, and expandable sources from the Gateway response. It offers quick replies for occasion or budget clarification, and the product launcher can pass the viewed template. Studio checks the suggested variant against the published options for that ring. Recommendation cards and actions survive history refreshes in the open workspace. A full reload can restore sources through the history API.

Edge exercised rich replies, chat history, and delayed responses at 390 px and 1440 px with controlled data. The live Gateway returned a sign-in action, a sourced warranty answer, and two catalog recommendations. A suggested ring opened in Studio. See [Consultation QA](ai/CONSULTATION_QA.md).

Storefront sans-serif uses local Regular and Bold WOFF2 files derived from [Lato 2.015](https://github.com/google/fonts/tree/main/ofl/lato). Both include the previous web glyphs and Vietnamese letters, combining accents, and `₫`. The chat composer keeps its round send button the same size in empty and filled states and aligns it with the bottom inset for multiline input. UI changes use the browser checks in [AGENTS.md](../AGENTS.md).

## BE review response `84235d6`

- Orders → Edit ring draft, MF02. In a personalized ring's current `DRAFT`, the customer can replace an existing standard stone with a compatible option for its variant and slot. `PATCH /orders/{orderId}/items/{ringItemId}/versions/current` sends the expected version and revision, preserves certified stones, and verifies readback. A version content conflict offers to reload the same draft and requires the customer to review the new inputs before saving again.
- Account and guest Claims, MF04. `GET /claims/{claimId}/payments` checks the latest attempt for the current accepted quote. It resumes a valid PayOS link or allows a fresh review before retry. The settled balance remains readable after the claim advances, with no payment command available. A 503 during creation prompts the customer to check status later. The web sends no automatic payment retry.
- The same Claims view shows the Gateway's estimated completion date and the purchased plan's status, expiry, benefit period, remaining visits and service scope. An issued service quote can be declined after earlier payments on the same claim. The review discloses those payments, and the declined quote shows any pending service-fee refund returned by the Gateway.
- TypeScript, scoped lint, 575 domain tests and Chromium at 1440, 390 and 320 px verified the affected views and routes with controlled account and guest responses. Live authenticated acceptance remains open. Customer-facing refund settlement for a returned ring and benefit lookup before claim submission still need owner-scoped Gateway data.
- Provider code `101` still needs a read-only check on an isolated test merchant and test order code. PayOS uses its live API for merchant testing. [PayOS test environment](https://payos.vn/docs/moi-truong-test/)

The earlier production build and Chromium fixture checked 503 recovery, resuming a payment link without a duplicate POST, and replacing a stone in a required slot at 390 px. The follow-up passed all 453 Customer Web tests, TypeScript and affected-file lint, including the concurrent stone edit and settled-payment read for both audiences.

## Delivery, multi-slot gemstones and Memory playback

- Orders can hold a delivery date while the final P3 balance is outstanding. The expiry comes from the Gateway. For an order with no saved pin in the handover response, the web uses its stored address to find a unique exact match in the ward and checks coverage before offering dates.
- Customers with an eligible free rebooking can select a new date from Order Status. Before writing, the server verifies the appointment, resolved address, rebooking identity and fee against the review. A changed fee requires a fresh review.
- Ring Studio supports independent standard or certified gemstones for each compatible position, including required positions. Pricing and cart verify the slot and stone in the Gateway response. Edit Design restores the saved selections.
- Memory owners and verified recipients can open audio and video players. Each playback request rechecks access, supports bounded byte ranges and streams through a private same-origin endpoint.

Production build, affected-file lint and all 458 tests passed. Chromium fixtures covered the date hold and free rebooking in Order Status, two independent selections in Studio at 390 px, and starting and closing audio in a shared Memory. Route tests verified authorized audio ranges and the exact invitation scope for video. Live acceptance still needs eligible orders, catalog assignments and authorized media.

## Memory Templates · 2026-12-10

- My Memories reads active Memory templates and changes or clears the style for an owned editable card using MT-07–08 from BE dev 6622444. The account route confirms the card owner and exact selected template. Content is unchanged. The picker is hidden when the published Gateway does not recognize the list route.
- Fourteen focused Memory tests, lint and TypeScript passed. Chromium verified delayed template loading and applying or clearing a template. Pending authenticated acceptance after the BE deployment. The current cross-web API issues are in the [combined handoff](../../memora-portal/docs/implementation/BE_HANDOFF_OPEN_2026-12-10.md).

## Customer release integrations · 2026-12-10

- Orders and verified guest Order Status show the Gateway's customer-facing production wait and payment confirmation where supplied. Eligible post-Lock cancellations can select a masked refund account when the order was paid from multiple accounts. FP/SW orders with verified P1 can request cancellation before Lock when no payer selection is needed. The pre-lock Gateway persistence of a selected refund payment is still missing.
- The deployed source fixes the omitted/false `memoryEnabled` distinction for `ORDER-008/009`. The designer already sends `false` explicitly when Digital Memory is off and verifies the saved draft. The Memory invitation page offers the Memora app deep link and continues to support web verification through the email and PIN steps.
- The deployed Gateway count is 356 across clients. The three new Memory sharing operations and two delivery/notification operations in the public delta target mobile flows. Memory Template operations added in `origin/dev@6622444` are pending deployment against this snapshot. [Portal release check](../../memora-portal/docs/implementation/STATUS.md#released-gateway-integrations--2026-12-10)
- Focused tests, TypeScript and lint pass. Authenticated acceptance with eligible refunds, email delivery and an installed app remains open.

## Customer release audit · 2026-12-09

- MF02 describes a Manager exception after V2 failure. The current Gateway allows further Manager-requested revisions and the customer UI follows that contract. Live protected workflows and approved WebAR targets still need staging acceptance. [Release response](../../memora-portal/docs/implementation/BE_HANDOFF_OPEN_F1FFB81_2026-12-09_RESPONSE.md)
- The Google OAuth start route was checked against the Gateway. Completing consent and exchanging an authorization code still needs an issued account. [Google sign-in handoff](BE_GOOGLE_SIGN_IN_HANDOFF.md)

## Prior integrations

The Gallery, Cart, Design Code Ticket and storefront navigation landed in `1bc3e49`, `2145f6a`, `d299e75` and `bb3727b`. Design Code keeps its signed review separate from 3D availability and resolves the exact variant. [FE test setup](FE_TEST_SETUP.md)

## Cart and Orders Gallery

- Account and Guest Cart share rows, summary, skeleton and error layouts. Pending estimates retain the saved prices, while quote errors are scoped to each selected draft. An ordinary refresh keeps eligible picks and session changes clear them. The signed checkout review binds exactly one or two eligible drafts. The selected count may be higher for bulk removal.
- The Studio cart writer checks draft ID, revision and exact variant. It retains compatible gemstone slots, certificates, package, Memory choice and care plan. Changes in size or configuration are repriced. Checkout and secure writes use current reads.
- `/order-status` shares cards, mobile controls, pagination and filters across Account and verified Guest. Both BFFs use owner-scoped ORDER-002. Cards contain summary attributes and a null total is Awaiting quote. Normal pages read 12 orders. Ready refers to handover, and unknown lifecycle states remain unclassified.
- The BFF limits complete-history search and filtering to 10 pages and a 12-second deadline. It checks duplicates and pagination consistency. Successful authorized snapshots expire after two minutes. Manual retry and owner revalidation bypass them. Date ranges use the Ho Chi Minh City calendar. Amounts sort within the same currency and null amounts sort last.
- Gallery history preserves status, date, sort, page, search, card focus and scroll. Ring, quote, payment and receipt have scoped selections. Protected browsers still need Account and Guest test records against the target Gateway.

## Catalog, Studio and personalization

- Catalog membership comes from the live collections and configuration endpoints. Aurelia and Roseraie each returned five shapes. Nocturne has no published pieces and the Lavender chapter lacks a confirmed mapping. Product Detail and Studio share the exact template and material. The former catalog URL redirects to the current collection or identified piece.
- At the public audit of 09/12, all Aurelia configurations had empty assigned gemstone options and `POLISHING_3Y` returned 404 for Bar Yellow Gold 18K NONE. The Bar estimate was 7,200,000 VND for sizes 12 and 13 with zero resize fee. Published slot options and care-plan price remain Product data dependencies.
- Studio keeps the last estimate during a different review, debounces inputs, and reuses exact recent prices. Public catalog descriptors use a 90-second cache. Certified inventory and checkout use current reads. Studio presents the Digital Memory and WebAR examples before purchase. The recipient scanner uses the published ring target in Shared Memory.
- Studio chooses the engraving mesh from `GET /catalog/templates/{id}/3d-assets` using the exact GLB node name. It accepts plane, unrolled arc and cylinder anchors, uses the mesh UV and authored placement, and leaves the base ring visible without an engraving warning for `NONE`. Gemstone anchors keep their independent slot mapping. The CDN allowlist accepts Manager-published GLBs under the requested template's own `templates/{id}/models/` path.
- All five published GLBs bound to their Gateway engraving anchors. Edge rendered the official SoundWave sample on Bypass and the Fingerprint sample on Signet. The Manager upload path was verified with a contract fixture. No cylinder is published in the current assortment.
- ORDER-008/009 retain exact version ID, revision, size range, locked certificates, size and Memory. The public Swagger once advertised `versionId` and `versionNumber` while live payloads used `id` and `versionNo`. The Gemstone draft write implementation and linked BE review are the current references for concurrent edits. [Customer BE review](../../memora-portal/docs/implementation/BE_REVIEW_OPEN_7054628_2026-12-09.md#customer-web)
- When a new revision is confirmed, the current design changes and the previous/dismissed versions remain visible in history. The one customer revision is counted after a valid submission. Manager-requested updates do not consume it. PERSO-016 stores the exact placement. The SVG preview binds its hash, and PERSO-018/019 bind the subsequent design review. Fingerprint artwork uses published frames and PERSO-037/038/039. [Engraving review](../../memora-portal/docs/implementation/BE_REVIEW_SERVICE_QUOTES_FINGERPRINT.md)
- SoundWave upload checks Payment 1, current versions and active consent for the exact ring scope. One shared recording and separate recordings are supported for orders with two SoundWave rings. The published storage URL needs an approved origin and working browser CORS.
- Remaining protected operations should be verified with synthetic engraving inputs and eligible test orders. Earlier controlled Gateway responses covered consent changes, exact preview hashes, draft restoration, checkout stock changes and store QR replacement.

## Identity, checkout and receiving

- Checkout runs standalone at `/checkout` and uses the signed review for exactly the selected Cart or Studio drafts. Back returns a direct Studio purchase to the saved draft or restores the chosen rings in Cart. Selection and permitted destinations are retained through account login and guest-cart transfer. Guest order linking remains a separate action.
- Per MF01, placing an order with Fingerprint or SoundWave needs a signed-in customer. An All-NONE guest needs verified email. FP/SW checkout presents the approved `v1` pre-P1 privacy notice and deposit acknowledgement. For matching pairs, C3 derives the legacy `SEPARATE` value on the server. Cart distinguishes serviceability, throttling, invalid or expired codes, stale review and uncertain writes. [C3 contract evidence](redesign/ATELIER_FOLIO_C3.md#backend-contract)
- Password, registration OTP, recovery, Google PKCE and retry retain the allowed destination. The Gateway runs the browser callback and the web serves the approved frontend origin. [OAuth settings](../README.md#google-sign-in)
- Owner-scoped Store pickup recovery uses OTP, the exact appointment/session and a read-back of the QR replacement. Home delivery has its own recovery. Date hold before P3, eligible free rebooking and D-1 response use existing appointment and read-back checks. D-3 is an email reminder. [BE release response](../../memora-portal/docs/implementation/BE_HANDOFF_OPEN_2026-12-09_RESPONSE.md)
- Protected acceptance still needs real test sessions, payment and refund eligibility, notification delivery and compatible catalog data. The deployed versions and latest open issues are summarized above.

## Remaining cross-feature verification

### SoundWave and Memory design handoff · 2026-12-10

- Audio Studio plays and uploads the full recording. The Gateway still requires an initial three-second processing position, so the web supplies `segmentStartMs=0`. The per-ring SoundWave editor opens from processing status and Ring Folio. The dedicated Digital Memory editor still needs a route with ring and card context.
- The SoundWave editor can decode the full `rawAudioUrl` once and label its local three-second preview as approximate. Validate after drag ends (300–500 ms). Only Try writes placement with `expectedVersionId`, then reads the current version, signed SVG and hash. Approval binds that hash before submit; a changed segment or style requires a new Try. Weak AR verdicts are advisory. The BE enforces 20 renders per version. The same saved pair or the source's default segment **and** style reuse artwork. The BE cleans up prior trial assets. A limit error leaves the saved trial available for approval.
- The BE note points to `constraints.defaultPlacement`. At `c7ae0e13`, the source populates it only for Fingerprint. Use the authored SoundWave geometry in `packages.SOUNDWAVE.fixed` from the anchor's GLB for approximate preview, or confirm an explicit SoundWave placement response with BE. Use the whole-recording URL for the timeline. The segment URL represents only three seconds. Shared Memory already keeps authorized content and media available while AR is unavailable.
- Studio offers free Digital Memory and WebAR for FP and SW. The Gateway persists one `memoryEnabled` choice for the combined experience. A separate choice for either benefit needs its own persisted field.

- Use the [BE handoff](../../memora-portal/docs/implementation/BE_HANDOFF.md) and [contract audit](../../memora-portal/docs/implementation/API_CONTRACT_AUDIT.md) for staging acceptance. Verify Google sign-in, account edits and session revocation, guest OTP, PayOS and current protected order reads with issued test records.
- Broader pricing needs published variant and slot compatibility. Draft variant changes need upstream support. Verify the active Lifetime Polishing price for public templates.
- Confirm the D-1 receiving reply binding. The read exposes the last sent interval and the write checks the expected appointment ID. The contract has no expected notice ID for a revised interval on the same appointment.
- Customer Store pickup OTP reissue remains pending. The current transaction checks the expected session ID and may race a just-verified session. Home delivery uses its separate recovery transaction.
- Studio writes need the authoritative current ring version and stale-write handling. SoundWave requires the approved storage origin and CORS. Preview artwork and dynamic ETA are deferred.
- Verify Claim and Memory records with authorized test accounts and Consultation with the deployed LightRAG provider.

## Verification

- Orders Gallery domain and BFF tests passed under Node 22.17 with `NODE_OPTIONS=--experimental-strip-types` (440 tests). Browser and build results are recorded below.

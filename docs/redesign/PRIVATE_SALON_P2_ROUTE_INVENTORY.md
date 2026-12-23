# Private Salon P2 · Customer route inventory

Baseline `a50e74c1456e32a9fe098c0bea8b045c54f33e3c` has 45 App Router `page.tsx` entries and 16 `loading.tsx` entries. Route groups are omitted below. Browser evidence is recorded in the P2 verification report by route and state. A source finding alone does not count as a browser pass.

| Route | Entry, class and rendering owner | State and interaction to verify | P2 presentation |
| --- | --- | --- | --- |
| `/` | Direct, global links · public · Luminous Home | Opening, product discovery, missing assets, menu, consultation launcher | Editorial and Maison. Preserve. |
| `/about` | Navigation · public · About | Editorial content, footer links, reduced motion | Editorial and Maison. Preserve. |
| `/blog` | Direct · public · Journal | List and articles, viewport wrapping | Editorial and Maison. Preserve. |
| `/collection` | Navbar and Landing · public · Collection Cabinet | Published and unavailable catalog, transition, touch | Editorial and Maison. Preserve. |
| `/collection/[id]` | Cabinet · public · Collection Salon | Valid chapter, missing chapter, unavailable products, links | Editorial and Maison. Preserve. |
| `/collection/[id]/[productId]` | Collection piece and Cart edit · public · Product Detail | Configured estimate, missing media, unavailable options, advice, add-to-bag toast | Commerce and Maison. Migrate advice and notification presentation. |
| `/collection/catalog` | Legacy URL · redirect | Canonical collection destination | Destination owns chrome. |
| `/collection/guest-cart` | Legacy URL · redirect | Canonical Cart destination | Destination owns chrome. |
| `/product/[productId]` | Legacy product deep link · redirect or recovery | Known and unknown product ID | Canonical destination owns chrome. |
| `/sizing` | Client care or product · public · Sizing guide | Ring guide, anchors, mobile tables | Commerce and Essential. |
| `/cart` | Bag, Studio or Product Detail · guest/account · CartPage | Empty, retained and expired, code, unavailable price, removal, transfer, bill and dock | Commerce and Essential. Keep Signature Receipt and Private Salon. |
| `/checkout` | Cart, Buy Now and Studio · guest/account · CheckoutPage or CheckoutDeposit | Details, invalid selection, contact/OTP, review, pending/uncertain PayOS, completed order, official receipt | Focused with Micro in details/review, payment/complete omit footer. Preserve approved layout. |
| `/design` | Navbar or Landing · public · StudioGate | Doors, video, skip, saved-device access | Commerce before passage, no footer. Preserve motion. |
| `/design/[productId]` | Catalog and returning Studio customers · workspace · published configurator | Valid preset, missing model, unsaved and recovery | Existing workspace, no footer. Preserve. |
| `/design/custom/[productId]` | Preset handoff or direct · deep link · custom reference | Valid preview, unsupported action, invalid entry and return | Existing workspace/recovery, no footer. Preserve model and clarify availability. |
| `/design/edit/[draftId]` | Edit Design · guest/account deep link · configured workspace | Owner and revision, missing or unauthorized draft, save/review and return selection | Workspace with no footer. Preserve. |
| `/design/new` | Original Studio entrance · redirect or launch handler | Destination and handoff | Destination owns chrome. |
| `/design/new/[designId]` | Original Studio direct and resume · workspace | Draft, generation/model availability, unsaved and leave/keep | Existing workspace, no footer. Preserve. |
| `/design/shared` | Shared preview URL · public deep link · shared design | Invalid or expired link, read-only preview and configuration | Reserved global navbar, branded recovery and Micro. Keep standalone URL. |
| `/experts` | Legacy public entry · redirect | Existing redirect destination | Destination owns chrome. |
| `/profile` | Account navbar · public auth or authenticated workspace · MemoraAccount | Signed-out, sign-in/register, signed-in workspace, service unavailable, validated return | Keep approved auth and account. Micro or Essential according to published state. |
| `/profile/guest-orders` | Post-login and Orders · authenticated deep link · GuestOrderSync | Signed out, pending, none, paginated review, syncing, failure, success, safe return | Focused transaction and Micro. |
| `/forgot-password` | Profile credentials form · public · AccountPasswordRecovery | Email validation, neutral submit result and disabled service | Focused recovery with Micro. |
| `/account/reset-password` | Authorized external link · public recovery · AccountPasswordRecovery | Missing/expired link, input errors, completion | Focused recovery with Micro. |
| `/reset-password` | Legacy auth deep link · redirect handler | Sensitive URL handoff | Existing destination owns chrome. |
| `/auth/error` | Provider return · public recovery | Known error, password fallback, validated return | Shared branded recovery with Micro. |
| `/account` | Legacy account entry · redirect | Canonical Profile route | Destination owns chrome. |
| `/account/orders` | Legacy order history · redirect | Canonical Orders link | Destination owns chrome. |
| `/account/consultation` | Legacy AI entry · redirect | Canonical Consultation route | Destination owns chrome. |
| `/account/claims` | Orders follow-up · account or authorized guest · Claims | Loading, list, detail, disabled, cancellation | Commerce and Essential. Preserve contract. |
| `/account/memory` | My Memora or order card · authenticated · Memory routes | Pending/locked cards, list, editor or showcase, scanner | Essential on list; editor and showcase omit footer. Preserve immersive modes. |
| `/memory/invitation` | External invitation · public deep link · Memory invitation | Missing, invalid, expired or unauthorized, redeem and reveal | Focused with Micro where applicable. Preserve URL and activation. |
| `/consultation` | AI launcher and client care · guest/account · Consultation Workspace | Sign-in, guest state, network error and useful actions | Workspace with no footer. Preserve message input and scroll. |
| `/consultation/guest` | Legacy guest AI entry · redirect | Canonical view | Destination owns chrome. |
| `/order-status` | Navigation, checkout and deep link · account/guest · OrdersWorkspace | Loading, none, details, ownership, deliveries, payment and receipt | Commerce and Essential. Preserve specialized payment UI. |
| `/orders/[orderId]` | External or older order deep link · redirect | Valid and invalid identifier mapping | Destination owns chrome. |
| `/orders/[orderId]/delivery` | Receiving link · redirect | Delivery/deep-link mapping | Destination owns chrome. |
| `/orders/[orderId]/personalize` | Order ring task · authenticated immersive workspace | Consent and source access, Fingerprint and SoundWave, unsaved edits | Workspace with no footer. Keep functional renderers and save guards. |
| `/privacy/biometrics` | Footer and consent links · public document | Policy versions, deep links, narrow line wrapping | Commerce and Essential. Preserve legal content. |
| `/privacy/requests` | Privacy and account · public/account/guest transaction | Access, request options, validation, confirmation and status | Commerce and Essential. Preserve identity and submission safeguards. |
| `/demo` | Historical preview entry · redirect | Direct access resolves through the existing redirect mapping | Destination owns chrome. |
| `/demo/atelier-folio` | Direct only · development fixture · existing Folio preview | Dev guard, no production access; fixtures are component evidence only | No customer chrome. |
| `/demo/webar` | Linked WebAR demonstration · specialized media | Permissions, unsupported browser, sample target | Preserve demo owner and media chrome. |
| `/qa/custom-dossier` | Direct QA entry · protected fixture | Environment gate and signed fixture policy | No customer chrome. |
| `/qa/geometry` | Direct QA entry · protected fixture | Environment gate and geometry permission | No customer chrome. |
| `/qa/geometry/technical` | Direct QA entry · protected fixture | Environment gate and technical fixture policy | No customer chrome. |

Global `app/not-found.tsx` and `app/error.tsx` handle unavailable routes and render failures independently of the originating footer. `/auth/callback` and `/memory/redeem` retain the validated session or token handoff. The QA model handler at `/qa/geometry/model/[fixture]` accepts only its two known fixture names in development. The standalone test checks status before following redirects and includes the model handler and default WebAR denial.

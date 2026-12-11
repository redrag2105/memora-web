# Memora · Phase 03.3 Studio save and recovery

Phase 03.4 keeps manual Save in Studio and takes each subsequent revision from the confirmed Cart read-back. Explicit Save & leave replays the selected destination after confirmation. [Current Save lifecycle](STUDIO_SAVE_THUMBNAIL_AND_UX_REPORT.md)

## Source and contract

The FE baseline is `4977bb9d7ba1d35c33e7f5d44d074a42d88c8f92` on `HungND`. The local BE checkout was older. The referenced BE files were read at `3e606e3162c194b098861ee5fe140ce7016da96d` through GitHub. BM04 WF-01 governs configuration, Cart and checkout.

- Cart creation uses the existing account and guest BFF paths and Gateway `POST /cart/items`. The BFF validates the selected combination and current price, and confirms the exact draft through an owner-scoped Cart read-back.
- Editing uses the existing scoped PATCH and exact draft. The BFF compares the saved `updatedAt`, repeats the check after preflight and confirms the result through a Cart read-back. The reviewed Gateway DTO and Commerce update contract have no expected revision field, and the repository update does not compare the caller's revision atomically. A concurrent write between the FE preflight read and the BE update remains possible. An atomic revision precondition at the BE is needed to close that window.
- The cart holds no stock. Commerce revalidates compatibility, stock and pricing. Personalization eligibility and the verified-guest All-NONE checkout rule continue to be evaluated at checkout. The published draft endpoints serve persisted designs and design codes. Local recovery has no draft creation request.

## Save and recovery

The Studio header exposes **Save draft on this device** and **Save to cart**. The first action stores the whole workspace, including an incomplete selection. The second saves all eligible unsaved rings together through the existing sequential Cart pipeline. If any ring is incomplete, the Cart action explains the blocker. The Review actions have the same eligibility and mutation state. Edit uses **Save changes & return to cart** and skips the update when commerce configuration is unchanged.

The local record expires after seven days. One versioned record contains the entry template, a verified owner namespace, stable ring IDs and order, active ring and step, raw size, material ID, exact gemstone slot and inventory references, package and preview style codes, Digital Memory and Optional Care. Known Cart IDs are references only and are validated against the current Cart before recovery. Estimated amounts, media, signed URLs, WebGL state and credentials stay out of the record.

The app checks the session before reading a draft. Anonymous drafts use a device-local guest namespace. Signed-in accounts use a namespace derived from the verified account ID. Account changes hide the previous workspace until verification completes. Guest Cart and Guest Order Sync never import a local guest draft into the account namespace. Cart writes recheck the owner through the existing session lock.

Dirty comparison uses the editable configuration and ring membership. A change to an estimate, step, camera or browsing slot has no effect on the comparison. The edit comparison normalizes size and gemstone ordering and separates preview styles from commerce changes. Recovery refreshes catalog and quote reads. Unavailable choices remain visible for review and certified references are revalidated at the current price. A saved preview style that disappeared is presented for reselection.

## Navigation and mutation lifecycle

- A 420 ms local debounce protects actual edits, with a flush at visibility changes and deliberate save or leave actions. A storage failure retains the editable state and reports that the device did not preserve the draft. The resume notice waits for a decision before adopting a prior workspace.
- Shared navigation protection handles same-origin links, storefront navigation, and cancellable same-document history traversal. The confirmation replays the original destination, including its query and fragment. Browser refresh and closing use the native event only when local preservation is incomplete or a write is pending. Some browsers and cross-document history entries do not provide cancellable Navigation API events. Those entries depend on native unload behavior and browser rules for displaying it.
- During a Cart write Studio freezes the submitted configuration and maintains the current ring and stage. A confirmed receipt locks that ring. Partial results retain the first receipt and the outstanding ring. A possible write outcome is recorded before transmission and retained when the result cannot be confirmed. Opening Cart for inspection keeps the device draft. The browser does not infer a receipt from name or price and does not automatically replay the write.
- Checkout reuses confirmed IDs, prepares only missing drafts through the existing handoff, and saves recovery information until the draft receipts are confirmed. A revision conflict keeps the local edit and provides a reload to inspect current Cart data.

## Phase 05A.1 follow-up

Identity recovery repeats the affected authenticated collection request and offers a return to My Memora. There is no dedicated support route in the current tree. Guest Sync uses the ivory action and retains the existing review, explicit confirmation and return intent. During Memory detail revalidation or a transient refresh failure, mutation controls are disabled while the authorized detail and draft inputs remain mounted. Access loss removes the protected detail. Local Memory history and the lifecycle of private media remain follow-up work for the Memory Workspace phase. See [the identity handoff](BE_CUSTOMER_IDENTITY_HANDOFF.md) for the remaining live provisioning check.

## Verification

Automated checks cover draft version and expiry, owner isolation, raw invalid input, storage failure, configuration comparison, two-ring state, exact certified references and receipt cleanup. Browser checks use controlled account, Cart and estimate responses. Live authorized Cart mutations were outside this verification.

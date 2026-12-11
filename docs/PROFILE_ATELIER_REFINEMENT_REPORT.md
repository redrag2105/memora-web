# Atelier Account Workspace · Phase 05A

Baseline `4a65c42058dd74ca45d981328fefa4d647f9fe47` on `HungND`. The existing Profile controller showed signed-in details, security actions, and signed-out forms in the same `max-w-md` panel. Phase 05A introduces a dedicated signed-in workspace at `/profile`.

## Account layout

- Desktop uses a centered 1,200 px reading region with a 28–30% warm ivory sidebar, an edge-aligned champagne indicator and an open details column. Tablet retains a narrower sidebar. Mobile shows the account overview first and opens Personal details or Security in the same controller. Back to account restores the prior trigger and scroll position.
- `MemoraAccount` owns the existing session, authentication forms, account mutations and return target. `AccountWorkspace` owns active view and edit draft. `PersonalDetails` renders the description list and the editable rows. `AccountSecurity` groups the existing security commands into accessible dialogs. `AccountWorkspaceShell` and `AccountWorkspaceLoading` share the two-column and mobile geometry across App Router, storefront pending navigation and the local session read.
- Personal details and Security use the validated `section=details` and `section=security` query values with native history. Orders, My Memories, Claims and Consultation lead to their existing standalone pages through StorefrontLink. Consultation uses the existing account feature flag. Security links to `/privacy/requests`.
- The existing route reveal handles initial entrance. Local GSAP reveals the active content in 220 ms and opens editable fields in 190 ms. Sidebar indicators grow from the left over 280 ms while their tints change color. Workspace navigation starts immediately. Reduced motion disables translations and transitions. Buttons, fields, dialogs and feedback use the shared customer components.

| Sidebar item | Destination |
| --- | --- |
| Personal details | `/profile?section=details` on mobile, the default desktop workspace |
| Orders | `/order-status` |
| My Memories | `/account/memory` |
| Claims | `/account/claims` |
| Consultation | `/consultation?view=account` when enabled |
| Security & privacy | `/profile?section=security` |
| Sign out | Existing local-session command under a separate divider |

## Profile and session behavior

- Profile is read-only by default. A verified email has one indicator in the information rows. Name and phone share one inline save. The payload includes the exact account ID and only changed fields. Clearing a previously populated phone sends `null`. A blank untouched phone is omitted.
- The existing BFF submits one `PATCH /me`. The Gateway accepts both fields in this transaction. The form uses `libphonenumber-js/max` 1.13.15, the same version and Vietnam-region behavior used by the reviewed Gateway. The authoritative returned profile updates the workspace. The existing session event lets Navbar and other tabs pick up the result from the encrypted presentation cache. [Gateway phone validator implementation](https://raw.githubusercontent.com/typestack/class-validator/v0.15.1/src/decorator/string/IsPhoneNumber.ts)
- A background refresh keeps the same account's draft and workspace mounted. It adopts current untouched fields and flags a changed field if it overlaps a local edit. The customer can take the latest value for that field while keeping edits to unrelated fields. A different account ID resets the workspace and the guest sync notice. Access expiry removes the previous account's data.
- Unsaved changes are guarded when switching sections, leaving through StorefrontLink or Navbar, signing out, and traversing supported same-document browser history. Reload and tab close use the browser prompt. Session-bound settings still verify authorization before forwarding the mutation. The Gateway contract currently has no field revision for an atomic compare-and-swap across separate devices.
- Password change uses the existing Gateway password rule, current password and sign-in-again outcome. Google-only accounts lack a password action. Hybrid accounts can disconnect Google using their current Memora password and retain their active sessions according to the existing contract. All-device sign-out uses the existing session revocation command after confirmation. Local sign-out stays in the sidebar.
- A pending guest sync status adds a notice after Personal details. Its count comes from the authorized response when supplied. Review opens the existing preview and preserves its allowed return route, explicit confirmation and idempotent write. The account screen only reads status.

## Source and QA

- Source review covered Profile routes and loaders, `MemoraAccount`, `AccountAuthForm`, `AccountField`, Guest Order Sync, storefront navigation and pending loaders, Navbar and Notification Inbox, shared customer controls, account destination handling, `accountClient`, the Account BFF, encrypted session cookies and the Gateway `UpdateMyProfileRequestDto` and password DTO. The Portal checkout was unavailable locally. BM04 in the backend checkout confirms that matching email alone does not transfer guest order ownership.
- Browser screenshots use synthetic customer data. [Desktop before](../coverage/phase05a/before-desktop-1440.png) · [Desktop after](../coverage/phase05a/after-desktop-1440.png) · [Mobile before](../coverage/phase05a/before-mobile-390.png) · [Mobile account](../coverage/phase05a/after-mobile-account-390.png) · [Mobile details](../coverage/phase05a/after-mobile-details-390.png) · [Security](../coverage/phase05a/after-security-1440.png)
- Headless Chromium verified 1920, 1536, 1440, 1366, 1024, 768, 430, 390, 360 and 320 px with a long synthetic name and email. It checked the desktop sidebar proportions, mobile back focus, active-line cleanup during rapid switching, reduced motion and retained Navbar notification badge. [Delayed session skeleton](../coverage/phase05a/after-loading-1440.png)
- Controlled HTTP cases covered a delayed save, a retained edit after 503, one combined profile update, explicit phone removal, Navbar initial propagation, preserved drafts during refresh, cross-tab conflicts and account replacement. The browser also checked dirty in-app navigation and Back, password mismatch and change, LOCAL/GOOGLE/HYBRID presentation, both sign-out paths, Google disconnect, sign-in return to Cart, Guest Sync states and a delayed Orders transition. The production build passed the lifecycle suite and delayed session check at representative desktop and mobile widths. [Pending save](../coverage/phase05a/after-edit-pending-1440.png) · [Saved details](../coverage/phase05a/after-save-1440.png) · [Security confirmation](../coverage/phase05a/after-security-confirm-1440.png)
- Affected-file ESLint, `npx tsc --noEmit`, all 512 automated tests, `git diff --check`, and the production Webpack build passed. The first build could not reach the existing Google Fonts in the sandbox. The network-approved build fetched those fonts and completed.
- Production browser checks also opened My Memories, Claims and Consultation through the sidebar, verified the Guest Sync return to Cart, and checked that dirty local sign-out waits for explicit discard before submitting once.
- The consultation disabled route mapping is covered by the domain test. The current server configuration enables it with the Account configuration. Live customer Profile writes, session revocation, OAuth-provider mutations and Guest Sync require an issued staging account and were outside the fixture run. Safari and Firefox were outside this browser run.

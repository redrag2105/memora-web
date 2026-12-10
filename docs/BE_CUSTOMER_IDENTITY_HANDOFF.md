# BE handoff · Missing Customer Identity after sign-in

## Reproduction and evidence

A customer completed Google sign-in. My orders showed “Account orders unavailable” and My Memories showed “Could not load Memory cards.” At the reviewed FE commit, the first message came from a dedicated branch reached after Commerce returned HTTP 400 and the BFF saw `primary: null` from `GET /api/v1/identities/me`. Memory converted most Gateway failures to HTTP 502. The two messages were therefore compatible with a single missing primary, with only the Orders message pointing to identity.

The same account-setup state was reported in My Orders with a newly registered email and password account. In the FE build showing “Let's get your account ready,” this state indicates that Commerce asked for a customer identity and IAM returned `primary: null` without pending guest-order sync. On the same account, checkout returned HTTP 409 from Next with “Your selection could not be placed.” The earlier Next endpoint also used this message for several different Gateway rejections, so the 409 alone cannot establish the upstream reason.

FE baseline `e6b55abe9e7a68918dfff93d5d6371ae056a24b7`. BE source reviewed at `30b04ccb1fcd5496fa254549dee0fc82a34d5749`. Neither source reference identifies the production IAM build.

On 10 December 2026 at approximately 16:29 ICT, requests to the live Gateway without a session returned the following.

| GET path under `https://api.memora.style` | HTTP | Gateway code |
| --- | ---: | --- |
| `/api/v1/identities/me` | 401 | `UNAUTHORIZED` |
| `/api/v1/orders` | 401 | `UNAUTHORIZED` |
| `/api/v1/memory/cards` | 401 | `UNAUTHORIZED` |

Public `GET /health/ready` returned HTTP 200 with readiness `ok` and IAM `up`. The readiness response exposed no IAM revision. Authenticated status, the presence of a primary, pending sync, role, email verification and deployed IAM version require verification in a customer test session or IAM telemetry. Use redacted statuses only and keep credentials, account identifiers and email out of the handoff.

## Source findings

- IAM `GoogleAuthService.issueSession` awaits `PrimaryIdentityService.ensureForSession` before creating the refresh session. Primary provisioning is attempted for a `CUSTOMER` with verified email. Provisioning errors are caught and logged with the error name, so the account can still receive a successful Google session. `AuthenticationService.refresh` rotates the session without invoking provisioning.
- IAM `AuthenticationService.login` and `AuthenticationService.confirmRegistration` both reach the same `issueSession` and `ensureForSession` calls for password accounts. Check the role and verified-email state at that point and compare the OTP-confirmed first session with a fresh password sign-in. The Create Order use case resolves the customer actor before loading drafts, so a missing identity can reject both reading and creating orders.
- `CustomerIdentityRepository.ensurePrimaryForAccount` checks the primary and decides within a transaction. An eligible self-registered account may defer a new primary when an existing verified guest identity matches. `GuestOrderSyncService` evaluates eligibility and, after explicit confirmation, links that guest identity as the primary. The IAM authorization controller resolves identity and the pending flag when validating each access request.
- Gateway `GuestIdentityController.getMyIdentity` exposes `data.primary` and `data.guestOrderSync.status`. Commerce `ListOrdersUseCase` and Experience `ListMyCardsUseCase` both need a customer identity through the verified actor helpers. The missing-identity error message is `Actor customer identity id is required`. For a pending principal, `GuestOrderSyncInterceptor` translates that exact HTTP 400 to HTTP 409 with `GUEST_ORDER_SYNC_REQUIRED` in the Gateway error. The generic error envelope code may be `CONFLICT` when the specific value is in the message.

## Checks for the BE team

1. Record the deployed Gateway and IAM revisions. Using a fresh Google sign-in and a newly verified email/password test account, record `CUSTOMER` yes/no, verified email yes/no, primary present/null, and sync status `PENDING`/`NONE`.
2. In the same session, GET Orders and Memory. Record only HTTP status, top-level machine error code, and whether the exact actor-identity or guest-sync marker appeared. Repeat using the normal rotated session if a stale session is suspected.
3. If `primary: null` with `PENDING`, verify both endpoints return the expected 409 marker. In a test account with a real eligible guest order, confirm that the existing review and explicit sync link the primary and both endpoints then return validated lists.
4. If `primary: null` with `NONE` for a verified `CUSTOMER` on a fresh session, inspect the provisioning log and role assignment timing. Confirm the deployed `issueSession` calls `ensureForSession`. Check the repository transaction and uniqueness constraints using redacted diagnostics. A successful profile response or a refresh alone cannot establish that provisioning ran.
5. If a primary exists while either list still reports the missing-actor marker, trace IAM’s access-principal projection into the Gateway verified actor and then into Commerce or Experience. Confirm the missing actor reason survives gRPC-to-HTTP mapping and that both lists read the same primary.
6. For the reported checkout, correlate the timestamp with the Gateway `POST /api/v1/orders` result. Record the HTTP status and machine error code alongside that session’s identity state. This distinguishes identity setup from a cart revision change, a stale review, or a different order validation failure.

The FE now handles confirmed setup and pending sync separately. Provisioning and link eligibility remain owned by IAM.

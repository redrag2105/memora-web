# MF01 M3 · The Personal Signature

M3 was authorized through `MEMORA_MF01_M3_Agent_Prompt.md`. The clean starting checkout was `dev` at `c8c418bb5f05939a7714b390708ace68699f6c0c`. MF01 step 08 and Roadmap V3 define the target. The checked-in legacy catalog, Orders and checkout contracts govern current runtime. M2’s prior report remains linked as historical evidence. [M2 verification](M2_VERIFICATION.md)

## M2 corrective gate

| Finding | M3 disposition |
|---|---|
| Unsupported requested package could be replaced by the first published package on Studio initialization. Malformed size could disappear from a canonical handoff. | Keep the requested legacy package for the review status and leave the effective picker unresolved. Default only when intent is absent. The bounded query now carries malformed-size review through sign-in and Back. Studio waits for an explicit size pick. A blank unresolved size remains compatible with the old v1 device record. |
| A previous Studio amount could be shown without identifying its basis. | Keep the last exact request key with the amount. A stale amount for the same key reads “Previous estimate.” A different working selection reads “Previous selection estimate.” Checked commerce actions still reprice before writes. PDP binds its acknowledgement to the configuration, money, actor and edit revision. Studio compares the active design and account revision again after its asynchronous checks. |
| Applying a standard configuration and keeping a custom proposal were already separate. Fitting still relied on presence of a variant ID. | Keep the original safe Back destination and the explicit standard Apply action. Keep the conservative review guard for proposals. The shared stage gates fitting on a resolved published material with no known stock issue. It still requires a supported asset and fitting calibration. |
| Direct and handoff Studio entry already used the verified account gate. | No private source editor was added to either shopping route. Existing account, order, deposit, consent and ring-version checks remain the authority for protected Audio Studio and fingerprint work. Samples use public assets. |
| Source confirmation needed exact preview and dependency evidence beyond generic revision. | The isolated target model binds owner, ring, policy, service, zone, style/font, design, source, preview and consent versions. Fingerprint layout acknowledgement is separate from a real source. Deferred SoundWave cannot carry a contradictory source or bypass revocation. Technical Memory eligibility is separate from stock and source completeness. |

## D10–D13

| Item | Current Web capability | Target release gate |
|---|---|---|
| D10 · Text | Isolated grapheme, glyph, zone and font validation accepts only supplied capability evidence. The current public selector continues to use supported published packages. | `RELEASE_BLOCKED` pending G03 and G04. The approved Text contract, authoritative preview, ownership and account rule are still required. |
| D11 · SoundWave | Shared dialog shows an illustrative sample. The customer sees when to add a recording in Orders. Studio can apply a public sample style explicitly or cancel. Real upload and confirmation follow the existing guarded post-deposit route. | `RELEASE_BLOCKED` for actual early recording. A verified writer, scope, consent and storage lifecycle are needed. The isolated workflow checks explicit deferral and exact preview/confirmation bindings. |
| D12 · Fingerprint | Shared sample dialog states that capture occurs after deposit during store hours with no appointment. Shopping has no biometric input. | `RELEASE_BLOCKED` for shopper-facing store discovery and new write integration. G08 owns store IDs/hours and downstream assignment. |
| D13 · Combined review | Tests cover eight allowed fixture combinations, symmetric zone conflicts, source and consent revocation, late/wrong-ring preview rejection and explicit service removal. Live PDP and Studio continue to use one published package and the old Memory opt-in. | `RELEASE_BLOCKED` for live combinations and target commerce. G01/G02/G03/G06/G11 need verified joint capability and rollout. |

The PDP retains its gallery, 3D, fitting, material and size controls, Lunar ticket and checkout actions. Studio retains its stage, Configure/Customize arrangement and device drafts. The existing Orders consent, upload, storage and payment guards, navbar, Gateway and warranty were outside the edited code.

## Contract and privacy evidence

Backend source inspected at `main` `c781bd87d51e702e1af482d6898b491a74f9bacb` and local tracking `origin/dev` `b0df136a089654e6c73ee217566ebc9c4eb1f3d6`. The sources below are checked-in contracts. The [M1 estimate evidence](M1_VERIFICATION.md#exact-current-adapter-fixture) provides the exact current synthetic price request and response.

| Gap and owner | Current contract evidence | Release dependency |
|---|---|---|
| G03 · Catalog, Personalization, Privacy | Public `NONE`/`FINGERPRINT`/`SOUNDWAVE`; legacy `studioAssetSchema` resolves one engraving anchor. Public style metadata and sample SVG are illustrative. `server/account/soundwave.ts` verifies order ownership, verified deposit, applicable order status, exact ring/item/revision, active consent and existing source readback. Upload policies use legacy 3–30 s audio, 10 MiB and server-accepted WAV/MP3/MP4/AAC. The current processor uses a provisional three-second segment. | No verified predeposit writer, multi-zone geometry, Text font/character coverage or new consent policy. Approve exact policy/variant/zone/style/limits, signed upload origins/CORS/expiry, revocation and retention, finalized preview and per-ring reference readback. |
| G04 · IAM, Commerce, Product | `app/api/account/orders/soundwave/route.ts` uses an API-scoped account session and ownership reads. Same-origin initiation verifies the actor and returns private/no-store. Existing guest NONE uses current verified-email checkout. | Text-only account rule remains V3 planning. Verify authorized source retry under expired, changed or revoked account and check the target guest rule in M6. |
| G08 · Operations, Personalization | Fingerprint artwork for an existing ring is a protected server read. The Gateway capture bridge has staff permissions and separate operational capture scope. | No verified customer-facing list of capture-capable stores and hours for this phase. The sample acknowledges layout only. Staff still verify and capture under the existing downstream process. |
| G01/G02 · Catalog, Inventory, Operations | Geometry anchor and positions are published, while approved physical profile, layout spacing and stone conflict evidence is incomplete. | Require exact geometry compatibility and allocation validation. Fail closed for unavailable metadata. |
| G06/G11 · Commerce, Pricing, Portal, Mobile | Amounts, saved benefits, receipts and per-ring ownership remain tied to the recorded policy. In M3, the target source/confirm receipt stays internal to fixture tests. | Staging evidence for exact price and source versions on new policies, mixed legacy/target clients, downstream readback and authorized rollback. |

The private SoundWave BFF takes initiation metadata `action`, `orderId`, `ringId`, `contentType`, `origin`, `durationMs`, `sizeBytes`, `segmentStartMs` and `sha256`. The legacy Gateway returns a `201` offer with `uploadId`, signed `uploadUrl`, `uploadHeaders` and `expiresAt`. The normalized browser offer carries `url`, `headers`, `expiresAt` and a scoped `ticket`. Completion uses `action`, `orderId` and the ticket and exposes the matching receipt status. Origin, expiry and request headers are checked server-side. Public signature samples use only the published style/sample API. Neither the UI nor the fixture workflow sends private raw source through URLs, logs, local storage, AI or a public cache.

The configured dev upstream returned HTTP 200 for `GET /api/engraving-examples/fingerprint?view=styles` and `GET /api/engraving-examples/soundwave?view=styles`. The response keys were `defaultCode` and `options`, with four Fingerprint choices and three SoundWave choices. The `sample=NATURAL` Fingerprint and `sample=CLASSIC` SoundWave requests also returned HTTP 200 with `sampleSvg`. These were public read-only requests. [Recorded responses](../../coverage/mf01-m3/public-samples.json)

The protected SoundWave helper fixture reads the selected order, account, active consent, successful `DEPOSIT_P1`, source list and exact item version before accepting a resume operation. A matching readback has `{ "sourceType": "SOUNDWAVE", "status": "ACCEPTED", "sourceId": "<fixture upload id>", "ringItemIds": ["<fixture ring id>"] }`. Wrong order, unsupported order state, overlapping or revoked consent and an unmatching source result are rejected in the focused tests. These fixtures establish server contract behavior without receiving or writing customer media. [Protected SoundWave tests](../../lib/account-soundwave.test.mjs)

## Verification

| Check | Result |
|---|---|
| Focused domain, pricing, handoff, guest cart, sample, existing SoundWave and consent tests | 82 passed |
| Full Node suite | 625 passed |
| Scoped ESLint and `git diff --check` | Passed |
| `tsc --noEmit` on the current source | Passed after restarting the local Next dev process and running the check on its own. |
| Production build | The first full Webpack run exited successfully and generated 106 pages. The final source compiled successfully in subsequent attempts. Windows memory exhaustion interrupted the final Next.js worker during TypeScript checking or page data collection, including the two-worker compile attempt. The exact final standalone package is `NOT_VERIFIED`. |
| Real Edge PDP at 1440, 390 and 320 px | The shared dialog fit the viewport. Keyboard open and Escape restored focus and preserved the selected package. A controlled HTTP 502 recovered via Retry sample. No private media controls or writes appeared. Malformed size retained the canonical review marker and focused size before commerce. |
| Real Edge Studio with controlled verified account and published preset | Cancel retained the previous public sample style. An explicit apply changed it. Session loss closed the preview and returned to sign-in. The signed-in cross-route run also encountered intermittent catalog unavailability. Studio passed when retested in isolation. |
| Real Edge Fingerprint at 390 px | The actual public style list and sample rendered. Store instructions were visible and the dialog contained no biometric input or other media capture controls. |
| Live authorized order writes, payment, actual media capture/upload and new target editors | `NOT RUN`. The current protected contract regression ran through isolated fixtures. |

PDP comparison PNGs and dialog screenshots are in local `coverage/mf01-m3/`. The visual sample in the controlled SoundWave browser run is a synthetic SVG. The observed published style and sample responses were checked separately. The secure order, cross-client and live source round trips remain unverified.

The Next dev server was restarted on port 5176 during verification and returned to Ready. Production changes were not deployed.

| Width | PDP comparison | Signature evidence |
|---|---|---|
| 1440 px | [Before](../../coverage/mf01-m3/before-1440.png) · [After](../../coverage/mf01-m3/after-1440.png) | [PDP SoundWave](../../coverage/mf01-m3/signature-1440.png) · [Studio SoundWave](../../coverage/mf01-m3/studio-signature-1440.png) |
| 390 px | [Before](../../coverage/mf01-m3/before-390.png) · [After](../../coverage/mf01-m3/after-390.png) | [PDP SoundWave](../../coverage/mf01-m3/signature-390.png) · [Studio Fingerprint](../../coverage/mf01-m3/fingerprint-390.png) |
| 320 px | [Before](../../coverage/mf01-m3/before-320.png) · [After](../../coverage/mf01-m3/after-320.png) | [PDP SoundWave](../../coverage/mf01-m3/signature-320.png) |

## Files and rollout

| Files | Scope |
|---|---|
| `components/collection/product/published-engraving-slot.tsx`, `product-detail-page.tsx`, `components/shop/designer/panels/published-options.tsx` | Shared public sample dialog, explicit style apply and local recovery. |
| `app/(marketing)/design/[productId]/page.tsx`, `components/collection/public-ring-estimate.tsx`, `components/shop/designer/published-ring-designer.tsx`, `editorial/studio-review.tsx`, `use-studio-save.ts` | Studio handoff, material/fitting readiness, scoped estimate representation and checkout recheck. |
| `lib/catalog/mf01-configuration.ts`, `personal-signature-editor.ts`, `preset-studio-handoff.ts`, `studio-draft.ts`, `studio-retail.ts` | Isolated exact-source and working-editor model, legacy package intent and bounded size review. |
| `lib/mf01-configuration.test.mjs`, `lib/preset-studio-handoff.test.mjs` | Exact preview/confirmation, privacy and handoff regression fixtures. |
| `docs/CURRENT_STATE.md`, `docs/mf01/API_CONTRACT_GAPS.md`, `docs/mf01/M3_VERIFICATION.md` | Milestone and contract evidence. |

`FOUNDATION_DONE` covers the public sample experience and isolated target rules. `RELEASE_BLOCKED` covers actual target editors, combined writes, new pricing and downstream activation. `NOT_VERIFIED` covers authenticated Gateway mutations, native and Portal parity, real recording hardware, capture stores and production. Roll back the UI and shared model together. M3 writes no target API record or new device schema. M4A, M4B and M5 require separate review.

# Luminous Atelier · Phase 02

Baseline `6d87d24` on `dev`. The preset route and the independent original-design route share a composer, conversation thread and private image references. Configure continues to use the existing catalog configurator and estimate controller per ring. Catalog rendering and fitting stay mounted during mode changes and text entry.

## State and ownership

| State | Transition | Effect |
| --- | --- | --- |
| Composer draft | Type, choose a suggestion or add a size or placement preference | Changes the device draft for the active ring. The catalog configuration and estimate inputs stay the same. |
| Submitted message | Send or Enter outside IME composition | Writes the customer message and its request candidate to the device draft. The input clears after persistence succeeds. A cancelled or failed operation keeps the input. |
| Unapplied customer request | A message adds a candidate sourced from the customer | Review remains eligible when its catalog configuration is complete. Add to bag and checkout ask the customer to confirm the catalog purchase, with the local creative work retained. |
| Applied brief request | Add to design brief | Review shows the ring and its applied requests. Its price is labeled as the catalog estimate. The workspace cannot move a mixed custom and catalog order through catalog checkout. Removing the request from the brief restores normal catalog review eligibility and retains the conversation. |
| Confirmed design revision | Reserved for an authoritative acknowledgement | The current device workflow creates no confirmed revision, custom geometry, final quote or review submission. The viewer labels the catalog preview and keeps fitting tied to verified catalog geometry. |

- `StudioWorkspace` owns the ring IDs, recovery, commerce and per-ring creative state. `AtelierConversation` owns submission lifecycle, suggestion tools and private image interaction. `StudioCustomReview` renders applied requests separately from the catalog review. `StudioProductStage` keeps the shared renderer and fitting controls.
- The original design owns its preferences and conversation in one draft. It reuses the product material palette and offers undecided preference states. Its inspiration canvas uses existing catalog renders. Picking an example adds text to the composer.
- The workspace record keeps its existing version and scope. An older `creativeBrief` migrates into the opening ring's composer, preserving text, tool and requested size. An original-design record migrates on edit. Per-ring metadata is emitted through an optional field. Commerce revisions, legacy polishing entitlements and hold/certificate fields use their existing paths. Cart-backed rings stay read-only in this Studio.
- Image bytes live in private browser IndexedDB with owner-qualified keys and a seven-day lifetime. Draft JSON stores only reference IDs and display names. The image picker accepts JPEG, PNG and WebP, up to three images at 5 MB each as a device UX limit, and validates decodability. Object URLs are revoked when previews unmount. Failed local reads can be recovered by removing the missing reference and picking the file again.

## API capabilities

| Capability | Status |
| --- | --- |
| Published catalog references | `GET /api/catalog/studio?ring=…&part=references` uses the existing public template allowlist and gallery resolver. The client checks the template ID before using the returned photos. |
| Published pricing and retail purchase | Existing `POST /api/catalog/estimate`, cart add/edit and checkout workflows. Their request and receipt contracts remain in place. |
| Signed-in and guest consultation | Existing consultation routes provide general consultation. The inspected web and backend contracts do not establish owner- and ring-bound Atelier threads, original-design briefs, private attachments or revision writes. |
| QA conversation | A development-only adapter, enabled in an isolated browser/tab with `sessionStorage["memora:atelier-qa"] = "1"`, deterministically exercises processing, cancellation and failure. No fabricated assistant reply or production endpoint is added. |
| Production guided conversation | Requires authenticated workspace and ring scope, immutable preset snapshot, reference bindings, idempotent message IDs, cancellation/status semantics and authoritative enforcement of the preset boundary. Original design needs its own context policy, structured brief confirmation and clarification history. |
| Private remote reference upload | Requires an authenticated create/complete/delete contract, upload and file constraints, access-controlled read URLs, validation/scanning, status, retry and retention. Current images stay on the device. Fingerprint and SoundWave processing continue in the protected existing flows. |
| Revise design or submit custom quotation | Requires an owner-authorized proposal/application contract bound to exact workspace, ring, base and revision IDs, artifact provenance and fitting calibration. Review submission and quotation require authoritative receipts and purchase eligibility. |

The Portal checkout was unavailable in this workspace. The web decisions and the available backend MF01 requirement were consulted. A live estimate returned HTTP 200 at about 1.24 s total, with `validate-configuration` at about 1.19 s and the overlapping `pricing` call at about 0.65 s. The earlier timeout did not reproduce in this request. The sampling does not establish the failing stage of the earlier incident, so the timeout policy is unchanged. [Live Server-Timing result](../../coverage/atelier-02/live-estimate.json)

## Browser evidence

- [Preset desktop](../../coverage/atelier-02/preset-1440.png) · [Preset mobile](../../coverage/atelier-02/preset-390-loaded.png) · [Custom review](../../coverage/atelier-02/custom-review.png) · [Original mobile](../../coverage/atelier-02/original-390.png) · [Original preferences](../../coverage/atelier-02/original-configure-390.png)
- [Desktop recording](../../coverage/atelier-02/video/desktop.webm) · [Mobile-width recording](../../coverage/atelier-02/video/mobile.webm) · [Edge assertions and viewport list](../../coverage/atelier-02/browser-results.json)
- The browser run supplies a fixture account, uses published catalog reads and an on-disk copy of the published GLB, and fixtures estimate responses for deterministic UI assertions. It covers the locked lightbox, all three viewer modes and native fullscreen, typed Vietnamese content and a synthetic compositional key event, unchanged price/eligibility during typing, send/apply/custom review and the unapplied-request choice, reference save/read/remove, and original design interests. The recordings are from Edge emulation. Device keyboard behavior and physical Vietnamese IME were not measured.
- The quote fixture injected HTTP 504, verified visible error and retry, then delayed size 13 until a newer size 11 quote was shown. The older response could not replace the newer price. [Quote fixture](../../coverage/atelier-02/quote-fixture-results.json)
- Evidence files are local under the Git-ignored `coverage/atelier-02` directory.

## Verification and remaining gates

- TypeScript, focused ESLint and all 607 tests passed. [TypeScript log](../../coverage/atelier-02/typecheck.log) · [Focused ESLint log](../../coverage/atelier-02/lint.log) · [Domain test log](../../coverage/atelier-02/tests.log) · [Webpack build](../../coverage/atelier-02/build.log)
- Live guest-to-account transfer, cart/checkout writes, production AI, remote attachment storage, custom review submission and authorized fitting of revised geometry require suitable backend records and contracts. The account fixtures exercise the UI and never submit a real order.

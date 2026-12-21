# Living Pavilion · AI-D2-P

Implemented on `dev` from `24d961b`.

## Audit and changes

| Priority | Finding | Change |
| --- | --- | --- |
| P1 | Shape guidance could lose an unfamiliar contour, and Other opened its own form. | Shape phrases carry into the editable review. Other focuses the same composer. The guide is identified as local and rule-based. Configuration preferences remain separate. |
| P1 | Review offered separate confirmation and creation buttons. Reference failures could appear after starting. | One explicit approval gates generation. The review shows the exact input and allowance, checks the demo through the authorized server route, and enforces the MEMORA limit of three images up to 2 MB each and 800 Meshy prompt characters. Reference reconstruction uses the approved images. |
| P1 | Revision buttons switched studies without a defined comparison. | A/B uses the same canvas, camera angle and relative zoom. Each revision retains its own gemstone anchors. The panel explains the effect on placements before selection. |
| P2 | The configuration surface mixed primary decisions with technical settings. | Finish swatches distinguish preview from selection. Placement settings are secondary and starting placement clears No gemstones. Size guide opens inside Studio. Review provides direct Edit actions and reports local save status. |
| P2 | Generation used a spinner and overlapping motion. | The localized indicator follows submitted, queued, generating, retrieving and paused states. Shared timings drive question, panel and model entry. Pausing the browser leaves the remote attempt available to check. |

## Reuse and changed files

- `original-design-workspace.tsx`, `atelier-conversation.tsx`, `atelier-guidance.tsx` and `ivory-creation.module.css` keep the existing Pavilion and adaptive editorial ruler, adding focused guidance, review, generation and comparison states.
- `private-shape-workbench.tsx`, `editorial/studio-layout.tsx` and `public-ring-canvas.tsx` reuse the existing panel, dialog, size data, renderer and gemstone layer. Camera persistence is opt-in for Original Design.
- `shape-guide.ts`, `shape-generation.ts`, `shape-generation-client.ts`, the existing generation route, and `server/studio-generation/{meshy,store}.ts` reuse input schemas, authorization, owner scope and reservation rules. The preflight reads the ledger without allocating an attempt. Actual submission still checks the same ownership and budget atomically.
- `original-shape-session.test.mjs` and `studio-generation.test.mjs` cover contour retention, separation of manual preferences, read-only availability and minimum provider credits.

## Running the two modes

- **Fixture.** Use `STUDIO_GENERATION_MODE=fixture` or leave it unset in development. Run `npm run dev`, sign in, open the Original Design path from Studio entry and approve a shape-only prompt. The two procedural fixture GLBs exercise selection, configuration and comparison. Use **Development fixture controls** in prompt review to exercise a failure. Fixtures consume the draft's simulated allowance.
- **Authorized Meshy demo.** Open a fresh Original Design with an allowlisted account. Review checks the local journal and Meshy's free balance endpoint. The check estimates whether the configured model has enough credits for an untextured study. Only the subsequent approved submission opens an attempt. With separately approved credit usage, review a short text prompt or up to three references, submit once, and verify the returned task and GLB with the originating account after reload. [Local account, server key, allowlist, job budget and private artifact setup](MESHY_GENERATION_DEMO.md#run-on-an-authorized-demo-machine) · [Meshy balance](https://docs.meshy.ai/en/api/v2/balance) · [Meshy request pricing](https://docs.meshy.ai/en/api/pricing)

## Remaining work

The provider response and paid GLB delivery require a separately authorized live smoke test. Image reconstruction currently uses images alone. A text-conditioned reference workflow is part of AI-D3; direct mesh editing is outside this change. Provider production accounting, a durable distributed store, physical calibration, engraving anchors, assessment and quotation still require their approved integrations. Original concepts continue to save only on the customer's device.

## Verification and captures

- Local Edge used the default fixture mode to verify Guide me, Other in the same composer, prompt edits invalidating approval, explicit shape selection, rapid step changes, editable review, keyboard interaction and a stable canvas. The 320×430 capture simulates a shortened mobile viewport with the composer focused. Physical-device keyboard behavior remains unverified.
- A separate local run intercepted the account and generation endpoints. It verified preflight refusal and recovery, the 800-character limit, oversized and undersized references, reference-only reconstruction and removal, double-click prevention, pending reload, pause and resume, an uncertain receipt, a failed generation and asset load, and the three-start limit. The generated GLB samples passed through the actual renderer. The browser exercised both placement-capable and view-only models, checked A/B canvas identity, preserved size and finish across revision selection, and restored placements when returning to their source revision.
- Reviewed layouts include 1920×1080, 1440×900, 1366×768, 1440×600, 834×1112, 390×844 and 320×568. Reduced-motion checks covered the fixture reveal and intercepted job flow. Actual CSS animations were paused for documentation at 110 ms of the 270 ms question transition and 140 ms of the 610 ms model reveal.
- Read-only smoke checks covered published Product Detail options, the Fingerprint and SoundWave Signature Atelier, Product Detail handoff into Preset Studio, and the guarded Checkout route. The real local availability route returned HTTP 503 when account verification was unconfigured. Its authorized UI states were verified with intercepted responses.
- The [local evidence archive](../../coverage/mf01-ai-d2-p/MEMORA-AI-D2-P.zip) includes desktop and mobile before/after screenshots, Shape Study A/B, generation and recovery states, configuration layouts, and intermediate motion frames. Baseline review screenshots used the unchanged `24d961b` workspace module. Paid Meshy calls during verification: zero.

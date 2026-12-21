# Original Studio · Meshy generation demo

This records the initial integration and setup. The current capability and placement behavior are described in [AI-D1-R and AI-D2](STUDIO_GENERATION_HARDENING.md).

Target `dev` at `55d89e4`, with the existing Pavilion P1 and six-step ruler edits preserved. Reference laboratory `MaiNhanKiet/studio` at `f94934506bb519a7ddba8963ad23b18fa21b5cc7`. Its API, prompt builder, store, ring viewer and surface logic were inspebbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbcted. The demo does not take the laboratory UI, store, renderer, Blender worker or client API key mechanism.

## What changed

| File or group | Responsibility |
| --- | --- |
| `lib/catalog/original-shape-session.ts` and `shape-generation*.ts` | Extend the existing attempt and artifact contract and add a common fixture/Meshy runner boundary. The same owner-scoped draft holds attempts, review, cursor and configuration. A remote pending attempt survives reload. |
| `app/(marketing)/design/new/[designId]/page.tsx`, `original-design-workspace.tsx` and `private-shape-workbench.tsx` | Keep the Pavilion and ruler, add real task phases, and resolve owned generated artifacts through the existing viewer. Shape Study needs an explicit selection. Comparison, refinement before selection and remaining counts use the same attempt ledger. |
| `app/api/studio/generation/[designId]/[attemptId]/route.ts` and `server/studio-generation/` | Verify the current account, require same-origin submissions, reserve paid attempts before sending, poll the bound provider task, validate and store a private GLB, and resolve it by owner, design and attempt. |
| `lib/design-geometry/inspect-studio-glb.ts` | Validates GLB v2 container, self-contained buffers, node hierarchy and triangle/size bounds. An accepted file remains an illustrative model with no physical or setting calibration. |
| `.env.example`, `.gitignore`, `lib/studio-generation.test.mjs` | Local setup, private-data exclusion and offline provider/journal tests. |

The orientation, zoom, rotation and metal controls reuse `StudioRingCanvas`. Fixture stones still use the existing `CustomGemstoneLayer` and validators. The generated asset stores an immutable revision-bound ID and version. It contains no provider URLs or temporary browser object URLs. Reload can reopen the candidate in Shape Study without changing the selected revision. Generated meshes have no eligible surface roles, so the gemstone step explains that placement is unavailable. Size and engraving remain manual intentions, and no quote or manufacturing state is created.

## Run on an authorized demo machine

Normal development uses `STUDIO_GENERATION_MODE=fixture` (the default). For a controlled demo, put these in the local untracked environment and restart `npm run dev`.

```dotenv
STUDIO_GENERATION_MODE=meshy
MESHY_API_KEY=<dedicated-demo-key>
STUDIO_MESHY_ACCOUNT_IDS=<comma-separated-verified-Memora-account-ids>
STUDIO_MESHY_JOB_BUDGET=3
STUDIO_MESHY_MODEL=meshy-7.5
STUDIO_GENERATION_DATA_DIR=.memora-studio-demo
```

Use existing configured Memora account services. Sign in with an authorized account and open `/design/new`. Review and confirm the exact shape inputs, then create a study. Never expose a dev instance publicly or place its artifact directory under `public`. Use one private directory on local durable storage, keep it across restarts, and keep OS permissions restricted. For deployment, this file journal is not a distributed queue or commerce ledger. Production builds always disable both modes.

Text-only study sends the confirmed shape prompt verbatim (up to 800 characters). With references, the UI explicitly says the reviewed images drive the study and the text stays in the brief. One image uses Image to 3D and multiple images use Multi-Image to 3D. Use front-first views of the same ring, PNG, JPEG or WebP, at most 2 MB each. The server verifies and re-encodes the private images to remove metadata before sending. Image conditioning does not create an intermediate paid concept job. All requests ask for untextured GLB. It does not establish that the provider will return manufacturing-ready geometry or remove every feature in a reference image.

Each demo reserves at most three starts per Original draft, and paid submissions across the local deployment are capped independently by the configured job budget. Reload reads an existing task ID. Pausing only pauses this browser; Meshy v2 can continue processing. A missing task record may be closed before submission using an atomic record, so an in-flight late request cannot create a new task. An HTTP timeout with an existing reservation and no provider receipt is treated as uncertain. The application does not automatically submit again. A demo operator must reconcile against the provider account before unblocking. If a process died while holding the journal lock, first stop every writer and inspect the journal and provider task list. Never clear the lock or reset the budget to guess what happened to a paid job. Polling retrieves the asset when Studio is actively checking the task. If a user stays away past provider retention before retrieval, it may expire.

## Reference GLBs

Both files were obtained in an isolated clone for local verification. Neither was modified, added to MEMORA, nor used as a fallback for provider failure.

| Reference artifact | File size | Scene inspection |
| --- | ---: | --- |
| `dolphin-ring.glb` | 1,212,208 bytes | 1 unnamed mesh, 30,000 triangles, self-contained GLB 2 |
| `meshy-ring.glb` | 1,178,128 bytes | 1 unnamed mesh, 30,000 triangles, self-contained GLB 2 |

The reference assets cannot substantiate a physical diameter, gemstone seat, protected engraving zone, or approved material. No reference artwork is packaged for redistribution.

## Verification

- Edge on an isolated local Studio with intercepted job transport rendered both original reference files through the shared canvas. The walk-through confirmed one POST on a double click, status polling of the same ID across reload, explicit selection, zoom and orbit, a material edit without another job, a failed refinement that left the selected shape intact, and a third attempt followed by a disabled fourth start. The generated gemstone panel explained unavailable placement. The stock fixture path independently rendered and placed a crown stone.
- The browser verified desktop and a 390 px mobile draft reopen. The six inspected PNGs and browser manifest are in `coverage/mf01-meshy/MEMORA-Meshy-demo-checks.zip`. The imported assets were used only to stand in for the unverified provider results.
- Offline tests exercised the provider request/response schemas, poll and download URLs, serialized concurrent reservation, ownership, asset persistence, failure/timeout, budget, and the validated attempt ledger. The complete suite passed all 658 tests. The focused session/provider suite passed 15 of 15. Focused ESLint, TypeScript and the Webpack production build passed.
- A real Meshy request was never made during verification. No credits were spent.

## Remaining dependencies

G07 production accounting, renewal and refund policies, authenticated distributed job and model storage, server-side approved reference retention, paid smoke evidence and provider availability remain separate gates. G01–G03 calibration and capability contracts remain required for physical fit, placement and engraving. G05/G06 assessment, quotation and checkout remain outside this demo. The paid smoke needs separately authorized credit usage. No automated check contacts Meshy with credentials.

Provider references: [Text to 3D v2](https://docs.meshy.ai/en/api/v2/text-to-3d), [Image to 3D v2](https://docs.meshy.ai/en/api/v2/image-to-3d), [Multi-Image to 3D v2](https://docs.meshy.ai/en/api/v2/multi-image-to-3d), [Task lifecycle](https://docs.meshy.ai/en/api/v2/tasks), and [asset retention](https://docs.meshy.ai/en/api/v2/asset-retention).

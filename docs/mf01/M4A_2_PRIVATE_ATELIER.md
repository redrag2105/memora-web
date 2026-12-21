# The Private Atelier · M4A.2

The implementation is on Web `dev` in the working tree based on `fe9749f185b3232e0ededeaf056ec1cb884c9dd1`. The sibling `mainflows/LATEST` was unavailable. The checked-in 21 December mainflow clarification and the M4A.2 brief supplied the reconciliation evidence.

## Business rules

| Rule | M4A.2 behavior |
| --- | --- |
| Original Custom B1 | The local guide asks about shape. It separates material, gemstones, size and personalization preferences. An editable prompt requires explicit confirmation. Reference attachments remain owner-scoped on this device. The amendment requires `FROM_PRESET` and `FROM_SCRATCH` to share the future live architecture, with immutable Preset identity and references preserved for the derived origin. This phase supplies the Original workflow. |
| Session limit | Development allows three started attempts, including the first, retry, failure and cancellation. Clarification and confirmation consume zero. Client recovery marks an interrupted fixture job cancelled and retains its attempt. Production charging and session renewal require G07. |
| Original Custom B2–B4 | An explicitly selected shape opens local configuration. Metal uses preview appearances. Gemstones use M4A.1 anchors and normalized demonstration dimensions. Size uses the MEMORA guide as a preference. Physical fit and availability require contract evidence. |
| B5 and Preset boundaries | Width and thickness B5 remain Preset-only. Supplemental Preset stones require verified compatible regions and combinations. Beyond-catalog Preset changes require explicit Custom confirmation outside this phase. |
| Technical and commercial decisions | Jeweler assesses feasibility. Manager owns the quotation. Customer acceptance must match the exact current quote before direct Checkout becomes available. |

## State and components

1. **Entry → guidance or prompt review.** Detailed shape notes go directly to review. Vague notes, guided exploration and reference-only entries use one question. Manual brief saving is available on both development and production.
2. **Prompt review → running attempt.** Editing invalidates confirmation. A confirmed, valid prompt, valid optional parent and remaining allowance are required. The pending job is saved before execution and matched against the design, attempt, parent, prompt and reference IDs on completion.
3. **Running attempt → shape selection or recovery.** Successful local fixture artifacts are available for explicit selection. A failure, cancellation, stale result or newly generated revision leaves the previous selection intact. A comparison switches revisions in a single viewer.
4. **Selected shape → workbench → design review.** Configuration stays tied to the revision. Invalid anchors remain saved and visible as needing review. Manual settings never invoke generation. Review records the preview, configuration and assessment boundary.

The Original workspace reuses the boutique background, guided choices, composer, private attachments, owner storage and exit controls. `shape-guide.ts` supplies the local guide boundary. `original-shape-session.ts` validates the ledger, artifact provenance and revision-scoped configuration. `private-shape-workbench.tsx` uses `StudioRingCanvas`, `RingCanvasErrorBoundary`, and the M4A.1 `CustomGemstoneLayer` extension. The fixture route serves the two existing procedural GLBs. Earlier v1 draft data and illustration revisions remain readable.

## Try the local flow

With `npm.cmd run dev`, sign in, open `/design` and choose **Create an original ring**. Send “A wraparound sculptural koi fish ring with emerald eyes in rose gold.” Review the extracted shape, choose **Confirm shape prompt**, then **Create ring shape**. Select **Use this shape** to see Material, Gemstones, Size and Engraving. Under Gemstones, activate **Place a stone**, then tap the surface or use **Place on crown**. The development-only disclosure in prompt review can simulate a failure.

## Production gates

G01 requires authoritative body roles and calibrated scale. G02 requires compatible region, setting and physical stone data. G03 requires protected engraving geometry. G04 requires authorized, durable user-owned media. G05 and G06 require the authorized assessment, quotation and acceptance lifecycle. G07 requires reviewed-prompt submission, owned jobs, attempt accounting and verified GLBs. Custom fitting requires compatible calibration. The manual production path keeps the brief on the device. M4B.1 requires separate authorization and approved integration contracts.

## Local verification

| Check | Outcome |
| --- | --- |
| Repository suite | 647 passed with `NODE_OPTIONS=--experimental-strip-types` on Node 22.17.0. The first invocation without the flag failed before collecting cases because this Node version needs explicit TypeScript stripping. |
| TypeScript and scoped ESLint | Passed on the changed source and tests. |
| Webpack production build | Passed, including TypeScript and static page generation. The compiled Original route uses the production-unavailable state, omits the simulated failure action, and the local fixture runner rejects production execution. Production browser startup was blocked by `MEMORA_ACCOUNT_ORIGIN` validation. The command to set a temporary HTTPS QA origin was rejected by the execution policy. |
| Edge Original flow | Confirmed detailed and vague ideas, discovery, private reference only, preference separation, prompt edit and reconfirmation, failure, cancellation and retry, the fourth-attempt guard, reload and account isolation. Both model routes returned 200. |
| Edge workbench | Confirmed metal changed the visible model on the same canvas, all four tools opened, a stone stayed tied to its original revision, comparison used one canvas, and returning to the first revision restored its size and stone. A synthetic stale anchor remained saved and could be moved. Browser Back restored the selected revision. Design review had no purchase action. |
| Edge viewport checks | No horizontal overflow at 1920, 1440, 1024, 820, 390, 320 and 780 × 360. Keyboard-equivalent and native mobile software-keyboard coverage differ. The native keyboard was outside the local browser run. |
| Preset regression smoke | PDP estimate and slot fields, FP/SW Signature Atelier preview, Preset Studio handoff and stable canvas, review eligibility and guarded Checkout entry passed with synthetic identity and estimate responses. Browser tests performed no authoritative order or payment writes. |

Before images came from the earlier M4A Original Studio browser capture in `coverage/mf01-m4a-revision`. After images and browser result JSON are in `coverage/mf01-m4a2`. These are local inspection artifacts.

Repeated navigation on the Turbopack dev server with reduced motion reproduced a shared `StorefrontFrame` hydration warning on the Original route. React recovered and the Original interaction checks completed. Independent default-motion cold loads of the same routes returned 200 without this warning. The shared storefront shell was kept outside M4A.2.

# The Private Atelier · M4A.2

## M4A.2-R · Editorial ruler Studio

The follow-up is based on Web `dev` commit `c7aba8727192ac294bd65b918693c3d95493a4d6`. The generic `StudioProgress`, `studioGrid`, `StudioOption`, camera caption and footer primitives supply the composition from `dc49678c`. Original now has a vertical ruler, central 3D stage and contextual panel at 1120 px and above. The ruler moves above the stage and panel on tablet and the three areas stack on mobile. The existing header, boutique entrance and protected storefront routes keep their prior roles.

| Business rule | M4A.2-R implementation |
| --- | --- |
| Origins and placement | Original is the implemented Custom path. Locked Preset identity, published options, fixed sockets and the authorized supplemental placement target remain under existing contracts. The derived Custom path awaits its separately authorized phase. |
| Local shape guidance | Common English and Vietnamese shape cues, one follow-up when shape input is insufficient, and explicit approval of editable text. Previous shape alone cannot make a vague refinement ready. Novel or private detail remains in the brief for the customer to review. Reference and parent identity are bound to confirmation. |
| Attempt accounting | The existing ledger counts up to three started development attempts, including failure and cancel. The selected GLB remains visible during subsequent fixture jobs. Prompt confirmation, model selection and manual configuration consume zero. A production quota remains a G07 contract. |
| B2–B4 and B5 | Ruler stages use neutral defaults and show extracted notes as intentions for their originating revision. Customers explicitly select appearance, eligible fixture placements and a listed size preference. The MEMORA guide supplies size labels. Physical calibration and live catalog compatibility still require authoritative evidence. B5 stays Preset-only. |
| Personalization | The [MF01 personalization target](BUSINESS_CONTRACT.md#personalization-and-access) permits independent service intentions. Original now reads legacy single-service records and keeps an optional per-revision collection. No engraving is an explicit empty selection. Service compatibility, protected source intake, confirmed content and exact zones remain gated. |
| Review and commerce | A saved local concept reopens in review. A quotation requires Jeweler assessment and Manager action. Checkout requires exact approved acceptance. Try-on requires compatible fitting calibration. |

### Screenbook revision for visual review

The supplied `MEMORA_Studio_M4A2R_Screenbook.html` is the visual reference. The Original route uses its boutique composition for ideas, guidance, references, first prompt review, first generation, retry, and the manual notebook. An existing selected model keeps its workbench and mounted viewer during refinement, prompt review, generation and retry. The editorial ruler remains visible on the model workspace. It becomes interactive on the five configuration stages.

The local notebook uses the shared composer with one Save brief action and a saved confirmation. The shape guide, session ledger, owner storage and geometry validator remain the sources of behavior. The app uses existing MEMORA imagery and branding, procedural GLB fixtures and listed MEMORA sizes. The screenbook sample render, prototype inspector, extra appearance swatches and simulated measurements are outside the application.

The `atelier-conversation.tsx` change adds a local notebook submit action and in-composer references. `original-design-workspace.tsx` selects the phase layout and routes the current task into the model-side panel. `private-shape-workbench.tsx` uses the existing editorial ruler, with stage actions under the model and one next action in the contextual panel. `studio-navigation.tsx` supports a locked ruler with no active configuration indicator before explicit shape configuration.

| Screenbook verification | Result |
| --- | --- |
| Browser scenes | All 17 Screenbook states captured at 1440×900 and 390×844. The 44 PNGs include configuration panel scroll positions and 1920×1080, 1024×768, 820×1180, 320×568 and 780×360 layout checks. Every captured viewport passed the horizontal overflow check. The comparison capture waited for a rendered model. |
| Interaction and ownership | Both responsive flows verified an unchanged mounted canvas for configuration, refinement, prompt review and pending generation. Manual brief persisted on reload, configuration stayed tied to the selected revision, and the fourth started attempt stayed blocked. Browser QA used synthetic owner sessions and made zero API writes. |
| Automated checks | 651 repository tests passed with TypeScript stripping on Node 22. Scoped ESLint, `tsc --noEmit` and the Webpack production build passed. The production fixture runner rejected execution and the compiled Original client omitted the fail-simulation control. |
| Known limits | Turbopack dev still reports the shared `StorefrontFrame` hydration warning on some reduced-motion navigation. Local production browser startup stopped at `MEMORA_ACCOUNT_ORIGIN` validation. The unavailable screenshot shows the actual exhausted-attempt fallback in development. Live generation, calibrated fit, verified custom catalog compatibility, technical assessment, quote and purchase remain gated. |

The local handoff `coverage/mf01-m4a2r-screenbook/MEMORA-Studio-Screenbook-Captures.zip` contains the captures, a gallery and the verified image manifest. This revision awaits visual acceptance before M4B.1.

### M4A.2-R verification

The worktree started clean at `c7aba872`. The official sibling `mainflows/LATEST` and a companion ruler HTML file were unavailable. The checked-in amendment governed the business rules and Git history supplied the visual reference. The changed source is limited to the Original workspace, its workbench and CSS, and the creative state, guide and session modules. The existing ruler and catalog/Preset files remain shared.

| Changed source | Responsibility |
| --- | --- |
| `original-design-workspace.tsx` | Guide and revision transitions, private reference removal, prompt confirmation, owner-scoped recovery and concept saving. |
| `private-shape-workbench.tsx` and `ivory-creation.module.css` | Responsive editorial composition, five stages, explicit preference actions, central 3D preview and context-specific feedback. |
| `shape-guide.ts`, `original-shape-session.ts` and `atelier-creative-state.ts` | Local shape cues, confirmation context, legacy-compatible personalization and reference removal. Older unbound confirmations require reconfirmation. |
| `original-shape-session.test.mjs` | Regression coverage for guidance, references, parent binding, legacy intentions and the existing ledger. |

| Check | Actual evidence |
| --- | --- |
| Repository suite | `npm.cmd test` with `NODE_OPTIONS=--experimental-strip-types`. 651 passed. |
| Original browser | Five scenario groups passed in Edge with synthetic identity and zero API writes. Confirmed English/Vietnamese guidance, exact prompt edit and reference removal, first-model selection, retry/cancel/interruption and double-activation protection, fourth-attempt blocking, and owner isolation. |
| Ruler and preview | Verified all five stages, neutral appearance before explicit choice, an unchanged mounted canvas across stages, placement rejection and paired stones, independent personalization, saved review reload, and revision A → B → A. Captured 1920×1080, 1440×900, 1024×768, 820×1180, 390×844, 320×568 and 780×360 without horizontal page overflow. |
| Placement recovery | Edge touch emulation at 390 px verified that leaving Gemstones cancels placement mode. A deliberately stale anchor stayed recorded, moved back onto the model with the same ID, and could be removed. |
| Preset smoke | PDP estimate, catalog stone/slot selection and direct buy eligibility, FP and SW Signature Atelier, Preset handoff and guarded Checkout entry passed. Estimate and identity responses were synthetic. |
| Shared hydration | Repeated reduced-motion navigation again logged the known Turbopack `StorefrontFrame` hydration mismatch. React recovered and scenarios completed. A storefront-wide change would exceed this phase. |

Before captures are in `coverage/mf01-m4a2`. After captures, browser result JSON and logs are in `coverage/mf01-m4a2-r`. The mobile run used emulation. A native software keyboard and authoritative production transactions were outside that test.

### Earlier M4A.2 delivery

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

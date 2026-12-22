# Original Studio · Floating Dialogue

The written brief governed the first implementation. The visual pass then compared the supplied `MEMORA_Floating_Dialogue.html` with the running Original Studio at `localhost:5176`. The HTML's inspection controls and scripted responses stay in the reference.

## Implementation

| File | Responsibility |
| --- | --- |
| `components/shop/designer/studio-shape-dialogue.tsx` | Presents the Shape dialogue header, brief summary, current message, earlier notes and active design question. Adapts the local shape guide into a typed question with editable option values. Uses paired Web Animations transforms and keeps the composer mounted across the initial send. |
| `components/shop/designer/studio-shape-dialogue.module.css` | Defines portrait and desktop dialogue spacing, ivory and navy surfaces, the dock and reduced-motion presentation. |
| `components/shop/designer/atelier-conversation.tsx` | Opts Original into floating presentation. Reuses file validation, local media storage, preview/removal, the existing message commit and asynchronous submission guard. Preset retains its existing controls and submit path. |
| `components/shop/designer/original-design-workspace.tsx` | Maps readiness to Review shape prompt and keeps the exact approval, attempt, revision and recovery rules. Reuses the existing media and exposes preferences progressively in review. |
| `components/shop/designer/ivory-creation.module.css` | Centers dialogue and first prompt review within the space beside the ruler. |
| `components/shop/designer/editorial/studio-navigation.tsx` | Supports the Original Shape Design compact mobile labels while retaining full accessible names and the shared progress state. |
| `lib/catalog/shape-guide.ts` | Distinguishes a generic fish from a chosen motif so that naming a fish can inform the next shape question. A customer can also keep the motif open. |

The dialogue uses the local guide and stored customer messages. Earlier ideas display the submitted customer messages, with interactive options exclusive to the current question. The first completed exchange offers **Review shape prompt**. A ready refinement still opens prompt review with the selected GLB in view. Changing an earlier idea explicitly reopens its later dialogue turns and invalidates approval. References from those later turns return to the composer, and selected revisions stay available.

## API mapping and remaining dependencies

| Operation | Existing source or route |
| --- | --- |
| Clarification and options | `localShapeGuide.guide(creative, exploratory, refinement)`. The adapter maps the current question, readiness and approved reference availability into view data. The Send action still commits through `recordAtelierMessage` and the owner-scoped device draft. |
| Reference preparation | `storeAtelierReference` and `readAtelierReference` use the existing device storage. The preview dialog reads the actual local file. |
| Availability | `GET /api/studio/generation/{designId}/availability` and existing local reference checks in the Meshy demo. |
| Generate and reconcile | The existing `POST /api/studio/generation/{designId}/{attemptId}` receives the approved job through the existing client. The documented reference path uses the approved image payload. Status uses GET for the same attempt, and artifact retrieval uses GET with `?artifact=1`. The fixture path uses its existing local provider and GLB route. |
| Select and configure | `selectOriginalShape` keeps explicit selection and the existing revision-scoped configuration. |

A live clarification service, production-owned generation accounting and the Jeweler/Manager approval and quotation lifecycle remain under their existing contracts. The verified browser flows used authorized local fixture inputs and made zero live generation calls.

## Browser evidence

- The follow-up began at the real Studio gateway on port 5176 and followed the Original Design portal to the new route. Capture pairs distinguish the previous live UI, HTML reference and updated UI. [Before](../../coverage/mf01-floating-reference/app-before-guide-1440.png) · [HTML reference](../../coverage/mf01-floating-reference/reference-guide-1440.png) · [Updated dialogue](../../coverage/mf01-floating-reference/app-guide-1440.png) · [Updated mobile](../../coverage/mf01-floating-reference/app-guide-390.png) · [Updated review](../../coverage/mf01-floating-reference/app-review-1440.png) · [Live route checks](../../coverage/mf01-floating-reference/route-after.json)

- [Entry at 1366 px](../../coverage/mf01-floating-dialogue/entry-1366.png), [entry at 1920 px](../../coverage/mf01-floating-dialogue/entry-1920.png), [dialogue at 1366 px](../../coverage/mf01-floating-dialogue/dialogue-1366.png), [prompt review](../../coverage/mf01-floating-dialogue/review-1366.png), [mobile dialogue](../../coverage/mf01-floating-dialogue/dialogue-390.png) and [mobile attachments](../../coverage/mf01-floating-dialogue/attachments-390.png).
- Edge checked six viewport sizes from 1920×1080 to 320×568, including the 1366×768 desktop layout. It verified the original input instance, 490 ms composer and 520 ms message transforms, reduced motion, keyboard input and IME, option editing before Send, reference preview and removal, review persistence, prompt approval invalidation, a failed fixture attempt and explicit selection before configuring a successful GLB. [Browser results](../../coverage/mf01-floating-dialogue/results.json)
- A separate mobile pass verified the guide entry, focus from Other idea, a long Vietnamese prompt, duplicate submit protection, unsent draft recovery after reload and focused composer visibility in a simulated short viewport. [Mobile edge cases](../../coverage/mf01-floating-dialogue/edge-cases.json)
- Read-only browser checks verified the existing Preset Configure and Customize tabs and the original Save idea composer. [Preset regression](../../coverage/mf01-floating-dialogue/preset-regression.json)
- Focused ESLint, TypeScript and the production Webpack build passed. The suite passed 668 checks using Node's `--experimental-strip-types` flag on the local Node 22 runtime. The plain package script on this runtime cannot import the TypeScript test dependencies without the flag. An intermittent existing `RouteReveal` hydration issue occurred during development before the browser recovered and completed the tested flow.

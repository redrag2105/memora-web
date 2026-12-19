# Luminous Atelier · Phase 02A

Baseline `4605b57` on `dev`. Preset Refinement and Create from Scratch retain distinct routes and draft scopes. The workspace tool strip sits below the ring identity and switching controls. Both tools share a single canvas and a responsive 57:43 desktop layout. Mobile uses ordinary document scrolling.

## What changed

| Area | Implementation |
| --- | --- |
| Navigation | `atelier-shell.tsx` owns the tool strip and the new-design confirmation. The preset workspace owns active ring and focus routing. The original workspace retains its independent design identity. |
| Configure | `public-ring-estimate.tsx` retains a single catalog controller per ring, a shared PDP material palette and size wheel, progressive gemstone and engraving controls, and a separate Digital Memory section when eligible. Original Configure uses the shared swatches and accessible visual options to record preferences. |
| Customize | `atelier-conversation.tsx` has one composer, an optional Something else intent, compact starter disclosure after the first saved note, engraving placement choices and contextual links back to available catalog size and gemstone controls. |
| References | `atelier-creative.tsx` retains the locked gallery and provides toggleable inspiration. `atelier-attachments.tsx` presents removable draft references and read-only historical ones. Selecting inspiration never rewrites the prompt or changes workspace tools. |
| State and recovery | `atelier-creative-state.ts` snapshots the selected attachment IDs, inspiration IDs and available locked reference URLs per message. A customer can save an image-only reference note. An explicit action adds a text requirement to the brief. The original draft writer updates the saved snapshot only on storage success and skips untouched drafts. |
| Action hierarchy | The catalog estimate and acquisition actions live next to Review. Saved exploration notes permit reviewing and explicitly buying the catalog configuration. An accepted custom requirement changes the action to custom brief review and removes the catalog purchase CTA. An untouched Original Design has no price or quotation card. |

The old native placement dropdown, original preference dropdowns, duplicate original Save draft button, permanent starter grid for active conversations, and prompt-appending inspiration behavior were replaced. The PDP configurator, authoritative estimate requests, owner checks, receipt bindings, existing checkout flows and saved care entitlements remain in use.

Source changes also cover `atelier-choices.tsx`, `original-design-workspace.tsx`, `published-ring-designer.tsx`, `panels/published-options.tsx` and `editorial/studio-review.tsx`. Recovery and tests are in `lib/catalog/original-design-draft.ts` and `lib/atelier-creative-state.test.mjs`. This handoff and `CURRENT_STATE.md` record the phase.

## Compatibility and scope

- New per-message reference fields and the `other` intent are additive to the existing recovery schema. Phase 02 messages remain readable. With historic draft-level images, the original message-to-image association cannot be reconstructed reliably, so the recovered image tray retains those files and earlier messages are left intact.
- Images stay in browser IndexedDB under the owner scope. Reference IDs move from the composer to the accepted message. Composer failures preserve text and references. Sent-only context has no removal control in the composer. Existing seven-day browser retention applies.
- An ordinary note saves customer input locally. Accepted requirements are customer-authored. Production guided conversation, remote attachments, generated geometry, manufacturing checks and custom quotation require their own authorized contracts.

## Verification

- Edge at 1920, 1440, 1280, 768, 390 and 320 px, with reduced motion. Measured composer bounds and page width. Inspected the rendered porcelain workspace, navy viewer and Vietnamese note text. [Preset desktop](../../coverage/atelier-02a/preset-1440.png) · [Preset mobile](../../coverage/atelier-02a/preset-390.png) · [Configure desktop](../../coverage/atelier-02a/preset-configure-1440.png) · [Custom review](../../coverage/atelier-02a/preset-custom-review.png)
- Checked inherited size, navigation by arrow key, On Hand surviving tab changes, contextual field focus, intent changes, available and custom sizes, message-bound attachments, catalog confirmation and the separate custom review. Account and quote responses use fixtures. The browser draws the published model using a local GLB copy. [Preset checks](../../coverage/atelier-02a/preset-results.json)
- Verified Original Design can toggle and combine references while leaving the prompt and active tool unchanged. A references-only note survived reload. A saved preference survived reload. An injected storage failure left the composer text in place and showed a recovery message. [Original Customize](../../coverage/atelier-02a/original-inspiration-390.png) · [Original Configure](../../coverage/atelier-02a/original-configure-390.png) · [Original checks](../../coverage/atelier-02a/original-results.json)
- With isolated catalog snapshots, verified a second preset has its own locked references and its own note history. Images stayed with their original ring. A failed QA send retained text and the pending image. Digital Memory appeared only for an eligible package. [Two-ring checks](../../coverage/atelier-02a/rings.json)
- In Original Design, starting a new design created a distinct URL. Browser Back restored the saved text, and Forward reopened the exact same new design. The preset start-new confirmation opened an independent original design. [Browser history checks](../../coverage/atelier-02a/history-results.json)
- An estimate fixture returned HTTP 504 after a size change. Retry produced the correct estimate, an older delayed quote could not override a newer size, and the composer text survived both operations. [Quote checks](../../coverage/atelier-02a/quote.json)
- A synthetic composition event confirmed Enter did not submit Vietnamese input mid-composition. The test used browser emulation. Physical mobile keyboard and IME behavior, live payment, and live account/cart mutations remain outside this evidence.
- All 611 unit tests passed. The seven focused creative-state tests were rerun after adding locked-reference snapshots. Final TypeScript and focused ESLint exited zero. The production Webpack build generated all 106 static pages and completed postbuild. [Unit suite](../../coverage/atelier-02a/tests.log) · [Focused creative-state tests](../../coverage/atelier-02a/focused.log) · [TypeScript](../../coverage/atelier-02a/typecheck.log) · [Focused ESLint](../../coverage/atelier-02a/lint.log) · [Webpack build](../../coverage/atelier-02a/build.log)

The evidence directory is local and Git-ignored.

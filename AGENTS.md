# Memora web: session entry point

Read `docs/CURRENT_STATE.md` first. Read `docs/DECISIONS.md` only when the task touches product rules. These small files are the handoff; do not reread entire conversations or all flow documents by default.

## Working rules

- Scope is this repository unless the user explicitly names another project.
- Brand: Memora. The local checkout is `memora-web`. Preserve existing uncommitted work.
- Keep catalog, Studio and Cart open to guests. Before Create Order, any Fingerprint or SoundWave item requires a signed-in customer. All-NONE can proceed as a guest after email verification.
- Integrate released APIs into the approved feature pages and URLs. Use the same API-backed customer pages in every environment. Keep application fixtures in tests and keep unfinished actions out of the live record path.
- Use `../memora-portal/docs/new-flow/` for the current main flows. `docs/DECISIONS.md` records customer web decisions and local implementation details. `docs/new-flows/` is historical.
- Inspect only the relevant files. Use targeted `rg` searches and bounded reads, not a repository dump.
- Give brief progress updates. Avoid repeated approvals, restating plans, and running the same successful checks twice.
- Use `apply_patch` for edits. No automatic commits or unrelated cleanup.
- Add tests for meaningful data/validation changes. Layout/copy edits need targeted checks, not source-text snapshot tests.
- Run focused lint and TypeScript for code changes; run `npm test` for domain changes. Use one production build when the change warrants it.
- At task end update CURRENT_STATE: completed work, remaining work, verification, and blockers. Keep it under roughly 150 lines. Never store credentials or actual contact/biometric data in notes.

## Immediate UI feedback

- Use the storefront's shared pointer cursor for enabled buttons, links, disclosure controls and choice controls. Reserve the space for inline feedback and use the same geometry for asynchronous sections and their loading states.
- Every enabled control gives visible feedback on activation, including keyboard activation. Start navigation, open the dialog or panel shell, update the selection, or show the action's pending state immediately. Start requests and decorative transitions in parallel with that feedback.
- Show ready content directly, including static headings, breadcrumb labels, Back links, and known controls. While data is pending, render the destination or dialog shell with a skeleton only in the area awaiting data. Match the real layout at each breakpoint so existing content stays visible and the page does not jump when data arrives. Reuse [the shared skeleton](components/ui/skeleton.tsx), including its reduced-motion behavior.
- During navigation, render known imagery and backgrounds with the loading shell. Animate the shell once, then crossfade the loading region into the data without replaying the entrance for the static content. Use an action-shaped skeleton when the destination or action itself is pending. Reset new routes to the top and preserve explicit anchors and browser history restoration.
- Use the shared silver skeleton palette and its inverse tone on dark surfaces. Leave the current page visible while Home loads. For the two animated Browse Rings links, keep the landing page visible until the cover fills the viewport, then open Collection. Fade the cover after Collection or its skeleton renders.
- Use [StorefrontLink](components/ui/storefront-link.tsx) for customer links between pages. It uses Next Link for prefetching and the Next router for navigation, with the destination skeleton available in the current page before the route finishes loading. For saves and submissions, show a pending button or status immediately. Confirm success when the operation finishes and provide an error and a recovery action when available.
- Before shipping a new or changed async interaction, check it with a deliberately delayed response. Verify that the first action visibly responds before data arrives, the skeleton fits the actual layout, and the final content or error replaces it without a blank screen.
- Recover renewable sessions and refresh derived status automatically in the active view. Preserve unsaved edits, keep polling bounded, and never blindly replay a write. Offer sign-in or PIN only when credentials really need user action. Keep the manual payment-status check as a fallback.

## Browser checks for UI changes

- Render the actual changed component on desktop and at 390 px. Check 320 px when text wraps or an icon shares a control with text. Use production copy or API-shaped data with Vietnamese stacked accents and `₫`. Check the actual rendered fonts in DevTools when touching typography or adding dynamic labels. Confirm the typeface covers accents at the weights the UI uses and inspect the result after fonts load.
- For a button inside an input, search field or composer, check empty, focused, enabled, disabled and multi-line states when supported. Compare the visible insets and button position between states. Use keyboard and pointer to verify the action, including Enter and Shift+Enter when assigned. Take a screenshot of the changed control at its real size and inspect it before reporting the fix.

## Commands

`npm run dev` (http://localhost:5176), `npx tsc --noEmit`, `npm test`, `npx eslint <changed files>`, `npm run build -- --webpack`.

Repository-wide lint has existing errors in legacy 3D/util files; don't silently claim it passes or fix unrelated errors.

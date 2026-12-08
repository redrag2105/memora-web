# Memora web: session entry point

Read `docs/CURRENT_STATE.md` first. Read `docs/DECISIONS.md` only when the task touches product rules. These small files are the handoff; do not reread entire conversations or all flow documents by default.

## Working rules

- Scope is this repository unless the user explicitly names another project.
- Brand: Memora. Folder remains `bioring-web`. Preserve existing uncommitted work.
- Keep catalog, Studio and Cart open to guests. Before Create Order, any Fingerprint or SoundWave item requires a signed-in customer. All-NONE can proceed as a guest after email verification.
- Integrate released APIs into the approved feature pages and URLs. Use the same API-backed customer pages in every environment. Keep application fixtures in tests and keep unfinished actions out of the live record path.
- Use `../bioring-web-portal/docs/new-flow/` for the current main flows. `docs/DECISIONS.md` records customer web decisions and local implementation details. `docs/new-flows/` is historical.
- Inspect only the relevant files. Use targeted `rg` searches and bounded reads, not a repository dump.
- Give brief progress updates. Avoid repeated approvals, restating plans, and running the same successful checks twice.
- Use `apply_patch` for edits. No automatic commits or unrelated cleanup.
- Add tests for meaningful data/validation changes. Layout/copy edits need targeted checks, not source-text snapshot tests.
- Run focused lint and TypeScript for code changes; run `npm test` for domain changes. Use one production build when the change warrants it.
- At task end update CURRENT_STATE: completed work, remaining work, verification, and blockers. Keep it under roughly 150 lines. Never store credentials or actual contact/biometric data in notes.

## Commands

`npm run dev` (http://localhost:5176), `npx tsc --noEmit`, `npm test`, `npx eslint <changed files>`, `npm run build -- --webpack`.

Repository-wide lint has existing errors in legacy 3D/util files; don't silently claim it passes or fix unrelated errors.

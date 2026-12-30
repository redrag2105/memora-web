# Original Studio — shape dialogue through 3D

## Material and Design brief

The Studio brief uses the Orders specification dialog's split between visual context and details. It labels the Studio sketch as an illustration and keeps submitted references tied to each study. Material displays circular samples, with a solid ring for the selected metal and a dashed ring for a temporary Catalog preview. Selecting a Custom sample still records a preference for jeweler review.

The vertical view switcher uses the existing calibration gates. Surface editing can still suspend fitting. Material and the brief use the existing Studio motion and appearance settings.

Implementation files under `components/shop/designer/` are `artisan-options.tsx`, `ivory-creation.module.css`, `original-design-workspace.tsx`, and `private-shape-workbench.tsx`.

Edge and Playwright replayed the real local Original Studio route with a synthetic account and generated fixture at 1920, 1534, 390 and 320 px. The replay opened the Design brief and exercised 3D, On Hand and On Model on Material in both themes. The Material selection reached Gemstones with the vertical switcher present. The QA gallery includes 32 new captures, all decoded by the browser. Live provider generation and other configuration steps were outside this replay.

Scope ends at the Material handoff. Checked against dev at 17ccc91 with local changes retained. The local origin/dev reference was one commit ahead with no designer changes. No merge or deployment.

## 01 · Prompt and dialogue — PASS in dev

Open a fresh signed-in original draft at `/design/new/<uuid>`. Insert example fills only an empty draft. Help me choose a shape uses the existing guide. Save brief without 3D opens the manual flow. Sending still goes through the existing composer.

With “A ring inspired by the ocean”, choose Wraparound and send. The existing local guide owns required clarification and readiness. Optional suggestions use the same shape vocabulary and send path. Send Rounded, Low profile and Tapered to reproduce the complete example. Customers can review earlier when ready. A selected, unsent answer stays editable. Photo reconstruction and refinement do not get the extra text questions.

The brief sits on the right wall on wide screens and opens above the dialogue on phones. Checked at 320, 390, 1000, 1366, 1534 and 1920 CSS pixels with no horizontal page overflow or composer/brief overlap in the tested dialogue. Short desktop repro at 1000 × 670.

## 02 · Review and waiting — PASS with local fixtures

Review the editable shape description and check the original inspiration and chosen form in the brief. Confirmation uses the existing generation guard. The local sample transition reached the pending state and a successful fixture GLB. No real provider call or new server contract. The generation availability policy remains unchanged.

## 03 · Fitting and selection — PASS with local fixtures

Used Playwright with a synthetic member and isolated draft storage. Captured 3D, On Hand, On Model and return to 3D for a calibrated band. The version dialog shows the submitted text and reference IDs resolved against available attachments. It does not substitute the newest conversation for an older study. Tested refinement, return and Use this shape through the Material handoff. The renderer, calibration, entitlement and configuration logic remain in place. Uncalibrated models retain the existing restrictions.

## Verification boundaries

The Vietnamese koi example preserved wraparound and deferred rose gold and emerald. Verified adding a local WebP attachment and opening the design brief, returning from refinement and reaching Material. The isolated production build used matching lockfiles, local font responses and synthetic runtime configuration. The browser replay covered prompt to review only on that build. Production disables generation and excludes sample attempts by design. No change to that policy.

Changed implementation files under `components/shop/designer/` include `original-design-workspace.tsx`, `studio-shape-dialogue.tsx`, `studio-shape-dialogue.module.css`, `private-shape-workbench.tsx`, `ivory-creation.module.css` and `studio/studio-architecture.module.css`. The existing `scripts/quality/original-studio-surface.mjs` now uses the new accessible names. The complete legacy surface runner was not run.

78 focused Node tests passed with Node 22 and `--experimental-strip-types` across original shape session, preset handoff and studio suites. The regular checkout type check includes stale generated references under `.next/types` to Orders SoundWave routes. Use fresh generated types for a clean build. UI evidence uses browser fixtures only. Live provider generation, hardware-specific GPU behavior and end-to-end account persistence were not verified.

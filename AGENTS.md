# Memora customer web

Start with [the current handoff](docs/CURRENT_STATE.md). Renaissance work follows the [creative direction](docs/redesign/ART_DIRECTION.md), [motion system](docs/redesign/MOTION_SYSTEM.md), [route inventory](docs/redesign/ROUTE_INVENTORY.md) and [skill routing](docs/skills/ROUTING.md). Check HEAD, the active branch and the worktree before edits. Preserve user work and follow the branch specified for the task. Use `apply_patch` for source edits. Commits, pushes, merges and production deployment require explicit authorization.

## Product and data

- Read [product decisions](docs/DECISIONS.md) and the current [Portal main flows](../memora-portal/docs/new-flow/) before changing domain behavior. The local `docs/new-flows/` copy is historical.
- Keep catalog, Studio and Cart available to guests. Creating an order with any Fingerprint or SoundWave item requires a signed-in customer. All-NONE guest checkout requires verified email. Preserve guest-cart transfer, independent guest ownership and verified order access.
- Retain server authorization, exact revision and receipt binding, consent, privacy, and the deployed Gateway contracts. Manager approval and production authorization stay with their established actors. Present success after the matching authoritative response. Preserve existing records and handle uncertain writes through a readback.
- Keep synthetic data in isolated QA or clearly identified showcase examples. Use authorized synthetic inputs for protected QA. Keep credentials, customer records and biometric data out of project notes, public assets, fixtures and external tools.

## Design and interaction

- Luminous Identity centers the jewelry and the transformation from personal trace to material. Layout, typography, media and motion can be rebuilt within the visual and product rules in the brief. Keep functional layouts clear in forms, checkout and Studio. Use the new semantic tokens as a surface migrates.
- Render useful content immediately. Use the shared motion tokens and the route-based scroll policy. The storefront owns one Lenis instance and one ticker subscription for eligible wheel scrolling. Touch, precision and transactional surfaces keep native scrolling. Keep gestures local to the control or canvas that needs them and release scroll locks on dismissal and route exit.
- Give movement a purpose. Scope timelines and clear their listeners, observers and animations on teardown. Maintain visible focus, semantic controls and reduced-motion layouts with the same content and genuine scroll length. Preserve deep links, anchors, browser history, keyboard access and business state.
- Preserve the signature storefront navbar motion approved at `2f0a77d`. Changes to its CustomEase curves, timing, stagger or reverse speed require visual approval. Use the recorded comparison in [Motion System](docs/redesign/MOTION_SYSTEM.md).
- Give pointer and keyboard activation immediate feedback. Render known destination or panel content while data loads. Match localized skeleton geometry to the ready state. Reserve room for errors and recovery. Keep session recovery and polling bounded, retain unsaved edits, and verify delayed responses without replaying writes.

## Verification

- Render changed routes in a real browser at desktop and 390 px, plus 320 px for tight controls and wrap-sensitive copy. Check real glyphs with Vietnamese stacked accents and `₫`. Inspect screenshots, check focus and input states, and verify reduced motion, slow data and Back/Forward when applicable.
- Run focused ESLint and TypeScript for code edits. Use `npm.cmd test` for domain changes, and a Webpack production build when warranted. Record verification with the environment and data source. Repo-wide lint has existing legacy findings.
- Apply relevant installed motion and design skills. Verify interruption, stop and reverse, keyboard and touch, and reduced motion against rendered desktop and mobile pages. For new scroll choreography, capture intermediate frames or recordings and check trigger/resource cleanup across navigation.
- Update [the current handoff](docs/CURRENT_STATE.md) and milestone QA with evidence, remaining work and blockers.

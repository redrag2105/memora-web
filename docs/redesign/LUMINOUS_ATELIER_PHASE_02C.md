# Luminous Sculptural · Phase 02C

Baseline `967fcfd` on `dev`. The visible creation paths are **Preset Design** and **Original Design**. The existing route, catalog, quote, and draft contracts remain in effect.

| Owner | Design decision |
| --- | --- |
| `button.tsx` and `ActionMedallion` | Shared porcelain, navy creative, and inverse capsules for discovery. A round medallion carries the arrow or pencil. Studio actions use an understated navy surface. Purchase progression retains the Ruby variant. |
| `FirstEncounter` and `Cabinet` | The Hero and Collections use **Design an original ring**. The Hero keeps the existing photograph and curtain hooks. The Cabinet places a compact invitation after the exhibits with **Begin with your imagination, not an existing design.** |
| `AtelierEntry` and `PresetStudioEntry` | The gateway pairs a real catalog Signet with a labeled inspiration study. **Personalize a preset** opens Collections. **Create an original ring** uses the existing `/design/new` route. The PDP **Make it truly yours** action carries its preset configuration into Studio. |
| `AtelierEntry`, `AtelierContext` and `AtelierConversation` | Draft rows use an abstract document icon when no thumbnail exists. They show the stored title or **Untitled original design**, with the origin, draft state, and Resume link. Studio groups Configure and Customize next to the product context on wide screens. The palette uses labeled icon wells, and the catalog references stay expandable and locked. |
| `PublishedGemstonePanel` and `StudioProductStage` | A single position uses the gemstone heading and existing native swatches. Multiple positions retain their settings and selection summaries. The viewer groups 3D, On Hand and On Model, with separate circular utilities. |

The built-in ImageGen tool supplied the original-design inspiration photograph. The workspace asset is [original-sketch.webp](../../public/showcase/atelier/original-sketch.webp). Its prompt used a top-down still life of ivory drafting papers, graphite jewelry profile studies, brass compass, pencil, and a short raw gold wire on Midnight Navy cloth, composed for a round crop. The photograph is labeled as inspiration.

## Rendering decisions

The live Atelier stage uses the PDP finish palette and the existing physical material path. A narrower edge reflector, wider main reflector and weaker lower fill give the ring more definition. The camera keeps its existing bounding-sphere fit and zoom limits. Tone mapping, metalness, roughness, asset geometry, material slots, certified stone bindings and fitting projection remain owned by the existing renderers. The Atelier reflection settings apply only to the live view. Catalog and fitted-photo snapshots keep their established lighting.

## Before and after

Before captures combine fresh screenshots from `967fcfd` for the workspace and matching Phase 02B browser captures for the public entry points. After captures use Edge with reduced motion. Product Detail and Studio use published catalog records and a local copy of the published GLB. The browser harness supplies isolated signed-in and quote responses where required. [Desktop comparison sheet](../../coverage/atelier-02c/desktop-comparison.webp)

| Surface | Before | After |
| --- | --- | --- |
| Landing, desktop | [1440 px](../../coverage/atelier-02c/before/hero-1440.png) | [1440 px](../../coverage/atelier-02c/after/hero-1440.png) |
| Landing, mobile | [320 px](../../coverage/atelier-02c/before/hero-320.png) | [320 px](../../coverage/atelier-02c/after/hero-320.png) |
| Collection invitation | [Desktop](../../coverage/atelier-02c/before/cabinet-1440.png) | [Desktop](../../coverage/atelier-02c/after/cabinet-1440.png) · [Mobile](../../coverage/atelier-02c/after/cabinet-390.png) |
| Studio gateway | [Desktop](../../coverage/atelier-02c/before/entry-1440.png) · [Mobile](../../coverage/atelier-02c/before/entry-390.png) | [Desktop](../../coverage/atelier-02c/after/entry-1440.png) · [Mobile](../../coverage/atelier-02c/after/entry-390.png) |
| Original workspace and saved drafts | [Workspace](../../coverage/atelier-02c/before/original-1440.png) · [Drafts](../../coverage/atelier-02c/before/saved-1440.png) | [Workspace](../../coverage/atelier-02c/after/original-1440.png) · [Drafts](../../coverage/atelier-02c/after/saved-1440.png) |
| Configure, 3D and ring controls | [Baseline](../../coverage/atelier-02c/before/configure-1440.png) | [Configure](../../coverage/atelier-02c/after/configure-1440.png) · [Ring picker](../../coverage/atelier-02c/after/add-ring-1440.png) |
| Customize | [Desktop](../../coverage/atelier-02c/before/customize-1440.png) · [Mobile](../../coverage/atelier-02c/before/customize-390.png) | [Desktop](../../coverage/atelier-02c/after/customize-1440.png) · [Mobile](../../coverage/atelier-02c/after/customize-390.png) · [320 px](../../coverage/atelier-02c/after/customize-320.png) |
| Gemstone selection | [Baseline](../../coverage/atelier-02c/before/gemstone-1440.png) | [After](../../coverage/atelier-02c/after/gemstone-1440.png) |
| On Hand and On Model | [On Hand](../../coverage/atelier-02c/before/hand-1440.png) · [On Model](../../coverage/atelier-02c/before/model-1440.png) | [On Hand](../../coverage/atelier-02c/after/hand-1440.png) · [On Model](../../coverage/atelier-02c/after/model-1440.png) |

## Verification

- Edge rendered Landing and Studio Entry at 1920 × 1080, 1440 × 900, 1280 × 800, 1024 × 768, and 430, 390, and 320 px mobile widths. The Hero CTAs and Discover link were fully within the 320 × 640 viewport. Cabinet loaded all three published exhibits during the final comparison. [Hero checks](../../coverage/atelier-02c/after/checks-hero.json) · [Gateway checks](../../coverage/atelier-02c/after/checks-gateway.json)
- Studio rendered its actual Bar geometry and both fitting photographs. Keyboard input switched workspace tabs and selected a gemstone in the second setting. The pairing picker added a second published ring and Studio switched back to Ring 1. In a 390 px touch simulation the tools and ring picker responded to taps, and Escape restored the picker trigger. [Workspace checks](../../coverage/atelier-02c/after/checks-workspace.json) · [Touch and account handoff](../../coverage/atelier-02c/after/touch-handoff.json)
- The Original Design gateway carried an independent ID into sign-in for a signed-out customer. A separate signed-in fixture resumed that exact ID. A locally saved brief reopened with its note intact. [Gateway checks](../../coverage/atelier-02c/after/checks-gateway.json)
- **Make it truly yours** opened Studio with the selected product and metal variant. The Studio menu showed **Start an original design**. Adding a creative request to the brief retained the catalog estimate for reference, hid catalog purchase progression, and made no cart write. [PDP screenshot](../../coverage/atelier-02c/after/product-detail-1440.png) · [Browser results](../../coverage/atelier-02c/after/pdp-copy.json)
- The automated suite passed 611 tests. Focused ESLint and TypeScript passed. The Webpack production build generated all 106 pages and completed postbuild. [Unit logs](../../coverage/atelier-02c/unit.log) · [ESLint](../../coverage/atelier-02c/lint.log) · [TypeScript](../../coverage/atelier-02c/typecheck.log) · [Build](../../coverage/atelier-02c/build.log)

Additional screenshots and test outputs are stored in the local Git-ignored `coverage/atelier-02c` directory. This phase is ready for visual review. Production AI generation, live account login, payment and a physical-device fitting session were outside this browser run.

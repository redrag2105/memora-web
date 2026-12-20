# MF01 M3.1 · Interactive engraving demo

Implemented on `dev` from `b88b28e`. Open the ordinary published-ring URL in Next dev to see the selector. **Make it truly yours** opens the actual Preset Studio with the same configuration. **Back to product** returns to the PDP. **Use published options** switches to the single-package control. Reloading discards the tab's demo data.

## 3D restoration

The PDP media component received metal and gemstones but no engraving intent, sample or anchor. Its model type dropped the anchor and original preview dialog fetched artwork only on open. Preset Studio still had the pipeline introduced in commit `0fabcdb55a79951184f40acd22c362ac21c56b33`, with the shared recessed relief renderer and subsequent strict anchor validation.

Both screens resolve the active service and style through `useEngravingPreview`, which uses the existing catalog cache and public engraving-example APIs. The validated SVG and the anchor from `readPublicRingModel` reach `StudioRingCanvas`. The renderer verifies the authored mesh, template, UVs and placement before applying the texture. Each service has its own **Set up** editor. Saving a Fingerprint or SoundWave sample shows it on the verified 3D surface and keeps the other services selected. Photo, fitted-hand and fitted-model layers use their existing media paths.

Switching styles changes the artwork only. Existing requests are keyed to the service and chosen style, and the shared renderer aborts a superseded render and clears outdated artwork. Invalid or missing anchors surface as unavailable. The thumb images never use the engraving texture.

## Behavior

| Surface | Demo behavior |
| --- | --- |
| Selection | Three independently selected services. No engraving explicitly clears them after confirmation. The three-zone fixture supports all eight combinations. The single-service fixture exposes incompatible combinations without dropping selections. Both services get actionable feedback when they share a zone. |
| Fingerprint | An existing public sample appears immediately. The editor lets customers choose a sample frame and intended zone. The status calls out in-store capture after deposit. Only the illustrative layout is kept. |
| SoundWave | Local file input and the existing recorder hook feed the same browser waveform pipeline. Recording playback uses a temporary Blob URL. The sample stays visible when deferred, and the source remains pending until the protected post-deposit flow. |
| Text | The shared validator checks grapheme count and fixture glyph coverage. Font, zone and text update the draft preview. Confirm applies it to the ring. Cancel or Escape restores the last committed preview. |
| Combined review | Shows each service, zone, artwork and preparation state. One optional Digital Memory and WebAR benefit follows the existing discovery UI. |
| Editor controls | Sample style, font and zone use the shared keyboard-accessible dropdown. Lists use a brief opacity and position transition with reduced-motion support. |
| Published purchase | No engraving and one published Fingerprint or deferred SoundWave at the default layout use the existing PDP estimate and account requirements. Studio returns to the published PDP ticket for the live purchase. |
| Simulated purchase | Text, multiple services, demo-only placement and early audio use separate simulated amounts and actions. They reach the existing Lunar ticket presentation when that campaign is visible. |

The demo keeps its data in client memory per preset in the current tab. The predeposit service does not use order storage, persistent browser storage or private media APIs. Public fingerprint sample requests contain only the published style code. Preset handoff URLs carry the existing catalog selections and the demo flag.

## Source changes

| Components or files | Change |
| --- | --- |
| PDP and Preset Studio route entry points | Development-only opt-in for a published preset. Real checkout edits and authenticated handoff references stay on their existing routes. |
| `product-detail-page.tsx`, `public-ring-estimate.tsx`, `published-ring-designer.tsx` | Share the demo section and guard mock purchase actions inside the existing layouts. Preserve catalog selection on return. |
| `preset-configured-image.tsx`, `preset-product-media.tsx`, `studio-product-stage.tsx`, `use-engraving-preview.ts` | Restore the shared official sample pipeline, asset anchor and render status. |
| `personalization-section.tsx`, `engraving-select.tsx`, `preset-product.module.css`, `signature-demo-audio.tsx`, `published-engraving-slot.tsx` | Contextual editors, shared animated dropdown, validation, appropriate artwork, local audio and combined review. |
| `signature-demo.ts`, `signature-demo-route.ts`, `use-signature-demo.ts` | Synthetic capabilities, mock estimates, route flag and memory store. |
| `mf01-configuration.ts`, `signature-demo.test.mjs` | Reuse the target zone validator and verify the demo rules and environment gate. |

## Verification

- Edge applied Natural, Circle, Heart and Rounded square on the published Signet 3D model. Style changes kept the same canvas and issued no additional GLB or estimate requests. The Bar 3D model rendered Classic, Hairline and Continuous wave, showed the normal account gate with deferred audio, and removed the texture on deselection.
- Desktop and mobile Edge verified the individual **Set up** actions and the absence of inline sample controls. Keyboard navigation and Escape worked inside the dropdown, and reduced-motion mode removed its animation. Selections and the chosen sample survived PDP → Preset Studio → PDP.
- The earlier M3.1 browser run covered all eight combinations, the fixture exclusion, invalid Text, Cancel, explicit clear, corrupt audio, WAV playback, recording with a synthetic microphone and both simulated purchase actions. It observed zero demo write requests and no persistence of the synthetic Text string. [Earlier demo checks](../../coverage/mf01-m31/browser.json)
- The public catalog and official SVG responses used the configured dev upstream. Legacy estimate responses were intercepted for testing. The run did not create a live order or initiate payment. The 631 automated tests passed.

| Width | Product Detail | Preset Studio |
| --- | --- | --- |
| 1440 px | [Personalization](../../coverage/mf01-m31/engraving-config-1440.png) · [Dropdown](../../coverage/mf01-m31/fingerprint-dropdown-1440.png) | [Dropdown](../../coverage/mf01-m31/studio-engraving-dropdown.png) |
| 390 px | [Personalization](../../coverage/mf01-m31/engraving-config-390.png) · [Dropdown](../../coverage/mf01-m31/fingerprint-dropdown-390.png) | |
| 320 px | [Personalization](../../coverage/mf01-m31/engraving-config-320.png) · [Dropdown](../../coverage/mf01-m31/fingerprint-dropdown-320.png) | |

The actual 3D previews are visible in [Signet with Natural](../../coverage/mf01-m31/fp-natural-glb.png), [Signet with Circle](../../coverage/mf01-m31/fp-circle-glb.png) and [Bar with Hairline](../../coverage/mf01-m31/sw-hairline-glb.png). These screenshots and the [Fingerprint](../../coverage/mf01-m31/setup-browser.json) and [SoundWave](../../coverage/mf01-m31/soundwave-setup-browser.json) traces are local ignored artifacts. The public collection upstream returned intermittent errors during verification. Retrying the route recovered the published preset. Microphone hardware and real data processing were outside this demo run.

## Backend blockers

- G01/G02/G03 · Verified publishable multi-zone geometry and compatibility for each actual variant, material, size and gemstone placement. Text also needs approved fonts, character coverage and final artwork rendering.
- G03/G04/G08 · Authorized predeposit SoundWave endpoints, explicit consent, private media processing and retention, revision-scoped source readback and confirmation. Fingerprint capture remains a protected post-deposit operation.
- G06/G11 · Versioned multi-service estimate, cart/checkout and receipt contracts, plus Portal, Mobile, Digital Memory and production readback against the same ring and policy.

Contract references are recorded in [M3 verification](M3_VERIFICATION.md) and the [API gap matrix](API_CONTRACT_GAPS.md).

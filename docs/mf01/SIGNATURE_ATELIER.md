# The Signature Atelier

The editor replaces the right-hand configuration on desktop. At narrow widths, a partial and expandable bottom sheet leaves room for the same ring viewport. The sheet has its own scrolling region, a safe-area footer, and a compact layout when the visual viewport shrinks while typing. A button and a handle gesture control expansion. Existing brand navigation, media modes and purchase ticket return to their normal presentation when editing ends.

## Decisions

- One editor handles Fingerprint, SoundWave and Text on Product Detail and in Preset Studio. Fingerprint and SoundWave cards display official public SVGs. The shared preview hook and existing renderer apply draft artwork on a verified model anchor. The camera eases toward the verified planar surface while retaining distance. Orbit and zoom remain available during inspection.
- The committed configuration remains the source of truth for pricing and purchase actions. The drawer holds the unsaved draft. Switching service, leaving the editor or attempting to purchase with a dirty draft opens the inline decision. Saving commits only the active engraving. Discard clears its temporary artwork and restores the prior preview. Closing returns focus to the originating button.
- Text typography and placement are labeled as a demo proof. Text, alternate placements and early local audio reuse the existing isolated capability adapter. The published 3D path continues to show one official sample on the verified anchor. [Adapter and policy gaps](API_CONTRACT_GAPS.md)
- Fingerprint capture remains in-store after deposit. For SoundWave, recording now uses the established local audio preview. Selecting **Provide audio after deposit** retains eligibility for the published checkout path where available.

## Browser evidence

- [Desktop Fingerprint](../../coverage/signature-atelier/desktop-fingerprint.png)
- [Desktop SoundWave](../../coverage/signature-atelier/desktop-soundwave.png)
- [1024 px tablet layout](../../coverage/signature-atelier/tablet-1024.png)
- [390 px partial sheet](../../coverage/signature-atelier/sheet-390-partial.png) and [expanded sheet](../../coverage/signature-atelier/sheet-390-expanded.png)
- [390 px with a simulated keyboard viewport](../../coverage/signature-atelier/sheet-390-keyboard-simulated.png)
- [320 px expanded sheet](../../coverage/signature-atelier/sheet-320-expanded.png)
- [Preset Studio](../../coverage/signature-atelier/studio-text.png)

Edge exercised the published Signet and Bar models with official sample responses and a controlled estimate. It verified the non-modal workspace, manual zoom and orbit, the same canvas across editor changes without an extra GLB fetch, draft commit and revert, guarded service switching, purchase interception, Text validation and the SoundWave timing controls. The run covered 1440, 1024, 820, 390 and 320 px and recorded zero commerce writes. [Browser results](../../coverage/signature-atelier/browser.json)

The mobile keyboard check simulated the browser visual viewport shrinking. It verified that the active Text field and the save action remained within that viewport.

With motion enabled, the Signet camera changed its view while the existing canvas and its dimensions stayed the same. A synthetic WAV decoded, played locally, displayed a waveform and saved to the simulated purchase path. [Camera screenshot](../../coverage/signature-atelier/camera-inspection.png) · [Camera and audio results](../../coverage/signature-atelier/camera-audio.json)

All 631 automated tests passed. Scoped ESLint and the production Webpack build, including TypeScript checking and all 106 generated pages, passed.

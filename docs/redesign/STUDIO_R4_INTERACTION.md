# R4 · Unified interaction and motion

## Shared primitives

- Studio gemstone size and engraving width, Studio fitting skin tone, and Keepsake photo crop use the existing Radix Slider with an opt-in Atelier appearance. They retain their existing ranges and update previews directly during drag. Snap, alignment, symmetry and letter visibility reuse Checkbox. Mutually exclusive package choices and independent engraving services retain their existing radio and checkbox semantics.
- Studio reuses the preview buttons, Tooltip, Select, Popover and editorial progress controls. The rounded viewer selector has a 190 ms sliding indicator driven by the displayed mode. Calibrated fitting images crossfade over 270 ms once ready. Keepsake tab selection uses the existing Radix Tabs with a 190 ms indicator. Select and Popover content remain portaled so the settings body does not clip them. Studio and Keepsake use thin champagne scrollbars without changing overflow ownership.
- Original and Preset settings use one cancellable 270 ms content reveal on a real step change. The scroll region, canvas, title, ruler and toolbar stay outside that reveal. Resume and editor return open at rest. The existing ruler retains its motion, and each engraving editor owns its own entry and exit.
- The main Studio action uses the existing navy variant. Cart and checkout retain their purchase variants. The header reserves room for device-draft status on wide screens. Explicit saves acknowledge the confirmed snapshot once through the standard customer toast. On wide Studio screens notifications sit in the lower left, beside the stage. Smaller Studio screens use the upper safe area.
- Floating Dialogue keeps its existing message transfer and uses the same action slot while sending or cancelling. Failed, cancelled and hidden sends release the pending animation snapshot. The reading pane follows the new message only when the reader stays near the latest message.
- Studio and Keepsake opt in to the existing Dialog and AlertDialog with 190 ms entry, 150 ms exit, and the same dimmed overlay. Destructive confirmations retain their AlertDialog semantics. The Keepsake editor waits for the close lifecycle before restoring opener focus or continuing navigation. Its pending save still flushes first and failed saves offer retry, continued editing, or leaving without the latest edits. Photo crop returns focus to its trigger.
- The Keepsake opening uses the existing envelope, flap and letter layers with a 2.65 second sequence. Skip reads the letter even while the envelope is loading. Replay and the loading-failure fallback remain available. Reduced motion reveals the readable letter directly and cancels an opening in progress when the preference changes.

Background, configuration rules, eligibility, save ownership, and the R1 scroll layout were preserved. Autosave remains silent. Explicit save feedback and actionable inline failures retain their existing receipt and validation checks.

## Manual acceptance

The fitting stage cancels superseded frame swaps and cleanup timers before paint. The Keepsake leave confirmation stays open during a retry and reports a second failure in the same dialog. If the envelope cannot initialize its opening scene, the readable letter and retry action appear together.

Source review and whitespace checks only. No tests, lint, build, browser automation or captures were run. Verify rapid view switching, slider keyboard and touch behavior, panel scroll and focus after dialogs, concurrent changes during Keepsake exit, and skip/replay with reduced motion and slow envelope assets. The isolated technical fixtures and unrelated storefront dialogs retain their existing controls and styling.

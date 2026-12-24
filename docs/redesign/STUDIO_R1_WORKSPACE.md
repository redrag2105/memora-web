# R1 · Stable Studio workspace

Original and Preset Studio share the workspace sizing rules, editorial ruler, viewer toolbar and existing StudioRingCanvas. At desktop widths the ruler is a layout column. The settings track adapts between 360 and 480 px in the desktop grid. Tablets use the horizontal ruler with a two-column workspace when space permits. Narrow and short screens use natural document scrolling.

- The desktop preview uses natural height for the identity, actions, mode selector, toolbar and feedback. The canvas takes the remaining stage height and the renderer uses the resulting aspect ratio. Material and placement updates use the existing renderer. Review and navigation retain the checks for uncommitted placements.
- The Original settings header and action footer sit outside the scrolling body. A step change starts at the top of its panel. Selection changes leave its scroll position alone. The shared scroll hook can restore the matching panel position on reload within the browser tab. The ruler distinguishes visited steps from completed, pending and attention states. The visited indication is session interaction state.
- Preset Studio keeps its Configure and Customize modes. The ruler shows the current catalog step and the panel exposes that step’s controls. On desktop the settings scroll independently and the purchase actions stay in the footer. The Design Folio is in the settings panel and the catalog estimate remains beside the preview.
- On Hand and On Model reuse the calibrated photo renderer. When a target is preparing, the displayed mode keeps its tools and the toolbar announces the pending view. A failure retains the previous preview and exposes retry. Leaving try-on retains the existing 3D camera. Calibration and placement constraints continue to gate availability.
- The pre-deposit Keepsake dialog uses a bounded desktop frame for all four steps. The letter gallery, Personalize fields and stationery have local overflow while actions retain their place. Artwork, internal tabs, the owner-scoped draft and R0 save behavior are preserved. Mobile and short-window layouts retain natural flow.

Source review and whitespace checks only. Manual verification remains open for the desktop width targets, mobile safe areas, repeated preview switches, failed fitting retries, placement and drawer focus, and same-tab reload at a scrolled step. Runtime camera continuity and visual acceptance are still open.

## Files changed

- Original layout and ruler: `private-shape-workbench.tsx`, `original-design-workspace.tsx`, `ivory-creation.module.css`, `editorial/studio-navigation.tsx`.
- Preset layout and shared scroll: `atelier-shell.tsx`, `published-ring-designer.tsx`, `editorial/studio-layout.tsx`, `editorial/studio-workspace.module.css`, `editorial/use-studio-panel-scroll.ts` and `components/collection/public-ring-estimate.tsx`.
- Shared preview: `editorial/studio-layout.tsx`, `editorial/studio-product-stage.tsx`, `components/collection/product/on-hand-stage.tsx`.
- Keepsake: `components/account/memory-poster-editor.tsx`, `components/account/memory-editor.module.css`.

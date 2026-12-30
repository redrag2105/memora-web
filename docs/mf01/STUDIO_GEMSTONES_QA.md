# Original Studio · Gemstones

The Original workbench uses the same model, placement rules and edit history. The option tray shows five sample stones on wide panels and centers the second row on narrow panels. The secondary action returns to band choices or the saved list. Unsaved changes still use the existing discard guard.

## Local browser checks

Playwright ran the development route in Edge with an isolated signed-in fixture, local sample geometry and external requests blocked. No production write was performed.

| Viewport | Evidence |
| --- | --- |
| 1920 × 1080 and 1534 × 900 | Light and dark, select Material, add a stone, preview on crown, confirm, edit, return to stones and continue to Ring size. At 1534 the options content fell from 1021 to 512 CSS pixels. |
| 390 × 844 and 320 × 750 | Same flow with touch emulation. Reduced motion at 320. Document width checked at each capture. |
| 1366 × 768 | Reproduced clipped actions and verified pointer access after the fix. Returned to choices, switched samples and cuts, increased size to 2.1 mm with an arrow key, placed the stone and used Undo before continuing. |

The customer QA gallery groups 32 screenshots under Studio. Each of the four states has light and dark captures at 1920, 1534, 390 and 320 px.

Focused ESLint passed. TypeScript passed excluding stale production route output in .next/types. The default check reports missing account/designs and orders SoundWave routes in that generated folder. No production build, real inventory, physical feasibility, live API, native device or manual drag accuracy verification is claimed.

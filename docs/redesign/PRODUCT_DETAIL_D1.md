# Product Detail D1 · Viewport and purchase composition

Reviewed the owner-supplied `MEMORA_Editorial_Atelier_Care_Refinement.html` as source and applied the approved composition to the live Product Detail components. The reference places the gallery, benefits and ticket in one desktop column and product identity, Preset banner and configuration in the other. Its narrow order puts the ticket after configuration. Live product media, storefront chrome and D0 behavior provide the implementation.

- The content rail caps at approximately 1504 px using the storefront width and gutter tokens. The desktop split is approximately 55:45, with 40–64 px between columns and 10–12 px between gallery, benefits and ticket. The lower sections are outside D1.
- The 3D stage has a CSS height range of approximately 350–510 px on desktop. The media-fit hook checks the full rail against the available viewport and actual navbar clearance. The rail sticks as one element when it fits. On short windows it scrolls naturally. Ticket loading, price and feedback changes can affect stickiness without resizing the gallery.
- On narrow screens, the viewer uses the full media column, with its existing controls and horizontal thumbnails below. The mobile purchase jump links to the single ticket. The three-column Navy benefits bar wraps supporting copy and stacks on the narrowest screens.
- The Lunar ticket uses the shared price typography and preserves the champagne header, 5% preview badge, light sweep, savings and Ruby primary action. Summary, deposit and feedback render when available. Price feedback and recovery actions sit after the purchase buttons. Required-choice validation uses the existing inline field and focus handler.
- The Navy banner uses the reference’s heading and action, the existing ring art and the existing Studio handoff. The art keeps its proportions and the banner can grow with translated or wrapped copy.

## Owner checks

Inspect 1366×768, 1440×900, 1920×1080, short desktop landscape, 390 px and 320 px at normal and enlarged zoom. Compare the bottom edge of the main purchase action, sticky release, movable 3D framing, calibrated On Hand and On Model, carousel traversal, and keyboard movement between the ticket and a missing ring-size field. Verify Lunar preview, ordinary estimates, loading, previous prices, and non-empty errors using authorized fixtures. On narrow screens, check the tab order and whether the purchase jump clears both content and support controls. The layout uses CSS reading-flow where supported to align sequential focus with the narrow visual order.

Source review only. Tests, typecheck, build, development-server verification, browser automation, screenshots and recordings were not performed.

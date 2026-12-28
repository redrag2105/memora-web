# My Designs interaction refinement

Implemented on the existing `dev` worktree at `f24992a`. Visual reference: `MEMORA_My_Designs_Interaction_Refinement.html`, SHA-256 `50a5272524dca1e1d613620715a0cd3db4554a35cbdf84cc14e33c0bc8047fce`.

- The My Designs workspace uses a 1500 px maximum width, compact rows and the approved 1.07:1 split. The same row surface covers preview, CTA and ellipsis. Pointer movement leaves selection unchanged.
- The filter fold uses the existing Orders Radix selector with optional styling for My Designs. Filters apply immediately, the badge counts status, type and sort, and reset keeps the query. Search retains its input through Vietnamese composition and searches the full scope.
- A missing model uses the 82–96 px information band. Preview and disclosure use the same catalog material lookup for an exact variant. Saved and recovered drafts have distinct treatments.
- Existing Studio links, owner checks, exact order IDs, pagination and restore logic are reused. The shared Commerce CSS exposes an optional page width, retaining its existing default. Orders, Cart, Studio Review, Checkout, navbar and footer markup were left in their current form.

## Verification

| Result | Coverage |
| --- | --- |
| Pass | Playwright on the actual Next.js route with isolated, account-scoped device drafts. Checked 1920×1080, 1366×768, 390×844, 2560×1440, 1024×768, 768×1024 and 320×700. Also checked mobile dark mode and a 683×384 effective viewport for reflow. |
| Pass | Full-width list, compact rail at desktop, single-pane mobile preview, unavailable-image band, long Vietnamese and repeated names, hover across the action, ellipsis, immediate keyboard selection in the filter, clear/reset, ordered-unavailable link and eight records per page. Simulated composition events verified that results wait for the end of composition. Canceling the delete confirmation preserved all drafts. |
| Pass | Studio destination and browser Back restored the open design and search at 1920, 1366 and 390 px. Closing the preview restored row focus. |
| Pass | Scoped ESLint, TypeScript and 16 existing design-library and storefront-navigation tests. |
| Partial | Compared before, approved reference and actual screenshots under `.git/my-designs-qa/`. Header differences come from retaining the shared production navbar. Approved quote/attention, archive and linked-order samples do not have equivalent live library data. Actual date and title lengths differ. |
| Blocked | The library has no authoritative reverse association from Orders to the owned design and exact revision. Ordered Designs provides a direct route to Orders. No archived or quotation state was inferred from sample data. |
| Not run | Live payment/quote mutations, manual operating-system IME, device zoom and a new production build for this interaction-only change. |

# Renaissance milestone QA

## Landing page · Opening, curtain and Memory Lens

Local standalone build `q91Ko02-bzvj0hPploI-n` passed the ten Chrome checks in `tests/home-journey.spec.ts` with browser API responses set to 503. The ten navigation unit tests, scoped ESLint and TypeScript checks passed. The opening test measures the stable layout box while its transform changes. Tests also cover Skip intro, the reversible prompt, a manual film pause, offscreen suspension and reduced motion.

Inspected opening and curtain frames at 1920 × 1080 and emulated 414 × 896. Touch emulation at widths 390 and 320 returned to scroll position zero after a reverse swipe. The film played at both widths. Checked the expanded menu on the dev server before and after the compact transition at widths 1920, 390 and 320. Escape preserved the scroll position.

Chrome at 1920 × 1080, local server, fourteen wheel inputs of 105 px and a reverse pass. The O window is 1.2 to 3.1 seconds after the first letter animation starts. The figures below are page requestAnimationFrame intervals. The compositor can continue an opening animation between callbacks. These measurements do not count presented frames.

| Run | O window p95 / max (ms) | First downward pass p95 / max (ms) |
| --- | --- | --- |
| Earlier baseline, fresh Chrome | 7.3 / 145.5 | 6.3 / 175.9 |
| Final build, fresh Chrome | 8.1 / 262.6 | 24.2 / 133.3 |
| Final build, second visit in same Chrome | 7.8 / 12.7 | 24.4 / 42.7 |

Fresh sessions varied considerably. The lower maximum on the first downward pass came with a higher p95. The first opening still stalled on the test machine. Intermediate traces showed GPU raster flushes and WebGL context setup competing for time. No claim of consistently smooth cold playback.

In a separate test starting 1.9 viewports before Memory Lens, Chrome reported 1 of 94, 0 of 94 and 0 of 95 video frames dropped through three seconds of playback. The worst page callback gaps were 781.8, 66.3 and 569.5 ms. The two largest gaps ended before the playing event. Do not infer scroll smoothness from the video frame count.

A separate continuous 880 px/s pass from the opening to Memory Lens recorded a 139.3 ms maximum at the first curtain and 72.8 ms over the last 1970 px leading to Memory Lens (p95 13 ms). Two of 101 frames dropped in 3.24 seconds. Earlier sections still registered isolated gaps, up to 541.3 ms around scroll position 8480. With WebGL disabled for diagnosis, the O still registered a 533.2 ms gap. The live 3D sequence remains enabled.

## Landing page · Silk and expanded navigation

Standalone build `CSgIQ_lhVuYAYYXDePeJI` passed all eight tests in `tests/home-journey.spec.ts` in Chrome with browser API calls returning 503. The tests include changing finish and lighting and checking that the same atelier canvas survives a scroll away and back. All ten navigation unit tests passed. Checked the menu at widths 1920, 1474, 1366, 414 and 320. My Designs now matches the adjacent links at each width. Captured the ribbon's leading edge, folds and trailing edge at 1920 × 1080 and emulated 414 × 896.

Chrome on RTX 4050 Laptop, D3D11, 1920 × 1080, local standalone server. After skipping the intro, waited 600 ms and sampled requestAnimationFrame during a scripted 880 px/s scroll from the top to the bottom. The comparison uses one run per build. These timings include startup work and vary with graphics caching and system load.

| Build and pass | Longest frame interval | Intervals over 50 ms | Main-thread long tasks | Longest interval near silk (5140–5680 px) |
| --- | ---: | ---: | ---: | ---: |
| K1NIil0WMKToLeAt-Tiot first | 1394 ms | 14 | 10 | 206 ms |
| CSgIQ_lhVuYAYYXDePeJI first | 612 ms | 20 | 4 | 54 ms |
| K1NIil0WMKToLeAt-Tiot repeat | 42 ms | 0 | 0 | 12 ms |
| CSgIQ_lhVuYAYYXDePeJI repeat | 243 ms | 5 | 1 | 30 ms |

Scroll smoothness remains open. The longest initial pauses dropped and more individual frames crossed 50 ms. The repeat pass regressed in this comparison. A Chrome trace during tuning also showed raster stalls on the GPU thread. The new static backgrounds address the silk transition. Continue checking the opening curtain and the handoff to the showroom on physical devices.

Also tested wheel input after letting the intro play through. Scrolled both ways with pauses at each chapter. The first pass had 15 intervals over 50 ms and the repeat had one. Peak intervals were 507 and 231 ms respectively, both at the opening curtain. The first handoff near the showroom reached 504 ms. The silk window peaked at 24 ms on each pass. Desktop Chrome emulation does not measure physical phone performance.

## Landing page · Scroll and 3D

Standalone build `K1NIil0WMKToLeAt-Tiot` passed all six Chrome tests in `tests/home-journey.spec.ts` with browser API requests returning 503. The tests cover initial focus and Tab, scroll-controlled typing in both directions, the delivery handoff, local 3D material changes, card rotation and reduced motion. On a controlled desktop scroll across 34% of the memory track in 2.1 seconds, the largest observed per-frame change in the card's CSS angle was 2.14 degrees. This measures animation state on one machine, not display frame rate.

Reviewed actual route captures at 1920 × 1080 and emulated 414 × 896, 390 × 844 and 320 × 680. At 414 the signet rotated under drag, the sample switched to the bar and tapping opened the memory gallery. The short 680px viewport uses ordinary section scrolling in place of the curtain. Catalog availability and live checkout were outside this offline check.

## Studio gateway and Atelier passage

Standalone build `Zeq5qZGQ9IF_erUM135yy` ran locally with isolated guest responses on Chrome 159. No Studio loading cover appeared at widths 1920, 414, 390 or 320. Three complete right-door runs per viewport reported 2, 3 and 0 dropped frames out of 180 at 1920 × 1080 and 5, 7 and 1 at 414 × 896. The two larger mobile drops occurred near the opening. All six reached the guest sign-in screen. Skip worked at 390 and Escape restored focus to the right portal at 320.

The Chrome regression suite in `tests/studio-gateway.spec.ts` passed five checks with a signed-out session fixture on the local development server. The checks cover navigation from About without a lobby skeleton, native playback and keyboard cancellation, reduced motion, small-screen source selection and completion, and navigation on failed video requests.

FFprobe reported 180 frames at 60 fps in each three-second MP4. All 180 decoded full-size frames had distinct hashes. At 416 × 234 the mean absolute channel difference on a 0–255 scale was 0.66 for the opening against the lobby and 0.56 for the last frame against the new still. These are file checks. During concurrent builds and cold starts, Chrome sometimes dropped frames. Mobile dimensions represent browser emulation on Windows.

## Signed-out Claims and consultation actions

On production build `jBmxNIYzf6FBCLoIwqffg` with isolated guest fixtures, Chrome measured equal action heights at widths 1920, 414, 390 and 320 px. At 1920 × 1080 both buttons were 64 px tall and aligned. At 414 × 896 both measured 310 × 56.1 CSS pixels. The stacked buttons also matched widths at 390 and 320 with no horizontal page overflow. View guest claims opened `/account/claims?view=guest`. The unit suite passed all 753 tests.

## My Designs ribbon labels, actions and Escape

Chrome used isolated local fixtures on the Next production build `kF7Br0eC4-K0SxvAlmRra`. Captures cover 1920 × 1080 and 414 × 896. On the first page at desktop size, the gap from the bottom of the gold signet to the ribbon dropped from 212 to 140 px in the sampled frames. The label has a circular endpoint distinct from the keyboard focus indicator. Search expanded from 52 to 320 px on desktop and 46 to 250 px at 414. Checks covered closing with the X, reversing early with Escape, reduced motion, and the New design icon. At 390 × 844 the quote fit without scrolling. At 320 × 690 the sheet scrolled vertically and both shopping actions were fully visible at the end.

In Chrome interaction checks, holding the second ring left its vertical centroid unchanged across six samples while the first moved by over 10 px. Escape restored focus without an outline or underline on the model and title, with Tab restoring visible keyboard focus. Also exercised the cart quote and specifications, main menu, order specifications, order search, Buy now, Add to cart and mixed checkout during the change. These checks use sample data and do not exercise real payment processing.

## My Designs idle motion and revision action

Chrome on local production build `uuXqYv1FpXgMItzmq0WrZ` used the gallery's isolated fixture at 1920 × 1080 and 414 × 896 CSS pixels. The quoted panel fit both viewports with no overflow. Revise in Studio remained visible in the same position across all three tabs. The mobile button measured 44 CSS pixels high. Escape returned focus to the selected label without a rectangular outline and Enter reopened the same design. The gold signet moved through a measured 10.6 CSS pixel vertical range in desktop captures. With reduced motion, the centroid stayed fixed. Chrome preview checks, scoped ESLint and the ten shopping workspace tests passed.

## My Designs quotes and motion

Production build `qBqz3iFmpGAjsWfxk0oFx` with isolated Chrome fixtures at 1920 × 1080 and 414 × 896 CSS pixels. Checked the guest sign-in destination, request cancellation and submission, itemized quote, revision link, read-only Cart quote, single ring Buy now and mixed checkout. No payment or live quote was sent. Chrome reported filter and transform transitions on the ribbon and opacity and transform on tab switches. Keyboard navigation, rapid tab reversal and reduced motion passed. Roseraie’s brief had equal client and scroll heights at both sizes. All 753 unit tests passed.

## Quoted Custom checkout after FE integration

Local production build `GII3oJOJH90QXW6GaGjhx` passed the Chrome purchase check with isolated fixtures. With another Preset in the bag, Buy now reviewed Éclat alone at 14,750,000 VND, showed a 7,375,000 VND deposit, omitted Edit ring and returned to My Designs. Add to cart kept the quoted design accessible and allowed checkout of the two selected IDs together at 21,750,000 VND. Repeating Buy now still reviewed only Éclat. Legacy designs and deposit links redirected with their query context. No payment was made. The design progress provider remains a mock boundary. All 752 unit tests passed.

## My Designs · W2 at 30%

Production build `wvP1_0Q7gVKN9jg6-a08_` supplied 28 My Designs screenshots and the 15-second video in Chrome using isolated data. The gallery audit matched 286 distinct current screenshots to route and hash evidence. 50 have explicit build IDs. Chrome passed the 1920 and 414 px gallery checks and the 60 saved timeline checks. The next checkout adjustment removes editing for locked quotes and restores the return link to My Designs.

## Earlier W2 review

The local Webpack production build `gxZyGvqSOHt_mN7WeLtKs` supplied the W2 video, 26 signed-in My Designs captures and two mobile Order Details captures using isolated mock data. The earlier rotation and zoom images were identical. The corrected crops show distinct scales. All 284 current PNGs now have unique digests and match their capture keys, routes and Next.js traces. 48 have build IDs and 236 have local capture records without build IDs. The two focused W2 views match the approved concept pixels exactly and were independently captured on the unmodified production route.

The offline shadow study uses a separate preview shader and 44 Chrome frames across two viewport widths and two views. A keyboard sweep verified all eleven levels per combination. The customer route keeps the original shadow. Gallery verification passed at 1920 and 414 px. Focused ESLint and TypeScript passed.

## Previous checkpoint · Panel A, brief and rotation

The panel now separates Specifications from Design brief. The selected generation's approved prompt takes precedence over the editable message. The Studio path based on a preset still needs to persist the optional approved text. The Chrome gallery fixture supplies that text and a different raw message so the two cannot be confused. Missing data shows a neutral empty state.

The local Webpack production build `bPPIMZsgujPayobYwlo8r` supplied 26 signed-in captures and the 15-second 60 fps clip from `/account/designs` using isolated mock records, local models and a controlled clock for the clip. The gallery audit matched the files, dimensions, routes and capture logs of 284 current images, 142 per width. This includes 258 retained images from earlier runs. W1, W2 and W3 use preview-only shader changes and appear exclusively under Concept.

All 751 unit tests and three My Designs Playwright cases passed, along with focused lint and TypeScript. Chrome measurements at 1920, 1534, 414, 390 and 320 CSS pixels checked vertical tab stability and horizontal overflow. The subsequent compact layout applies only below 401 px. The shortest screens retain vertical scrolling. Rotation checks drag the left, centre and right of the same model in both the overview and detail views.

## Previous checkpoint · Single water view

Production build `4KpaH_JfWOKKsO2fedzTg` ran locally with mock data. In Chrome all seven ring crops at both 1920 and 414 CSS pixels changed after yaw and tilt and matched their starting pixels after reversing the inputs with keyboard focus held constant. Verified drag, touch, focus, Escape, paging, reduced motion, submit-only search, exact status filtering and clearing an empty result. The app uses the N.2 ribbons and panel A. D, E and F are concept renders only. Emerging rings now emit clusters of up to fourteen droplets. The 900-frame video samples the local production route at 60 fps using a controlled clock.

The gallery contains 282 current captures. The 26 My Designs and 18 Shopping Bag images were captured on the above build. The remaining 238 have earlier Next.js capture logs, routes and matching file digests without per-image build IDs. The gallery audit CSV records this distinction. Cart H.6 is selected. Six design-library unit tests, three Playwright cases, focused ESLint, TypeScript and Webpack production build passed.

## Previous checkpoint · N.2 and A

The selected designs are the ribbon labels and the ivory fade. The current gallery now contains fourteen updated captures and archives the previous fourteen. Both sizes passed the Chrome gallery checks across 923 images. The video uses 900 frames at 60 fps, sampled from the web route with mock data.

Checked individual frames of descent and emergence. Entry pushes a low lip of water out from the ring. On emergence, up to six beads per ring travel for 157–245 ms. The bead pass is hidden outside the rise and uses the existing wake clock. Touch, keyboard, reduced motion, focus and repeat paging passed. All four 248 px square crops centered on the rings matched exactly after returning to page one. The full screenshots differed slightly near the labels. Focused ESLint and TypeScript passed.

## My Designs · N · Focus and paging

Chrome on Windows with seven Custom fixtures. The production Webpack standalone build and the local dev server both kept ring selection on the original canvas. In the production check Playwright served static files from the build and public directory. The focused ring was centered at 499, 399, 194 and 160 CSS pixels from the left at widths 1920, 1534, 390 and 320 respectively. Short screens allow vertical scrolling in the sheet. The 414 × 896 emulation fits the sample quote and edit actions together.

Dev checks covered desktop drag, touch, keyboard, reduced motion, repeat pagination, unchanged orientations after returning, rotation while focused, and Escape from both the confirmation and the sheet. The mock quote request updated the open sheet to read-only. Input resumes at 1.03 seconds of the 1.72 second timeline, independent of model loading time. Focused ESLint, TypeScript and the production build passed.

The interactive Chrome launcher passed for both Orders and My Designs. Gallery checks covered 909 screenshots at two viewport sizes and playback of both clips. The 15-second, 60 fps My Designs video uses a controlled clock on the real dev route. The panel and label alternatives were isolated concept renders at this checkpoint.

## My Designs · N · 2026-12-31

Edge on Windows, Next development server with Webpack. Browser-local storage and network fixtures supply Custom designs, including catalog references. The WebGL view uses the GLB for each authorized preview. A design without usable geometry retains its title, status and detail action. Catalog geometry is a reference and may differ from the final custom shape.

Verified drag and touch rotation, keyboard navigation with reduced motion, read-only quote details, Escape, list and gallery switching. Checked 1920, 1534, 414, 390 and 320 CSS pixels. Screenshots after rotating all four rings and returning from page two matched exactly. The gallery has six captures at 1920 and 414 covering four, three and one visible designs. The 12-second MP4 samples the actual route with a controlled browser clock at 60 frames per second. It is not a frame-rate benchmark.

Focused ESLint, TypeScript and Webpack compilation passed. Production runtime appearance remains unverified because local production startup requires an approved HTTPS account origin. No live customer data or gateway writes were used.

## Shopping Bag states and preview captions · 2026-12-31

The H.6 cover stays in place while an empty or unavailable bag presents its action on the facing page. Local Edge checks used isolated mock responses. Both states fit 1920, 414, 390 and 320 CSS px without horizontal overflow in development. Retried the error case. The Webpack production build and focused ESLint, TypeScript and eight shopping workspace checks passed. My Rings navigation for two same-name pieces passed at 1920 and 414 after updating the assertions to the current delivery card and payment labels. Its paid fixture now reflects a 50% deposit on merchandise.

Recaptured seven states at 1920 and emulated iPhone 11 Pro Max 414, including specifications, version history and removal from specifications. Confirmed captions were absent. Previous images are in the archive. Both directions of the empty bag comparison open at matching widths. Gallery checks passed for 877 images. Five My Designs concepts G–K are separate mock renders for review.

## Shopping Bag H.6 · 2026-12-31

- Compared both ticket dialogs on dev and production. The account fixture uses H.6 sample artwork for the two signet finishes in the catalog fallback path. This verifies layout and artwork, not live 3D rendering. Guest images use the configured model preview.
- Open in Studio and Review quote measured 204 px at 1920, 124 px at 390 and 109 px at 320. On the 1920 × 1080 captures the shopping links end at y=1060 on pages one and three. Checked the read-only sharing dialog after retiring code import. Confirmed the currency stays with the price at 320 px.

- Ran the production build locally in Edge with isolated responses for 12 Customer rings and three Guest rings. Checked the layout at 16 widths from 320 to 1920 px with reduced motion. Captured nine states at 1920, 390 and 320 px for the gallery.
- Verified sort order, selection across three pages, specifications, the priced Custom breakdown and the Studio destination. Checked cancel, Escape, single removal with another selection retained, bulk removal and the AI drawer.
- The production build, targeted ESLint and all 752 Node tests passed. The fixture covers the UI only. Live pricing, Studio revision creation and checkout of a mixed order were outside this check.

## Deposit review, PayOS and receipt · 2026-12-30

- Checked production checkout with intercepted account and guest sessions, including guest email verification, editing details, two personalized rings, opening a transfer, saving without a payment request and returning to the correct Cart tab.
- Tested Cart resumption at 1920, 1534, 1024, 768, 390 and 320 px on Edge. Closing and reopening reused the pending transfer. A mismatched amount blocked payment. Invalid QR data fell back to PayOS. Expired links disappeared and reload did not create another transaction.
- Updated 24 current captures including consent and guest invoice. Compared desktop and phone captures for Cart resumption on Next dev and Webpack production. Verified the comparison slider from both Current and Archive. TypeScript, production build, targeted lint and 750 Node tests passed.
- Synthetic local data only. No real charge, bank transfer, live OTP or fulfillment action.

## Order details and handover · 2026-12-30

- Applied Handover Code G and Schedule Delivery D to the shared home delivery dialogs. Updated nine current gallery images for first booking, rescheduling and handover at 1920, 390 and 320 px.
- Tested the dialogs in Edge at 1920, 1534, 390 and 320 px on local Next dev and Webpack production with intercepted synthetic data. Checked that changing the selected date clears the window, confirmation sends the new date and window, and Escape removes the handover code.
- OpenCV and ZXing read the six-digit test value from all four dev viewport captures and matched ten separately rendered synthetic codes including leading zeroes. Physical camera scanning and integration with a new backend are unverified.

- Captured 77 PNGs from synthetic orders and preserved 60 previous versions. The gallery includes separate views for initial booking, rescheduling, the cutoff, changing a recipient and presenting the delivery QR.
- Checked the recipient, schedule and handover dialogs at 1920, 1534, 390 and 320 px. Verified that closing the handover dialog removes the digits, changing the schedule sends the selected day and window, and expanding Production record leaves Order activity visible.
- Checked the account and guest balance actions with intercepted PayOS responses. No real payment, handover, schedule change or fingerprint upload was made.
- 750 Node tests passed. The delivery tests cover both scopes, missing and unoffered windows, the 30-day limit and a paid booking at 15:59:59 and 16:00 Vietnam time the day before delivery.

## Deposit stationery and delivery changes · 2026-12-30

- Edge with isolated synthetic account and guest data on Next dev and the local Webpack production build. Tested widths from 320 to 1920 px, Escape and focus return, cancellation without a payment request, one submitted snapshot, transfer opening, matching confirmation and a mismatched amount. No external transfer or real PayOS checkout was performed.
- For a booked home delivery, checked that the replacement fields stay hidden until requested, cancellation discards the edits and reopening starts clean. Expanded and collapsed Production record while the activity list remained visible.
- 748 Node tests, TypeScript, focused ESLint and the Webpack build passed. The 12 desktop and phone payment captures retained the same pixel dimensions across both builds. The largest mean absolute RGB channel difference was 0.262 on a 0–255 scale.
- Published 18 PNGs, verified byte for byte, including six order detail captures. Archived 14 originals. Checked comparison in both directions at 1920 and 390 px, the gallery at six widths and all 62 ribbon captures. The refreshed ZIP contains the same 860 PNG entries.

## Cart and Orders · 2026-12-30

All 748 Node tests passed. TypeScript and ESLint on the changed source passed. Compared 94 published PNGs with the browser captures byte for byte. Five pre-deposit detail captures moved to the archive. The gallery check passed at 1920, 1440, 900, 640, 390 and 320 px across 842 images, including the ribbon check on 62 timeline captures.

- Verified mixed paid and unpaid lists, pending-only lists, empty states, direct unpaid links and the Guest OTP round trip in Edge using isolated fixtures. Covered desktop at 1920 px and mobile at 390 px. No real email or payment was sent.
- Captured active, pending, failed and expired deposit states. Guest and account checkout both returned to the correct scope. Captured draft, request, feasibility, pricing, quote decisions and expiration in My Designs. The preview check exercised request, reply, renewal and navigation to checkout using synthetic records.
- The new quotation service has not been announced. Production authorization, fulfillment and payment settlement remain outside the browser fixture. Reproduce the preview from [Shopping workspace](../mf01/SHOPPING_WORKSPACE.md).

## Checkout review and Cart integration · 2026-12-30

Eight new Customer and Guest checkout captures at 1920 and 390 px show the deposit review and confirmation with fixture data. A product total of 7,250,000 VND yields a deposit of 3,625,000 VND. The estimated fee of 50,000 VND is due later and brings the estimated balance to 3,675,000 VND. All eight gallery files matched their capture hashes.

The isolated integration with b374126 passed 744 tests, TypeScript and focused ESLint after forwarding the optional Studio quotation callback and sharing deposit validation. The quote submission provider remains unconnected. No live payment or full Custom quotation was attempted.

## Mainflow reconciliation · 2026-12-30

Follow the [current order flow](../CURRENT_STATE.md#order-flow-audit--2026-12-30). The sections below are dated evidence. The earlier quote-decline dialog is historical for placed orders.

- Local checks passed with 734 tests, TypeScript no-emit and focused ESLint. Regression coverage includes deposit rounding, payment-stage eligibility, legacy action rejection and per-ring fingerprint rules.
- Captured 125 files against fixture orders in the local web app and verified the current gallery copies byte for byte. Coverage includes Customer and Guest checkout review, deposits, balance after QC, receipts, mixed engraving, 3–30 rings, home delivery with a handover code, and store pickup. The screenshots for 12 retired post-order quote states are in the archive. Preserve the archive when refreshing the [offline gallery](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html).
- The offline gallery verifier found 743 distinct screenshots across all groups. Links, width filters and keyboard viewing passed at 1920, 1440, 900, 640, 390 and 320 px. All 67 saved timeline images passed the silk ribbon check.
- Example with 21,700,000 VND of products and 50,000 VND delivery. Deposit 10,850,000 VND. After QC the balance is 10,900,000 VND. A 7,250,000 VND preset shows 3,625,000 VND due in both checkout reviews.
- No live PayOS charge, biometric capture, new backend integration or end-to-end Studio Custom quotation was exercised. Revalidate the pricing snapshot, guest totals, fingerprint submission and handover responses when the new service contracts are available. The previous document review verified the four local HTML files against their TXT versions and tested manual and QR handoff in the MF03 simulator.

## Order dialogs · 2026-12-30

Captured ten dialog states in Edge on the local development site with fixture orders at 1920, 1440, 390 and 320 px. The set covers account specifications and history, guest specifications and invoice, paid and pending transactions for both audiences, quote decline and fingerprint consent.

Use the keyboard to change tabs and expand the older version. Verify the current version stays first. Refresh a pending transaction and check that focus stays inside the dialog and no receipt download appears. Check the feedback and consent buttons before and after input, then close with Escape. Inspect the ivory silk over the light body and the centered emblems at both extremes of the width range.

## Order details and shared ring assets

Receiving illustrations were checked in Edge against local mock orders. Compare the six receiving states at 1920 and 390 px in the customer gallery. For dispatch pending also check the clock at 320 px. The confirmed handover scenes use a checked seal or shopping bag. Keep motion lines exclusive to an active shipment.

Check the navy background on delivered and collected orders against the pending variants. The silk should be visible through the line art. Inspect the gold symbol above MEMORA on the van and boutique at actual size. Check the calendar and payment card separately for the two handover states awaiting a date or a balance payment.

For receiving, the offline gallery includes dispatch pending, in transit, delivered, pickup pending, ready for pickup and collected. The pickup regression passes legacy booking options into the status panel. Verify that payment remains distinct from pickup readiness and that no date selector appears. Open Ask Memora AI from the separate invitation, close with Escape and check that focus returns to the trigger. Scroll back up to restore the floating launcher.

Local Edge with fixture data covered 1, 4 and 6 rings at 1920, 1534, 390 and 320 px, plus 30 rings at 1920 px. With both GLBs in the 30-ring fixture, each URL was requested once across paging. Rotating the first viewer changed its canvas pixels while the second stayed still. The lower tray used at most three live viewers. The six-ring invoice followed the selected group at 1920 and 390 px.

Run tests/orders-ring-tray.spec.ts against the built site. Also check the verified guest page, collapsed and expanded Transactions, the completed order claim action and the last partial group. In the offline gallery, use the live page captures to assess implementation. The design studies are references.

## Final SoundWave recording in Orders

The local production build passed all three Edge checks in tests/orders-final-soundwave.spec.ts with mocked responses. A paid SoundWave order has no recording task, a mixed order opens only the ready fingerprint ring and version, and legacy upload and review links return to the order. This does not verify Studio upload persistence or live jeweler dispatch.

The domain suite passed 749 of 750 tests. The Guest Session assertion at lib/guest-session.test.mjs line 72 also fails on the unchanged baseline because the response includes cartSession. The gallery passed at six widths with 299 screenshots, including the new 1920 and 390 px order captures.

## Related screens · Direction C

Checked 17 full-page states across Claims, Memories, Consultation, Shopping bag and saved cart designs in Edge against a local production build at 1920, 1534, 390 and 320 px. All 68 fixture captures passed the width and overflow checks. The customer gallery uses the 1920 and 390 px captures.

Three Playwright tests cover switching to guest chat and back, preserving the cart draft in the sign-in return link, and keeping the expired guest session prompt compact inside the support drawer. These checks use simulated sessions. They do not exercise live login, biometric capture or SoundWave submission.

## Order Details · 2026-12-29

Edge with controlled fixtures covered account and guest orders at 1920, 1440, 390 and 320 px. Checked ring paging up to 30 rings, synchronized itemized charges at 1920 and 390 px, grouped costs, receipt PDF download, pending payments, Escape focus, production records and both quote views. No live payment was made. The Bypass fixture uses a still. Rotation and wheel zoom use the second ring.

All 117 focused tests, TypeScript, scoped ESLint and the six offline gallery widths passed. Refreshed 57 captures. All 59 saved timeline images passed the ribbon check.

## Order timeline · 2026-12-29

The saved-image check initially flagged eight outdated quote screenshots. After recapture, all 42 timeline images passed the navy ribbon check. Edge verified quote history and final confirmation with isolated data at 1920, 1440, 390 and 320 px, with no hydration errors. The mobile error and retry-to-empty states were also recaptured at 390 px. All six offline viewer widths passed with 203 screenshots. All 216 ZIP entries matched the folder by SHA-256. TypeScript and focused ESLint passed.

## Offline gallery handoff · 2026-12-28

The extracted ZIP matched all 216 source files byte for byte. Edge verified the 203 captures and viewer at six widths from 320 to 1920 px. An isolated copy retained all original screenshots after adding three Studio and Landing test images. The Orders preview check passed against localhost with isolated fixtures.

## Customer recovery states · 2026-12-28

Edge with isolated fixtures covered 12 Orders scenarios at 1920, 390 and 320 px. The gallery includes list and detail errors for both audiences, network failure, account access and sync issues, empty lists, malformed links and a search with no matches. The customer-states group covers 17 additional scenarios at 1920 and 390 px across Claims, Memories, Consultation, Cart and Edit Design.

All 17 orders-reel browser cases and 74 focused domain tests passed. The added browser checks cover a failed load followed by retry, changing the verified Guest email, recovery from a malformed link and clearing an empty search. TypeScript and targeted ESLint passed. Privacy Requests and Studio Design Review fallback changes were checked statically. These fixtures do not exercise a live backend or prove recovery of a real payment.

## Orders selection and motion · 2026-12-28

The 13 Orders browser cases passed with local fixtures. The new case measures the edition line on the main stage and in Find at 1920, 390 and 320 px. At 1920 px the “Fingerprint & Gemstone” text range extended 10 px below the old clip edge and now clears it by 2.6 px. Screenshots also cover a long Vietnamese title at the three-line limit. Landing and Studio font styles were inspected in an isolated type sample. The project type check still reports errors in account-consultation, public-ring-estimate, published-ring-designer and guest-session-client.

After the animation revision, all 12 orders-reel cases passed. The added case checks that a shared Vietnamese word appears once during a name change, then checks cleanup after a reversal. In Edge with local GLBs at 1920 px, seven changes across single and multiple rings retained the primary WebGL canvas. Across 587 animation frame samples, every sample had a visible primary view or an outgoing frame in the DOM. This measures layer availability, not pixel-perfect continuity or GPU timing. Inspected an intermediate gold-to-silver wipe and 390 and 320 px mobile layouts. Reduced motion left no transition overlays.

On localhost port 5176, isolated account and Guest fixtures passed all 11 orders-reel browser cases and all 8 order-gallery domain tests. The fifth order stayed selected when the pointer crossed the first result during entry. The second ring survived opening search, sorting, collapsing Refine and returning to the stage. Guest search reopened on page two. Focused ESLint passed.

Edge with software WebGL and local GLB fixtures reused one canvas through five consecutive switches between Bar and Signet without inserting a poster. Rapid changes left one active ring and no outgoing text overlay. An intentional hover still previewed a different order. Checked a ten-ring order, range and calendar transitions at 1920 px, mobile controls at 390 px and touch reversal at 320 px. A delayed catalog response showed a fallback before enabling rotation. These checks do not measure GPU frame rate on customer devices.

The repository suite passed 731 of 732 tests. The guest session expectation omits the returned cartSession field. TypeScript still reports errors in account-consultation, public-ring-estimate, published-ring-designer and guest-session-client.

## Orders access · 2026-12-28

Opened the signed-out Orders and Guest email screens in a clean Edge context on port 5176. No email was sent. Isolated fixtures covered the signed-out, email and code layouts at 1920, 1440, 1024, 820, 768, 390 and 320 px. The Guest flow reached the verified list, details and specifications at 1920, 1440, 390 and 320 px. At 1440 px it also exercised changing the email and correcting a rejected code.

The eight Playwright cases in `tests/orders-reel.spec.ts` cover the old delivery link, switching between account and Guest without a reload, carousel overflow and Guest search across pages. The 110 focused Node tests passed. The Memory card fixture now checks that the pending card stays hidden before a successful P1 and is available for the matching ring after P1.

## Order details · 2026-12-28

The Orders Playwright suite now includes a ninth case for the ring position at 1920, 1534, 390 and 320 px before, during and after search. A separate Edge run with isolated order fixtures and WebGL measured a second ring at 244 × 286 px, then 309 × 356 px after zooming. Rotation, returning to the fitted size, scrolling beyond the model, scrolling outside the viewer and reduced motion were checked.

- Turbopack on localhost:5176 served /order-status after the previous QA server exited. The isolated Edge preview checked the completed and current marker colors, rim and shadow, distinct future marker, ring selection and summary scrolling. The navy satin asset is shared with the supplied concept. Screenshots of the two-ring order have the full activity section loaded.

- Updated progress and dialogs. The 1920 × 1080 Edge check selects ring 2, rotates it, switches to ring 1 and back, and compares both page heights and section lists. With activity loaded, both screenshots measure 1920 × 2496 px. Wheel scrolling reached 1416 px with ring 2 selected. Load the activity list and return the header to its resting position before capture.
- Checked consent acknowledgement and dismissal, and quote feedback opening and dismissal, at 1920, 1440, 390 and 320 px. These checks did not submit any consent or rejection.

- Used isolated Playwright fixtures on the local customer app. No live payment, OTP or customer record was used.
- Opened the second ring from Orders at 1920 px, checked the selected item, dragged its WebGL model and compared canvas captures. Verified summary focus and scrolling, then returned to the original order and ring.
- Checked multi-ring layouts for 3, 4, 5, 6, 10 and 30 rings at 1920 px, 3–6 and 10 at 1440 px and 4 and 10 at 390 px. Opened the last ring's specifications and checked horizontal overflow.
- Customer and verified Guest details passed at 1920, 1440, 390 and 320 px. The same widths passed account specifications, version switching, pending and paid transactions, receipt download and focus restoration. Quote acknowledgement and guest invoice and receipt tests passed at 1920, 1440, 390 and 320 px.
- During the runs the development client occasionally needed a reload to hydrate, with a script syntax error on one run. The affected checks passed on retry. The cancellation endpoints intentionally have no successful fixture here.
- The shared gallery has 126 distinct screenshots. Its group links, width filters and keyboard viewer passed at 1920, 1440, 900, 640, 390 and 320 px.
- Scoped ESLint and whitespace checks passed. Workspace type checking is still blocked by errors in account-consultation.tsx, public-ring-estimate.tsx, published-ring-designer.tsx and guest-session-client.ts.

## Orders · 3D selection and search

Run `npx playwright test tests/orders-reel.spec.ts --workers=1` with `MEMORA_UI_ORIGIN` set to the local QA server. Seven checks passed in Chromium with synthetic order data. Counts from one to six cover both sides of the overflow threshold. Each case starts at 1920 px, selects the last order with End, resizes to 390, 320 and 1440 px and checks that the selection stays visible. The guest test locates a ring in order 14, checks batches of up to 12 previews, both guest detail links and the absence of account order requests.

Edge checked the verified guest route with a synthetic email challenge, a group of four rings, search for ring 30 and ending the guest session. The browser checks exercise the interface with intercepted APIs. The guest route tests check the display fields, including optional size, against simulated upstream data.

Edge exercised the custom select menus and calendar against intercepted orders. At 1920 × 1080, tests covered guarded date ranges, clearing and reselecting dates, the URL after both dates were set, the last of 30 rings and keyboard selection of the first ring. At 390 and 320 px, arrow keys and Enter selected a day. Escape dismissed the active menu or calendar and kept search open. At 1440, 390 and 320 px, the measured SVG centres of visible icon-only buttons were within 0.55 CSS px of their button centres.

Nineteen gallery and guest order tests passed and focused ESLint was clean. The full type check still reports errors in account-consultation, public-ring-estimate, published-ring-designer and guest-session-client.

Edge checked the light stage with 3, 4 and 5 orders at 1920, 1440 and 1024 px. Each set fit without an edge fade. At 1920 px the 1716 px carousel allocated 572, 429 and 343 px per order respectively, rounded to the nearest pixel. The six-order case kept its trailing fade. A second capture of the same three orders used the dark class on the document root.

The grouped preview uses 1920 × 1080 as the primary desktop capture. Edge exercised four models from a six-ring order, the remaining pair, a trio, and a mixed 30-ring order. With the background wave hidden for the pixel check, keyboard rotation changed the first ring while the second stayed identical. Pointer drags selected each of four rings before and after opening search, and all four canvas elements survived the transition. The carousel uses three still images and a separate overflow count. The gallery motion study uses the four-ring view.

Tested the integrated customer route on localhost:5186 in Edge with intercepted account, order and Catalog fixtures. Local Bar and Signet GLBs exercised WebGL. A missing Bypass model exercised the still preview. The checks used 1440, 390 and 320 px layouts including reduced motion at 320 px. No live account or production order was used.

The desktop cases included 3, 5, 6 and 16 orders. The carousel reaches both ends with Home and End. A 30-ring fixture selected ring 30 using an unaccented search, retained the selection on close, and allowed direct and adjacent ring selection. The search checks included a second page, order reference, custom date fields and an interrupted return. Dragging before and after opening search used the same canvas. The [gallery](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#orders) includes stills and a motion study sampled from browser animations. Playback illustrates the intended timing and does not measure runtime frame rate.

Scoped ESLint passed. The eight gallery tests passed. The full Node run passed 730 of 732. The failures concern pending Memory Card eligibility and the extra cartSession field in the guest-session response. TypeScript still reports errors in Consultation, Public Ring Estimate, Published Ring Designer and Guest Session Client.

## Orders · Guest ring specifications and concept studies

Guest Order Details opens specifications for each verified ring from the loaded order. The guest order API includes the optional validated size. The separate artwork listing keeps its existing response. Tests cover unauthorized and ineligible orders, legacy items without size, and the absence of extra Account or version reads when opening the guest dialog. [Guest specifications captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#guest-ring-specifications)

The concept review contains three selection patterns and a separate lookup view with twelve sample orders. Edge exercised the interactive study at 1440, 390 and 320 px, including the ten-ring order, accent-insensitive ring search, order number search and pagination. The study uses the existing concept renders as stills. [Compare the Orders studies](../../../.workspace-artifacts/concept/Orders-Studies.html)

## Orders · Silk and ring progress scene

Edge checked the ring's alignment with the current milestone on the silk at 320, 390, 1440 and 1920 px, the fully lit completed state and the settled reduced-motion view. A desktop motion probe measured the ring and tint boundary in flight and confirmed that they reach the same milestone together. The owning account has a specifications action per ring in production and after completion. Verified Guest Order Details shows the Catalog images and material. Focused ESLint and 39 related Node tests passed. No new TypeScript diagnostics were reported in the touched files. [Order Details captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-details)

## Orders · Guest catalog previews and inlaid progress

Verified guest order reads return Catalog preview fields from the owned order detail. Tests cover the signed-out response, mixed query fields, a missing foreign order, personalized rings, and stripping record identifiers from the artwork response. Edge verified the email and OTP flow, correct ring images in Guest Orders and Guest Order Details, the shared stage backdrop, and the current and completed progress markers. Captures include 320, 390, 1440 and 1920 px. Scoped ESLint and 39 focused Node tests passed. The four existing TypeScript diagnostics remain outside the touched files. [Customer QA gallery](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html)

## Orders · Light stage and full-width order journey

Edge recorded preview changes in both directions, opened the selected order, and restored the exact stage link and selected order on Back. Fixtures include a 16-order archive and a ten-ring order. The stage and index use the authorized order snapshot and show the additional ring count. The browser checked the full-width Order Details journey, order summary and individual ring specifications. Scoped ESLint and 39 focused Node tests passed. TypeScript still reports the four existing diagnostics outside these screens. [Customer QA gallery](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html)

## Orders · Larger collections and payment detail

Edge used controlled responses for 5, 6 and 16 orders, including 12 results on the first page and four on the second. The larger history includes 5-, 6- and 10-ring orders. The ten-ring preview shows four images and the remaining count. The full order displays all ten rings on desktop and phone. For orders of 3, 4, 5, 6 and 10 rings, the browser opened specifications for the exact last ring and checked for horizontal overflow. [Customer QA gallery](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html)

At 320, 390, 1440 and 1920 px, Edge checked the pinned current version against the prior version, opened pending and paid transactions, checked the receipt PDF action, and verified focus and scroll restoration. Scoped ESLint and 39 focused Node tests passed. The repository still reports the four existing TypeScript issues in Consultation, Public Ring Estimate, Published Ring Designer and Guest Session Client.

## S4 Studio owner checks

Pending manual verification. No automated tests, build, browser automation or captures were performed in S4.

- Orbit and zoom an Original ring and a catalog preset. Change material, stones, engraving options and steps. Confirm the same view, attachments and toolbar position. Switch between 3D, On Hand and On Model while image assets are loading.
- Scroll separate steps and editing screens, including gemstone configuration and placement and each engraving service. Change options, cancel an editor and revisit a step. Confirm the appropriate starting or previous position, then open and close Keepsake and check its opener and exact panel scroll.
- Try a tablet, a narrow viewport, a short desktop and reduced motion. Verify that each ruler step and panel footer is reachable, disabled actions are inert, and rapid step changes do not leave overlapping motion or stale focus.
- Confirm that ordinary saves are quiet and Save draft acknowledges a successful write in place. Check a failed storage write and a stale draft in two tabs. Compare a clean placement tool with an actual uncommitted position on departure. Review a Custom draft and a Preset without submitting either.

## Living Pavilion backdrop restoration

Source review confirmed the existing landscape and portrait files show the curtain and stone plinth. Desktop placement uses the source focal point and the current preview column. Browser review is pending for the title, ring and toolbar at desktop, tablet and phone sizes.

## F4 Studio owner checks

Pending manual verification. No runtime checks or captures performed in F4.

- Open Original and a preset from Product Detail. Confirm the selected revision or preset options survive navigation and reload under the same account.
- Change material, place a stone, edit size and switch views. Check model orientation, the six-step Original ruler, centered selector, toolbar and reachable settings footer at desktop, tablet and mobile widths.
- Wait for autosave, then use Save draft twice. Expect no persistent success label, acknowledgement on explicit saves and no step change. Verify conflict and storage failure recovery in a disposable draft.
- Leave an unapplied placement and cancel. Check focus restoration, then confirm applied and saved edits do not cause a redundant leave prompt.
- Check text alone, fingerprint, SoundWave and supported combinations. Only eligible signatures should offer Memory. Verify deferred design, explicit save, return, template change confirmation and independent signature visibility.
- Review a custom concept and a purchase-eligible preset. Confirm assessment versus catalog actions without placing an order. Repeat step navigation with reduced motion and keyboard only.

## Scroll recovery and route placement

- The Explore Roseraie link initially moved to 0 px, then ScrollTrigger restored the departing document's 2413 px coordinate. All three repeats stayed at 0 px after resetting the measurement cache. Edge also verified the section hash, Back and Forward at 1440, 390 and 320 px.
- With repeated catalog failures, Assembly kept its timeline and the poster opacity followed forward and reverse scroll. With a failure on the initial request only, the published 3D rings loaded on the automatic retry and the canvas tracked the same poses in reverse. [Browser results](../../coverage/scroll-recovery/browser-results.json)
- The signed-in navbar used a 15 px Menu label and a circular gold avatar. Edge measured the compact shell within the viewport at 1440, 390 and 320 px. The smallest width uses the existing accessible icon control. [Desktop](../../coverage/scroll-recovery/navbar-1440.png) · [320 px](../../coverage/scroll-recovery/navbar-320.png)

## Landing scroll rhythm

- The Gallery overview regression used the height of the whole Gallery for artwork inside both stacked panels. The fix sizes each artwork to its own panel and clips it during the reveal. Edge rendered the overview, first morph and Roseraie at 1877 × 1060 and 1440 × 900, then returned to the same overview. At 390 and 320 px the static layout kept the art inside each panel with no horizontal overflow. The desktop handoff kept Gallery covered at door closure, revealed it during departure and reversed the reveal. [Overview screenshot](../../coverage/landing-packaging-review/roseraie-1877-0.012.png) · [Rendered bounds and handoff](../../coverage/landing-packaging-review/gallery-layout.json)
- The 22 December OBS recording showed long rests at the delivery van, Gallery overview, Atelier handoff and sealed envelope, followed by short bursts of movement. The revision changes the distance each action gets on the page. It keeps the existing scroll owner, preserves the physically correct Assembly cues and leaves the tap opening available on mobile.
- The first retiming reduced exactly stationary intervals from 30.8% to 0 over 1,024 equal scroll increments and brought the peak normalized pose speed from 4.27 to 1.68. The packing follow-up uses a longer physical runway. It gives the lid roughly twice its earlier distance and the box crossing into the cargo bay more than four times its earlier distance. The departure stays shorter than the individual loading actions. Edge checked the 3D poses and reverse seat contact again at 1440 and 390 px. [Packing frames](../../coverage/landing-packaging-review/packing-frames.jpg) · [Pose checks](../../coverage/landing-packaging-review/v8-checks.json)
- Edge on localhost with software WebGL captured 21 actual 3D poses each at 1440 × 900 and 390 × 844, including stone contact, ring placement, box closure, cargo clearance and the Gallery arrival. The reverse checkpoint returned to the same open-box pose. Focused ESLint and TypeScript passed. [Pose measurements](../../coverage/landing-scroll-pace/assembly-stages.json) · [Curve samples](../../coverage/landing-scroll-pace/assembly-curve.json)
- A repeated wheel input moved from delivery through Gallery to Atelier and returned to the overview. All 33 Gallery transition frames kept the panels disjoint. The lead panel kept growing through the first reveal. Opening an exhibit still reached its public collection and cleared the Gallery trigger. [Browser results](../../coverage/landing-scroll-pace/gallery-journey.json) · [Recording](../../coverage/landing-scroll-pace/delivery-gallery-atelier.webm)
- The desktop curtain advanced and retraced the same reveal. The desktop envelope used 945 px at 900 px viewport height. Ten equal scroll steps advanced the envelope, seal or poster at every checkpoint, and reversing the scroll restored the poster's rotation. At 390 px with touch and 320 px with reduced motion, the envelope opened on tap without horizontal overflow. Frame-rate testing on production hardware remains open. [Memory measurements](../../coverage/landing-scroll-pace/memory-final/frames.json)

## Luminous Atelier V2 · Phase 01

Edge rendered both design origins at the seven specified viewport sizes with reduced motion and checked the 320 and 390 px prompt using touch emulation. The full 604-test run and the targeted 14-test rerun cover the preset handoff, account destination, original draft scope and expiration. [Phase 01 architecture and verification](LUMINOUS_ATELIER_V2_PHASE_01.md)

## On Hand and On Model skin tone

- Edge rendered the three existing photographs from the public Bar Ring PDP at 1440 × 900, 390 × 844 and 320 × 844 px. The comparison sheets show all seven anchors before and after. The final review inspected pores, knuckles, nail beds, finger gaps, hairline, eyes and lips at original size and at the viewer's zoom and fullscreen settings. The revised hand matte excludes the warm cast shadow between the fingers and beneath the thumb. [Before](../../coverage/skin-tone/browser-before.png) · [After](../../coverage/skin-tone/browser-after.png) · [Masks and details](../../coverage/skin-tone/mask-boundary-review.png) · [Fullscreen](../../coverage/skin-tone/fullscreen-comparison.png)
- Browser checks verified tone retention through Hand, Female and Male, zoom and fullscreen. Home, End, rapid input events and mobile taps retained the final value. White, yellow and rose gold still rendered as separate configured images. Returning to 3D kept the selected material. The reduced-motion runs kept the same controls and completed view switches. The Signet regression checked normalized ring placement across viewport sizes and zoom. [Desktop](../../coverage/skin-tone/after-1440.json) · [Mobile](../../coverage/skin-tone/after-390.json) · [320 px](../../coverage/skin-tone/after-320.json) · [Signet](../../coverage/skin-tone/signet-390.png)
- The 24 updates per pose produced zero pricing or AI API requests, master or mask fetches, master or mask decodes and GLB fetches. The configured ring image URL stayed stable while the slider moved. The guest Buy Now fixture reached Checkout with the correct ring, size and NONE personalization after changing tone, portrait and zoom. Its cart request contained no presentation fields. [Guest purchase fixture](../../coverage/skin-tone/model-checkout.json)
- Normal previews measured 1152 × 768 on desktop and 768 × 512 on mobile. All three desktop fullscreen views and the viewer's highest zoom used 1536 × 1024. Each active full-size scene owns roughly 12 MiB for its source and output buffers, plus approximately 4 MiB for its coverage and active-pixel buffers. Browser decode caching is capped at two photo and mask pairs. Native canvas and decoder memory are separate from the Chromium JS heap.
- Four focused tests cover master and region alignment, protected pixels, clipped channels, the exact midpoint and continuous anchors. All 595 unit tests passed. Focused ESLint, TypeScript and the Webpack production build passed. [Rendering implementation and changed files](ON_MODEL_PHASE_2.md#skin-tone-photorealism) · [Unit output](../../coverage/skin-tone/unit-tests.log) · [Production build](../../coverage/skin-tone/build.log)

Times are from the slider input event to Canvas 2D submission in Edge with software WebGL. Each cell shows median / p95 milliseconds for 24 updates.

| Browser run | Hand | Female | Male |
| --- | ---: | ---: | ---: |
| 1440 px · prior implementation | 41.7 / 56.4 | 40.7 / 51.7 | 43.2 / 50.8 |
| 1440 px · revised | 41.9 / 47.6 | 42.8 / 50.2 | 45.3 / 51.8 |
| 390 px · revised | 32.9 / 83.3 | 32.8 / 42.4 | 27.5 / 46.9 |

The 33 ms desktop target was not met in this browser run. In a separate Node 22 grading probe, hand processing took a median of 3.3 ms at 768 px, 7.8 ms at 1152 px and 13.9 ms at 1536 px. Four cycles through the views with forced collection increased the measured JS heap from 59.9 to 59.9 MiB at one decimal, approximately 75 KiB. This small sample does not establish long-session or native GPU memory behavior. Real-device browser measurements remain open.

## Customer rebrand · Orders and Guest Tracking

Orders uses approximately 91% of the desktop viewport at 1280, 1440 and 1920 px. Artwork is visible inside every order. The desktop check measured the alignment between the large left portrait and the two neighboring orders. Each caption distributes the status, ring names and order action vertically. A single filtered result spans both desktop columns. [Desktop 1920](../../../.workspace-artifacts/customer/orders-gallery-2026-12-26/orders-1920.png) · [Desktop 1440](../../../.workspace-artifacts/customer/orders-gallery-2026-12-26/orders-1440.png) · [One result](../../../.workspace-artifacts/customer/orders-gallery-2026-12-26/orders-filtered-1440.png) · [Mobile 390](../../../.workspace-artifacts/customer/orders-gallery-2026-12-26/orders-390.png) · [Pending](../../../.workspace-artifacts/customer/orders-gallery-2026-12-26/orders-loading-desktop.png)

Edge used isolated order fixtures at 1280, 1440, 1920, 390 and 320 px. It checked that all four render images loaded for three orders, including both rings of the paired order. Search, filtering, direct order links, keyboard focus restoration, mobile touch, reduced motion, guest verification, retry and empty orders passed. Guest summaries without design information showed the neutral ring artwork. [Guest verification](../../../.workspace-artifacts/customer/orders-gallery-2026-12-26/guest-otp-390.png)

Targeted ESLint and all seven order gallery tests passed. The existing TypeScript errors in Consultation, Public Ring Estimate, Published Ring Designer and Guest Session Client remain. [Screen plan](CUSTOMER_REBRAND_PLAN.md)

## Customer rebrand · Order Details

Edge rendered the silk backdrop and the rebuilt order details at 1920, 1440, 390 and 320 px using deterministic local responses. It verified both ring portraits, the current progress step, the itemized summary and its section link. It also exercised email verification and opened an order as a verified guest at 1440 and 390 px. Guest orders use neutral artwork when only the ring name is available. [Orders](../../../.workspace-artifacts/customer/order-details-2026-12-26/orders-1440.png) · [Desktop details](../../../.workspace-artifacts/customer/order-details-2026-12-26/order-detail-1440.png) · [Mobile details](../../../.workspace-artifacts/customer/order-details-2026-12-26/order-detail-390.png) · [Loading](../../../.workspace-artifacts/customer/order-details-2026-12-26/order-detail-loading-1440.png) · [Guest detail](../../../.workspace-artifacts/customer/order-details-2026-12-26/guest-order-detail-390.png)

For an order awaiting the initial payment, the read response enabled the QR action next to the deposit amount. [Initial payment](../../../.workspace-artifacts/customer/order-details-2026-12-26/order-detail-deposit-1440.png)

Targeted ESLint and the gallery, guest, timeline and payment suite passed. A wider run passed 74 of 75 tests. The failing Account Orders case expects a pending Memory card on the ring response, outside the layout changes. The same four existing TypeScript diagnostics remain. Browser checks used fixture orders without submitting any transactions.

## Customer rebrand · Orders and Order Details refinement

The browser verified the lead order and all ring portraits at desktop and mobile widths. At 1440 px, five results use a 1–2–2 layout and six results use a 1–2–3 layout. The six-result check opens the fifth order by keyboard and verifies focus restoration on Back.

Order Details checks include the active production milestone, both ring images, the itemized summary, document navigation, the initial payment action and guest OTP entry. The local responses use test records and involve no production payment. Focused ESLint and 28 order, timeline, guest and payment tests passed. TypeScript reports the four pre-existing diagnostics documented above.

The initial gallery included 26 desktop and mobile images for Orders, Order Details and Guest Tracking. Edge verified the image paths, filters, dialog navigation and keyboard focus at 1440 and 390 px. [Initial Orders capture](../../../.workspace-artifacts/customer/orders-exhibition-2026-12-26/milestones/orders-1440.png)

## Customer rebrand · Product-first Orders

The visual revision restores the paired Orders composition and removes the large status illustration. The order photos provide scale and material. The invoice, activity and progress use the same neutral palette with one brass progress accent. [Orders captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#orders)

Edge checked test orders at 320, 390, 1440 and 1920 px. The five- and six-order layouts, keyboard open and Back focus, initial payment action, itemized price review and verified guest reads passed. A dev-only invalid script interrupted one mobile capture. A separate run passed at the same width and produced the replacement evidence. The local gallery verified all 26 links and keyboard controls at 1440 and 390 px.

## Order Details · Status and payment hierarchy

Edge rendered test orders at 320, 390, 1440 and 1920 px. The financial summary precedes the ring list at every width. The checks covered the current milestone, the first payment action, the paid completed state, document navigation and the price breakdown. Guest verification and order details passed at 390 and 1440 px. The local gallery verified 11 captures plus keyboard navigation. [Order Details review capture](../../../.workspace-artifacts/customer/orders-exhibition-2026-12-26/milestones/review-1440.png)

Focused ESLint and the 28 existing order, guest, timeline and payment tests passed. Rendering used local fixture responses.

## Order Details · Glacier journey

The order status remains the lead. The illustrated, connected journey uses the currently recorded stage. At 320, 390, 1440 and 1920 px, browser checks verified that all visible connectors meet their neighboring settings, the production step is marked current, and both ring thumbnails follow the financial summary. The first-payment and completed examples cover the start and end of the journey. The paid indicator uses fixture invoice and quote amounts. Guest detail and document navigation were also exercised. [Glacier order detail capture](../../../.workspace-artifacts/customer/orders-exhibition-2026-12-26/milestones/glacier-1440.png)

Focused ESLint and 28 existing order, timeline, guest and payment tests passed. The browser used local fixture responses.

## Order Details typography

Edge checked Order Details at 320, 390, 1440 and 1920 px with local order fixtures. The financial summary labels and values stayed aligned, and the connected milestones met at their centers. At 320 px the Receiving label fit on one line. The captures cover initial payment, production, completed and guest examples. Focused ESLint and all 28 order-related tests passed. TypeScript reported the same four existing diagnostics listed above. [Typography capture](../../../.workspace-artifacts/customer/orders-exhibition-2026-12-26/milestones/typeset-1440.png)

## Order Details · Midnight opening and full-page review

Edge rendered the status and progress ribbon, the grouped financial summary, the invoice and event panel, and both ring previews at 320, 390, 1440 and 1920 px. The runs checked the initial-payment action, completed order balance, price disclosure, document anchor and verified guest access with fixture responses. The development server interrupted one completed capture with an invalid script. It passed on a repeat in a fresh tab. The gallery check verified all 11 image links, scrolling in the original-size viewer, keyboard navigation and focus return at 390 and 1440 px. Focused ESLint and 28 related tests passed. TypeScript reported the same four existing diagnostics. [Full-page order detail captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-details)

The documents redesign places the invoice reference and PDF beside its itemized charges at 1440 and 1920 px. Activity follows the documents in a full-width band that grows with its events. Edge verified one event at 390 and 1440 px, two events at 320 and 1920 px, newest-first ordering and the spacing below the last event. The full-page captures were refreshed. Focused ESLint and the four timeline tests passed. TypeScript reported the same four existing diagnostics.

## Your Design and order documents

Edge rendered the two-ring design and version history at 320, 390, 1440 and 1920 px using isolated fixtures. The checks covered manual keyboard activation of the history tab, the earlier version's distinct size, the second ring's material and matching URL, and the return to Order Details. Account quote review, payment details and receipt were exercised through the storefront, including the matching transaction ID in the fixture download. Guest invoice and receipt passed after email verification at 390 and 1440 px. All 15 gallery links, original-size viewing and focus return passed in Edge. Focused ESLint and 29 related tests passed. TypeScript reported the four previously recorded errors. [Your Design captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#your-design) · [Order document captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-documents)

The Customer Web gallery now gathers 51 current captures in a single index, with linked groups and viewport filters. Edge verified the image dimensions and paths, original-size viewing, keyboard navigation and focus return at 390 and 1440 px. [Customer Web gallery](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html)

The document follow-up uses the same order screen for quotes, payment details, guest invoices and receipts. Edge checked that Order Details remained mounted, that closing restored the opening control and scroll offset, and that browser Back and Forward and a direct receipt link resolved the correct transaction. The existing payment link focused the inline payment section. Verified guest fixtures exercised quote, invoice and receipt overlays at 390 and 1440 px. The gallery shows the dialogs at viewport size. Focused ESLint and 39 related tests passed. TypeScript reported the four previously recorded errors. [Document captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-documents)

## Unified transactions and inline quotes

Edge rendered account transactions at 320, 390, 1440 and 1920 px using order fixtures. The transaction amount appears once. Pending payments show status and refresh, while issued receipts appear with the exact PDF download in the same dialog. The earlier receipt URL opens that transaction directly. Back and Forward and keyboard dismissal preserve the verified order and return focus. The 390 and 1440 px runs covered guest verification, inline payment activity and a receipt read when payment metadata omitted the reference. The active quote stays under the next action and requires acknowledgement before the confirmation button is enabled. Its totals and breakdown are available in Order Summary. Returning from an open quote goes directly to the order list. Focused ESLint and 39 tests passed. TypeScript reported the four previously recorded errors. The browser runs used fixtures for payments and did not submit a live charge. [Payment and document captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-documents)

## Order Details · flexible ring gallery and document tabs

The order summary holds the current total, price breakdown, transactions and earlier quotes where available. The accounting fixture has one place for invoice line items and one PDF action. Edge passed layout checks at 320, 390, 1440 and 1920 px and verified keyboard navigation between the activity and production tabs. Guest verification and Order Details passed at 390 and 1440 px. Three and four rings fit at 1440 px. Four rings stack at 390 px. Each fixture opened the exact design of its last ring. Three- and four-ring fixtures exercise the read-side presentation. The current Gateway create-order DTO caps the selected drafts and their revision guards at two. [Full-page gallery](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#order-details)

## Ring specifications in Order Details

Edge checked the specifications dialog at 320, 390, 1440 and 1920 px with order fixtures. The specification of each ring and the earlier version's distinct size load from the selected ring's read. The tests covered keyboard tabs, Escape and opener focus, a failed read followed by a successful retry, and the Studio shortcut's in-place message. The order URL remains stable while viewing specifications or history. The Gallery contains the current specification and expanded history at each tested width. [Ring specifications captures](../../../.workspace-artifacts/customer/galleries/Memora-Customer-QA/index.html#your-design)

## Golden Thread checkout and storefront navigation

- The live public Product Detail showed the revised Lunar spacing and no horizontal overflow at 1440, 390 and 320 px. [Price ticket desktop](../../coverage/checkout-golden-thread/price-ticket-1440.png) · [Price ticket mobile](../../coverage/checkout-golden-thread/price-ticket-390.png)
- Home, Collections, About, Cart, Orders and Profile mounted the same Luminous navbar. The browser opened each menu, closed it with Escape and checked the action row at 1440 and 390 px. The checkout frame used its focused header without a second menu. [Navbar results](../../coverage/checkout-golden-thread/browser-navigation-results.json) · [Mobile Orders](../../coverage/checkout-golden-thread/navbar-orders-390.png)
- Edge exercised Details, Review & Pay and simulated Complete at 1440, 390 and 320 px with a fixture cart and the real local phone preview endpoint. These runs checked blank optional email, a wrong and correct code, focus, editing without losing contact details, pickup, and one simulated reference after repeated activation. At 390 px the test changed the phone number, completed another phone challenge and selected a delivery address from the stubbed delivery lookup. No order or payment write was made. [Details](../../coverage/checkout-golden-thread/details-1440.png) · [Review desktop](../../coverage/checkout-golden-thread/review-1440.png) · [Review with delivery](../../coverage/checkout-golden-thread/review-390.png) · [Complete](../../coverage/checkout-golden-thread/complete-390.png) · [Animation frame](../../coverage/checkout-golden-thread/motion-390.png)
- The demo passed the same pickup and review checks at 1920, 1366, 1280, 1024, 768, 430 and 360 px, including a 666 px high viewport at 1024 px. [Responsive checkout results](../../coverage/checkout-golden-thread/browser-demo-results.json)
- The production Webpack build returned `404` for the preview phone endpoint. In a loopback production browser run, fixture API responses exercised mandatory guest email verification, zero placements during Details, one order write and one PayOS initialization, pending state, matching payment confirmation, invoice balance and receipt recovery after reload. [Confirmed fixture](../../coverage/checkout-golden-thread/confirmed-1440.png) · [Production browser results](../../coverage/checkout-golden-thread/production-results.json)
- Focused ESLint and TypeScript passed. The Node 22 suite passed all 591 tests, including session scope, exact amount and stage binding, account and guest checkout return paths, and payment reconciliation. [Unit output](../../coverage/checkout-golden-thread/unit-tests.log) · [Build output](../../coverage/checkout-golden-thread/build.log)
- [Mobile checkout recording with the completion animation](../../coverage/checkout-golden-thread/completion-demo.webm)
- Live SMS, delivery eligibility, actual PayOS settlement and production promotion application were outside the verified fixture runs. The email requirement and promotion gaps are recorded in the [Gateway handoff](GUEST_CHECKOUT.md#golden-thread-checkout).

Changed owners include the checkout route, CartPlaceOrder, CheckoutFrame, CheckoutProgress, CheckoutSummary, CheckoutReviewDetails, CheckoutComplete, the existing first-deposit views and PayOS return wiring, and the checkout phone preview contract and handler. The shared CSS for lunar-ticket, preset-product and checkout owns the spacing. The storefront navigation policy selects the existing shared visual treatment.

## Lunar pricing synchronization and preset quote freshness

- The 30-second deadline came from the Product Detail client cache. A matched estimate and its Lunar preview stayed visible after 36 idle seconds in Edge on the live public catalog. Checkout actions still revalidated the older estimate. In the purchase fixture, an unchanged recheck continued without an extra confirmation and a changed recheck paused for explicit approval.
- Product Detail, Checkout and Edit ring used the same original amount, savings and preview total for a matching quote. Edge followed Buy Now into Checkout, opened Edit ring, and returned to Checkout at 1440 and 390 px. The purchase fixture recorded one cart write per scenario at the Gateway quote amount. Client fixture checkout did not submit an order. The public Product Detail also rendered at 320 px. [Interaction results](../../coverage/pdp-lunar-ticket/interaction-results.json) · [Live Product Detail](../../coverage/pdp-lunar-ticket/synced-live-pdp-1440.png) · [Checkout](../../coverage/pdp-lunar-ticket/synced-checkout-390.png) · [Edit ring](../../coverage/pdp-lunar-ticket/synced-edit-390.png)
- The Gateway's public estimate still supplies the base pricing breakdown without an applied promotion. The proposed figures use the shared development-only preview calculation. Checkout continues to show the actual order estimate and deposit separately, and the payment flow uses the existing server contract.
- Focused ESLint, TypeScript and all 590 unit tests passed, including preview arithmetic and isolation from scheduled editorial mode. [Unit output](../../coverage/pdp-lunar-ticket/synced-unit-tests.log)

## Compact Lunar ticket and contextual Product Detail validation · 2026-12-18

- The existing Product Detail handlers still submit the exact selected variant, size, compatible gemstone options and personalization package with a verified estimate. The UI validates the size, each required or incompatible gemstone setting, and the published personalization choice. Catalog-backed materials use an available default. An unavailable catalog or a product without a purchasable variant keeps the existing disabled state. Free-text engraving has no purchasable preset contract.
- `product-detail-page.tsx`, `preset-size-wheel.tsx` and `preset-product.module.css` own field messages, single-target focus, scroll clearance and the compact ticket. `lunar-ticket-header.tsx` uses `lunar-campaign.ts` for scheduling and preview copy. Its champagne surface uses the existing editorial serif, navy price and ruby CTA. `on-hand-calibration.ts` updates the portrait landmarks and camera angle for both supported GLBs.
- The 5% figure is an editorial preview in development. An editorial window outside development has the seasonal header without a percentage. An inactive window uses the regular ticket. The deployed Estimate API continues to return the quote total and existing price components. Live promotion eligibility, original amount, discount amount, expiry, payable total and authorized deposit still require an authoritative Gateway contract. No promotional values are derived from the example.
- A local production-mode browser run verified the scheduled editorial header, then advanced past the end of the window. The header cleared in the same tab and the displayed quote amount matched the original. [Editorial ticket](../../coverage/pdp-lunar-ticket/editorial-ticket.png) · [After expiry](../../coverage/pdp-lunar-ticket/expired-editorial-ticket.png)
- Edge checked widths of 1920, 1440, 1280, 1024, 768, 430, 390, 360 and 320 px. At 1440 × 900 the ticket measured 299 px before and 262 px after, and the viewer grew from 347 px to 364 px in the recorded runs. At 390 × 844 the ticket measured 299 px before and 238 px after, and the viewer grew from 355 px to 374 px. The foil effect paused offscreen and in a hidden document, respected reduced motion and retained its timeline after configuration changed. [Layout measurements](../../coverage/pdp-lunar-ticket/layout-results.json) · [Desktop before](../../coverage/pdp-lunar-ticket/before-1440.png) · [Desktop after](../../coverage/pdp-lunar-ticket/after-1440.png) · [Mobile before](../../coverage/pdp-lunar-ticket/before-ticket-390.png) · [Mobile after](../../coverage/pdp-lunar-ticket/after-ticket-390.png)
- Catalog and checkout fixtures covered multiple missing fields, logical focus order, existing keyboard size navigation, no scroll for a visible field, native mobile scrolling, immediate error removal and a single long-value quote. The quote expired in the browser clock test and a revised amount required explicit approval. Buy Now reached Checkout with the returned draft. Add to bag returned one toast and View bag. Repeated clicks caused one cart write per successful fixture scenario and zero writes while invalid. [Browser results](../../coverage/pdp-lunar-ticket/interaction-results.json) · [Mobile validation](../../coverage/pdp-lunar-ticket/validation-390.png) · [Multiple required fields](../../coverage/pdp-lunar-ticket/required-fields.png)
- Both calibrated portraits rendered with the published Bar and Signet models, and both switched back to On Hand. [Bar](../../coverage/pdp-lunar-ticket/fit-bar-female.png) · [Signet](../../coverage/pdp-lunar-ticket/fit-signet-male.png)
- Focused lint, TypeScript, the Webpack production build and all 589 existing unit tests passed. [Build](../../coverage/pdp-lunar-ticket/build.log) · [Unit tests](../../coverage/pdp-lunar-ticket/unit-tests.log)

## Checkout SMS preview and Signet gallery · 2026-12-18

- Edge used fixture carts and real local preview requests at 1440, 390 and 320 px. Place order rejected missing contact details and unverified numbers. The server rejected an incorrect code. Editing the number cleared verification. The correct code opened Deposit preview with zero commerce writes, and returning restored the contact and pickup selection. [Checkout](../../coverage/pdp-shopping-v2/checkout-sms-1440.png) · [Deposit preview](../../coverage/pdp-shopping-v2/deposit-sms-preview-390.png)
- Local endpoint calls verified origin checking, resend cooldown, phone binding, required name and prevention of reusing a consumed preview challenge. The browser verified Store pickup's missing-configuration state. The customer Gateway has no live checkout SMS or store-details endpoint.
- The live public catalog rendered Signet Fingerprint Classic in both portraits on desktop and the female portrait at 390 px. The Bar Ring still rendered its portrait. The shopping-benefits strip stayed above the price while editing from checkout at 1440, 390 and 320 px. [Signet desktop](../../coverage/on-hand/signet-on-model-1440.png) · [Signet mobile](../../coverage/on-hand/signet-on-model-390.png) · [Benefits in edit mode](../../coverage/on-hand/benefits-checkout-edit-390.png)
- Focused ESLint and TypeScript passed. All 589 unit tests passed with explicit TypeScript stripping under Node 22.17. [Test output](../../coverage/pdp-shopping-v2/checkout-sms-unit.log)

## On Model Phase 2 pilot

Edge checked the calibrated Bar Ring portraits, responsive gallery rail, shared skin control, captured gemstone placement and failure recovery. A guest fixture verified Buy Now navigation with the product configuration and no presentation fields. [Pilot evidence](ON_MODEL_PHASE_2.md)

## Signet Fingerprint Classic On Hand

Edge opened the published Aurelia product and checked that the calibrated ring stayed centered through zoom at 1920, 1440, 390 and 320 px. [Desktop](../../coverage/on-hand/signet-1920.png) · [Mobile](../../coverage/on-hand/signet-390.png)

## On Hand fit and Lunar dev entry · 2026-12-18

The Bar Ring uses the photographed finger center, local axis and measured width. Edge verified alignment before and after zoom at 1920, 1440, 390 and 320 px. The On Hand browser regression also covered three metals, both gemstone settings and fullscreen. [Previous fit](../../coverage/on-hand/fit-before-white.png) · [Desktop correction](../../coverage/on-hand/fit-1920.png) · [Mobile correction](../../coverage/on-hand/fit-390.png)

The labelled Lunar preview is visible on eligible development pages loaded without a query. Production still requires the bounded editorial schedule and uses the existing price paths.

## Lunar New Year 2027 presentation · 2026-12-18

The discovery ribbon and compact notes share the seasonal schedule. The proposed 5% appears only in a labelled development preview. [Runtime evidence and Gateway gaps](LUNAR_NEW_YEAR_2027.md)

## On Hand Phase 1 · 2026-12-18

The Bar Ring pilot passed browser checks for the continuous mask, three materials, both gem settings, fallback, fullscreen and touch emulation. The shared product stage preserves the original 3D mode. Production rollout remains gated. [Source audit, evidence and limitations](ON_HAND_PHASE_1.md)

## Purchase feedback and cart badge

| Presentation | Cases |
| --- | --- |
| Toast | Confirmed Add to bag, copying a ring at the same estimate, adding a shared design, confirmed guest size updates and copying the consultation phone number. Add to bag includes a View bag action. |
| Inline | Required size, incompatible or unavailable gemstones, expired or changed quotes, login and stock requirements, uncertain cart writes, repriced copies, partial removal, and order or payment recovery. These messages stay with the affected control and retain their existing review and retry actions. |
| Control state | Progress that lasts only while an action runs remains on the corresponding button or quote line. |

The navbar applies an acknowledged draft ID to the current cart count and reconciles it through an actor-scoped read. Duplicate IDs count once. The gallery hides its native scrollbar and keeps vertical chevrons, keyboard access and native scrolling. [Browser verification](../../coverage/pdp-shopping-v2/notifications.json)

Edge verified the Solid Gold `#D5B780` badge with a semibold Navy numeral, Navy selection styling and the Ruby CTA at 1440 × 900 for a guest and 390 × 844 for an account. Cart and quote requests used isolated fixtures. The count appeared before cart readback and persisted after reload. [Desktop](../../coverage/pdp-shopping-v2/cart-toast-guest.png) · [Mobile](../../coverage/pdp-shopping-v2/cart-toast-account.png)

## Porcelain and product gallery refinement

The shared page background, including the checkout shell, is `#F8F6F1`. The PDP rail shows 3D followed by four configured views captured at quarter-turn intervals around one orbit. The existing renderer queue keys captures by configuration and angle and regenerates them when material or stones change. The viewer is larger, the price ticket is more compact, and Get Advice sits with the Chat with AI tab.

The benefit strip precedes the price. Free home delivery is scoped to eligible Ho Chi Minh City addresses under the recorded `FREESHIP_HCM` rule. 24/7 support is attributed to MEMORA AI where consultation is enabled. The polishing tile links to the existing warranty table and displays the free lifetime claim only when the same lifetime care publication policy is on.

Edge on Turbopack verified the shared background on eight light-page routes and the gallery controls at 390, 360 and 320 px. Four decoded captures had distinct hashes. Selecting each thumbnail displayed its corresponding capture, and changing metal regenerated the photos while keeping the current angle selected. The advice dialog restored focus on dismissal. The final browser run reported no errors. TypeScript and scoped ESLint passed.

The PDP purchase accent is `#873438`, and prices use the existing Cormorant Garamond at weight 500. The measured viewer leaves room for the breadcrumb, benefits and ticket. Edge verified the complete left column fits with a 16 px bottom inset at desktop viewport heights of 1080, 900, 768, 720 and 640 px. It also confirmed the column stayed below the navbar when pinned. A 480 px viewport retained normal page scrolling. [Price and viewport check](../../coverage/pdp-shopping-v2/price-viewport.json) · [Updated desktop](../../coverage/pdp-shopping-v2/price-viewport-1440.png)

[Desktop](../../coverage/pdp-shopping-v2/porcelain-desktop.png) · [Mobile](../../coverage/pdp-shopping-v2/porcelain-mobile.png) · [Browser checks](../../coverage/pdp-shopping-v2/gallery-porcelain.json)

## Product Detail Shopping Experience V2 · 2026-12-17

### Turbopack navigation follow-up

The running dev server returned HTTP 404 for published product links because its generated routes omitted `/collection/[id]/[productId]`. Restarting it from a fresh generated dev cache restored the route on port 5176. `consultation-launcher.tsx` gives the global chat trigger and dialog a shared stable ID. On the restarted dev server, all 15 published links across Aurelia, Rose Memory and Nocturne returned 200. Edge followed a link from each collection, rendered the PDP, opened and dismissed chat with Escape, and restored focus without a hydration error. The live estimate route returned 200 after the initial compilation warmed. [Navigation evidence](../../coverage/pdp-shopping-v2/live-navigation.json) · [Recovered PDP](../../coverage/pdp-shopping-v2/pdp-dev-recovered.png)

### V2 verification

The HTML preview informed the visual layout. The application uses the existing catalog, 3D viewer, quote, auth and order integrations. [Changed files, motion and backend mapping](PDP_SHOPPING_V2.md)

| Verification | Outcome |
| --- | --- |
| Desktop and mobile composition | Edge checked 1920×1080, 1440×900, 1366×768, 1280×720, 1024×640, 768×700, 430×932, 390×844, 360×640, 320×568 and 1440×470. The price ticket sits below the desktop viewer. Mobile puts configuration before the ticket. The measured rail releases on a short desktop viewport. |
| Configurator and price | Two standard gemstone settings can be selected independently. An incompatible stone clears on the relevant material change and an unaffected setting survives. Size taps, drag, arrow keys and the stepper update selection. A delayed estimate could not overwrite a newer quote. Free text remained disabled. Edge also checked switching between configured images and 3D, resetting the viewer and hiding the mobile price jump during page-scale zoom. |
| Discovery, consultation and Studio | The fixture checked the Memory tabs and five envelope choices, consultation dialog dismissal with restored focus, and the Studio sign-in destination including the selected size and engraving. No camera permission was requested from the Web AR introduction. |
| Purchase regression | Five Edge scenarios passed, including guest pickup and delivery, signed-in No engraving, exact draft edit, updated quote acceptance, and retry or Orders recovery after an uncertain response. Pending or mismatched fixtures did not confirm payment. Two Add to bag clicks made one fixture write. |
| Storefront smoke | Landing and Collections returned 200 with the existing navbar and reduced-motion scroll policies. |
| Automated | 586 unit and route tests passed. Scoped ESLint, TypeScript and the isolated production Webpack build passed. The isolated build avoided the active dev server's generated type cache. |

[Desktop](../../coverage/pdp-shopping-v2/desktop.png) · [Mobile](../../coverage/pdp-shopping-v2/mobile.png) · [Envelope examples](../../coverage/pdp-shopping-v2/envelopes-mobile.png) · [PDP assertions](../../coverage/pdp-shopping-v2/browser.json) · [Checkout assertions](../../coverage/pdp-shopping-v2/results-all.json) · [Build log](../../coverage/pdp-shopping-v2/build-isolated.log)

Certified stock, real order placement, PayOS, physical scanning and native keyboard behavior need further verification in an authorized environment. One intermediate browser run reported a React hydration warning. The final PDP run completed without browser errors. The promotion surface remains off without authoritative data. Hotline copy and phone actions depend on configured official contact details.

## Checkout contact, verification and receiving · 2026-12-17

Phase 2 was implemented on `dev` at `065de4a9`. The tests used Edge on the local production build with isolated catalog and commerce responses. [Business rules and API mapping](GUEST_CHECKOUT.md#checkout-contact-verification-and-receiving)

| Check | Result |
| --- | --- |
| Contact and email, 320–390 px | Empty and malformed submission focused the first invalid input with no order write. Correcting fields cleared their errors. A Vietnamese name and international phone reached the order endpoint in normalized form. OTP placement, complete-code paste, invalid code, expired challenge, resend, rate limiting and email-identity changes passed. |
| Delivery, 390 px | Arrow and Enter selected an address. Empty and unavailable search, outside coverage, switching away during a delayed lookup, expired proof, changing an address and restoring a still-current proof passed. The delivery order sent the exact reviewed address and proof. |
| Quote and recovery, 1280 and 1024 px | A price conflict waited for explicit acceptance of the new total. Contact, pickup and verified email remained available. Duplicate clicks produced one request per action. A retry after an uncertain response sent the same command and ticket. Reload directed the customer to Orders and blocked a fresh placement. |
| Desktop, account and payment | PDP Edit ring returned to the exact guest draft and retained contact and receiving information. Pickup omitted delivery data. Signed-in No engraving used the account checkout endpoint. Pending and mismatched payments stayed on Deposit. The matching fixture receipt advanced to Confirmation. |
| Responsive layout and storefront | Checkout fit widths of 1920, 1440, 1280, 1024, 768, 430, 390, 360 and 320 px at both 360 and 900 px heights. The summary released on short desktop screens. The mobile layout passed with reduced motion. Landing and Collections returned 200 and retained their Luminous navbar and scroll policies. |
| Automated checks | 586 of 586 unit and route tests passed. Scoped ESLint, TypeScript and the Webpack production build passed. |

| Changed files | Scope |
| --- | --- |
| `components/cart/cart-place-order.tsx`, `checkout-frame.tsx`, `checkout-page.tsx`, `checkout-details-draft.ts`, `checkout.module.css` | Contact validation, inline OTP, receiving choices, explicit price acceptance and safe order retry or readback. |
| `components/account/order-delivery-address.tsx`, `lib/delivery-address-lookup.ts` | Checkout coverage, address keyboard interaction and proof expiry handling. |
| `app/api/guest/orders/verify/route.ts`, `server/cart/place-order.ts`, `lib/catalog/cart-order.ts`, `lib/cart-order.test.mjs` | Challenge timing, guest session recovery, validated recipient and route tests. |

| Capture | Checkout foundation | Phase 2 |
| --- | --- | --- |
| Desktop | [Guest checkout](../../coverage/checkout-bright/guest-1440.png) | [Inline OTP](../../coverage/checkout-validation/guest-otp-1440.png) |
| Mobile | [Expanded summary](../../coverage/checkout-bright/mobile-expanded.png) | [OTP error](../../coverage/checkout-validation/mobile-otp-error-390.png) · [Verified address](../../coverage/checkout-validation/mobile-address-390.png) |

Live email delivery, VietMap routing, production order writes and PayOS settlement were outside the isolated fixture. The Bright Porcelain design follows the written specification because the named HTML preview was unavailable locally. [Edge assertions](../../coverage/checkout-validation/results-all.json) · [Unit results](../../coverage/checkout-validation/unit.log) · [Build log](../../coverage/checkout-bright/build-phase2.log)

## Bright Porcelain guest checkout · 2026-12-17

The checkout uses the same Luminous masthead through Details, Deposit and Confirmation. The signed checkout ticket supplies the initial quote. Once the order is placed, the authorized payment review supplies the payable amount and deadline. The app verifies the matching PayOS receipt before advancing to Confirmation. Order Detail owns receiving eligibility and appointment dates. [Source mapping and changed files](GUEST_CHECKOUT.md#bright-porcelain-checkout-foundation)

| Edge check | Result |
| --- | --- |
| Guest desktop at 1440 px | Buy Now wrote one draft. Edit ring updated that same draft once using its revision. The exact Blue Sapphire, contact details, selected receiving method and valid address review survived the return. The next quote reflected the new size. The summary pinned when it fit and returned to flow on a short viewport. |
| Guest mobile at 390 and 320 px | The collapsed summary exposed the order total. Customers could expand the configuration and components. The page fit at 320 px. The flow selected a reviewed delivery address, verified email and submitted the receiving choice with its address proof. |
| Guest pickup and repricing | The placement request waited for email verification. A `409` expired review caused a fresh quote and explicit acceptance of the changed total. The confirmed placement linked to the same order. |
| Deposit and receipt recovery | The confirmed order entered Deposit in the focused checkout. A pending response and a mismatched attempt kept it there. Reloading after the confirmed matching attempt displayed Confirmation. View order opened the verified guest Order Detail. |
| Authenticated checkout | Signed-in Buy Now reached Checkout and placed the fixture order through the account route. |
| Storefront smoke check | Landing and Collections loaded with the Luminous navbar and their existing scroll policies under reduced motion. [Storefront checks](../../coverage/checkout-bright/storefront-smoke.json) |

| Screen | Capture |
| --- | --- |
| Desktop | [Guest checkout](../../coverage/checkout-bright/guest-1440.png) · [Home delivery](../../coverage/checkout-bright/guest-delivery-1440.png) · [Confirmed deposit](../../coverage/checkout-bright/guest-deposit-confirmed.png) |
| Mobile | [Collapsed order summary](../../coverage/checkout-bright/mobile-collapsed.png) · [Expanded order summary](../../coverage/checkout-bright/mobile-expanded.png) |
| Account | [Signed-in checkout](../../coverage/checkout-bright/account-1440.png) |

Scoped ESLint and TypeScript passed. The Webpack production build passed and the unit suite passed 585 of 585 tests with Node 22 type stripping. The browser checks ran against the local production build with an isolated catalog fixture and simulated commerce responses. Live mailbox access and transaction settlement require an authorized payment sandbox. The design follows the written Bright Porcelain brief because the named HTML preview was unavailable. [Browser assertions](../../coverage/checkout-bright/results-all.json) · [Build log](../../coverage/checkout-bright/build.log) · [Unit results](../../coverage/checkout-bright/unit-final.log)

## Preset navigation and purchase refinement · 2026-12-17

### Changes

| Area | Behavior | Source |
| --- | --- | --- |
| Scroll ownership | Product Detail uses native wheel and touch scroll. Its navbar compacts at 88 px, expands at 24 px and retargets the existing shell geometry over 280 ms. The menu keeps its existing timeline. A 76 px porcelain dock masks text behind the pill. | `components/shared/marketing-scroll-provider.tsx`, `components/ui/use-storefront-menu.ts`, `components/ui/navbar.tsx`, `components/ui/storefront-navbar.module.css`, `lib/ui/storefront-navigation.ts` |
| Sticky and focus | The breadcrumb scrolls in flow. The desktop rail measures the supporting content and pins only when the complete gallery and banner fit with the minimum usable viewer height. Anchors and focused controls clear the dock. The inline CTA is the only purchase CTA on mobile. | `components/collection/product/use-preset-media-fit.ts`, `components/collection/product/preset-product.module.css`, `components/collection/product/product-detail-page.tsx`, `components/page-transition-layer.tsx` |
| Media | The GLB begins with a stationary view. Automatic rotation waits for the pose, stops with interaction and pauses when the canvas is offscreen, hidden or behind an overlay. The configured still, live model and Rose Gold swatch use the same preview color. The published Rose Gold banner render gets a scoped warmer color treatment. | `components/collection/product/preset-product-media.tsx`, `components/collection/product/preset-configured-image.tsx`, `components/collection/product/preset-product.module.css` |
| Configuration and purchase | Gemstone availability, stock and request errors have separate labels. The ticket keeps eligibility and price status in one row. Signed-out FP and SW lead to sign-in before any cart write. The current `memoryEnabled` benefit carries no extra charge on eligible engraved rings. Customers create their keepsake later from Order Details. | `components/collection/product/product-detail-page.tsx`, `components/collection/product/preset-product.module.css` |
| Authentication | Sign-in, registration and verification share the Luminous navbar on Profile. Recovery uses the corresponding brand logo. A validated preset destination shows the product name where available, size, engraving and a return link. The existing safe `next` mapping carries variant, material, size, exact gemstone selections, package and Memory opt-in. A cart mutation requires the customer’s next purchase action. | `app/(marketing)/profile/page.tsx`, `components/account/memora-account.tsx`, `components/account/account-password-recovery.tsx`, `lib/ui/storefront-navigation.ts` |

The PDP uses the approved two-column layout, compact size wheel, anchored gemstone dropdown, Finer Details, Warranty & Care, navy Design Yours banner and Digital Memory assets. Catalog publication provides one product name and description. Bilingual consistency needs catalog-approved localized fields or content. The available size sources lack confirmed MEMORA-scale measurements for size 14. The PDP offers that size where supported and displays its measurement status in the reserved row. Compatible standard stones persist on a material change. Exact certified stock and its price version are variant-scoped and remain subject to the existing reselection gate. Guest NONE eligibility, verified email, FP/SW account eligibility and the 30% All-NONE deposit use the current contracts. Design Yours uses the current read-only custom reference. Completing a custom-design request and issuing its quote still need a backend contract.

### Edge verification

The isolated catalog fixture ran on Microsoft Edge. The scroll matrix uses the WebGL fallback to isolate DOM and motion behavior. Desktop stages measured 680 px at 1920×1080, 531 px at 1440×900, 401 px at 1366×768 and 355 px at 1280×720. At 1280×420 the 260 px stage and supporting content remained in flow. The 768, 390, 360 and 320 px layouts also remained in flow. Horizontal overflow was zero at all nine widths.

The previous mobile navbar switched repeatedly across 49–51 px. The revised navbar stayed flat through those movements, compacted at 100 px, stayed compact through 78–87 px reversals and expanded at 23 px. The desktop rail pinned at 88 px and released above Finer Details. Warranty anchors and programmatic focus landed approximately 88 px below the viewport top. Desktop and mobile covered menu Escape, restoration of the scroll offset, material and engraving changes, and the Digital Memory drawer. The 1440 px layout also disabled sticky on resize to 1280×420 and enabled it again on return to 1440×900.

| Evidence | Desktop | Mobile |
| --- | --- | --- |
| Before | [Screenshot](../../coverage/pdp-scroll/before-1440x900.png) · [Recording](../../coverage/pdp-scroll/before-1440x900.webm) | [Screenshot](../../coverage/pdp-scroll/before-390x844.png) · [Recording](../../coverage/pdp-scroll/before-390x844.webm) |
| After | [Screenshot](../../coverage/pdp-scroll/after-1440x900.png) · [Recording](../../coverage/pdp-scroll/after-1440x900.webm) | [Screenshot](../../coverage/pdp-scroll/after-390x844.png) · [Recording](../../coverage/pdp-scroll/after-390x844.webm) · [Engraving CTA](../../coverage/pdp-scroll/after-sign-in-to-order-390.png) |

[Before DOM readings](../../coverage/pdp-scroll/before.json) · [After DOM readings](../../coverage/pdp-scroll/after.json) · [Recording decode checks](../../coverage/pdp-scroll/recordings.json)

The 390 px sign-in fixture verified loading feedback, session failure and retry, the Luminous navbar, a safe return link and a successful email/password return. The destination and restored PDP matched the exact metal, variant, size 16, gemstone, Fingerprint and Memory opt-in. Authentication issued zero cart writes. Browser Back and Forward restored the PDP and sign-in routes. A separate signed-out NONE configuration reached Checkout after one guest cart write. [Sign-in screen](../../coverage/pdp-scroll/after-sign-in-preset-390.png) · [Interaction recording](../../coverage/pdp-scroll/after-preset-auth-390.webm) · [Assertions](../../coverage/pdp-scroll/auth-390.json)

Edge loaded the genuine Signet GLB from the asset CDN with HTTP 200. The same canvas instance survived the Rose Gold change, drag paused automatic rotation and reduced motion disabled it. The WebGL instrumentation observed 63 draw calls during the active sample, zero after the menu opened, 66 after closing, zero after simulating a hidden tab and zero after scrolling past the viewer. A synthetic long Vietnamese title and an uninterrupted description token wrapped at 1440, 768, 390, 360 and 320 px. [Live GLB](../../coverage/pdp-scroll/after-rose-gold-glb-1440.png) · [Configured still](../../coverage/pdp-scroll/after-rose-gold-configured-1440.png) · [Assertions](../../coverage/pdp-scroll/model-1440.json)

The visual comparison uses the supplied HTML and local before/after recordings. The separate reference recording named in the brief could not be identified in the supplied files. Live credential entry, guest email verification and payment settlement require an authorized sandbox. The PDP checkout checks stop at the fixture checkout route and cart receipt.

Scoped ESLint passed. TypeScript and the production Webpack build passed, including generation of 103 static pages. The unit suite passed 584 of 584 tests with Node 22 type stripping enabled. [Build log](../../coverage/pdp-scroll/build.log) · [Unit results](../../coverage/pdp-scroll/unit.log)

## Preset pricing latency and purchase revalidation · 2026-12-17

Measured on `dev` at the requested starting commit `065de4a`. The selected estimate keeps a 150 ms debounce, an exact 30-second cache, in-flight deduplication and cancellation. The key normalizes the order of stone slots and retains the exact certified unit and price-version fields. The size wheel can move or accept draft text before committing a size. Only the committed configuration reaches pricing. The existing one-shot alternate engraving prefetch is retained. Its verified fee can provisionally update the displayed amount for an engraving-only change on the same recent pricing basis.

Selected quote flow runs from the PDP through the cache and `/api/catalog/estimate`, then the published template and configuration/resize descriptors, Commerce configuration validation, pricing, server response verification and client reconciliation. Dev-only `Server-Timing`, `X-Memora-Quote-Trace` and the `memora:quote-timing` browser event expose durations and correlation without logging configuration bodies, monetary amounts, identities or upstream URLs.

| Live standard-size NONE sample, median of eight each | Before | After |
| --- | ---: | ---: |
| Request round trip | 909.5 ms | 204.5 ms |
| BFF total | 831.7 ms | 190.1 ms |
| Published template | 1.4 ms | 2.3 ms |
| Configuration options | 2.5 ms | 1.6 ms |
| Resize policy | 1.7 ms | 1.2 ms |
| Commerce configuration validation | 464.7 ms | 183.3 ms |
| Commerce pricing | 203.1 ms | 184.0 ms |
| Server response verification | 0.1 ms | 0.1 ms |

Configuration validation was the largest baseline stage. Catalog configuration and resize reads were already concurrent and cached for 90 seconds by Next. On a validated template ID the BFF now starts those reads alongside the individual template read. The BFF also overlaps read-only validation and pricing for a locally eligible standard-size NONE blank without stones or care. It rejects the quote if validation denies or resolves another variant, even if pricing succeeds. Resized, engraved, stone and care configurations keep validation ahead of pricing. Valid requests retain the same call counts. A plain blank rejected by authoritative validation may already have started one pricing read. The live samples were sequential and included time-dependent network and dev-server variation. The BFF timings exclude client debounce. [Live traces before](../../coverage/preset-price-latency/live-staged-before.json) · [Live traces after](../../coverage/preset-price-latency/live-staged-after.json)

| Controlled standard-size NONE, median of three each | Before | After |
| --- | ---: | ---: |
| Warm catalog fixture | 536 ms | 327 ms |
| Cold catalog fixture | 677 ms | 410 ms |
| Slow Commerce fixture | 1,243 ms | 757 ms |

The controlled benchmark runs the baseline and updated estimate functions against the same injected latencies and verifies the same total. Warm GET delays were 2–3 ms. Cold GET delays were 50–82 ms. Commerce delays were 300 and 190 ms for warm/cold and 650 and 400 ms for the slow profile. [Controlled measurements](../../coverage/preset-price-latency/controlled-before-after.json)

Expired quotes remain visible as previous estimates. A purchase click revalidates the exact selection. An unchanged estimate can use that same click for one cart write. An updated amount is displayed with explicit confirmation. Cancellation, ring edits and Back invalidate an outstanding purchase check before it can write. Current Commerce rules and Gateway order DTO specify a 30% P1 for a confirmed All-NONE quote. The configured storefront answered signed-out `200`, guest session creation `200` with a scoped cookie, and an authenticated-to-that-guest-session cart read `200`. Real order placement, OTP and PayOS were outside this run. [Redacted guest runtime check](../../coverage/preset-price-latency/guest-gateway.json)

Edge reused two recent engraving quotes without additional requests. During consecutive size changes it retained the previous amount and cancelled the obsolete response. Manual size entry sent one request after confirmation. Edge also reproduced the expired quote with unchanged pricing, changed pricing, cancellation, a configuration edit during revalidation and a failed estimate followed by retry. The successful cases each wrote to the cart once. The cancelled and edited cases wrote zero items. Repricing a previously saved item reused its draft ID. The visible size buttons measured 34 px inside their 44 px clickable area at 320 px. [Browser assertions](../../coverage/preset-price-latency/browser.json) · [Size controls](../../coverage/preset-price-latency/ring-size-320.png)

Pricing files are `app/api/catalog/estimate/route.ts`, `lib/catalog/public-ring-estimate.ts`, `lib/catalog/quote-timing.ts`, `lib/public-ring-estimate.test.mjs`, `components/collection/use-catalog-request.ts`, `components/collection/product/use-preset-quote.ts`, `components/collection/product/product-detail-page.tsx` and `components/collection/product/preset-product.module.css`.

The Gateway exposes separate configuration validation and pricing reads. A future consolidated operation should accept the exact published template and variant, target size, package and stone slots with option, certified unit and expected price versions. It should validate membership, stock eligibility, resize, compatibility and exact version in one authoritative read and return the validated variant, line breakdown, total in VND and typed invalidation reasons. A quote identifier or expiry should come from a published server contract with checkout revalidation rules. No combined endpoint is assumed by this implementation.

## Product Detail and Checkout review · 2026-12-17

### Findings and release limits

Production readiness remains unverified. End-to-end verification of a real order and PayOS receipt needs an authorized account, non-production commerce data, an email verification inbox and a payment sandbox. The fixture cases and backend source establish expected state transitions.

| Priority | Finding | Status |
| --- | --- | --- |
| P1 | Design yours can carry a valid preset into an authenticated reference. Changing geometry, moving stone settings, requesting a design and receiving a custom quote need a published contract. | Catalog purchase remains available. The reference describes the actual feature. |
| P1 | Some published-catalog reloads in local Edge returned the storefront error panel after an HTTP 200 document response. | The responsive and access checks completed on successful loads. The isolated catalog was used to verify the motion independently. Upstream production stability still needs trace evidence. |
| P2 | Mobile PDP uses one inline purchase ticket. On short screens it takes scrolling to reach the actions. | Buttons remain reachable and the desktop sticky behavior disengages on short screens so the banner can stay below the model. |
| P2 | Native mobile keyboard, device safe-area behavior, physical-device WebGL and screen-reader output need device checks. | Edge covers emulated viewport, keyboard focus, touch layout, reduced motion and automated semantics. Axe left a contrast check for manual review. |

For a first-time customer, the product name, edition and collection now appear ahead of the mobile viewer. Selected material appears beside its swatches and is indicated by a ring, bolder text and pressed state. The size wheel keeps 44 px target height. The ticket groups the estimate, deposit when available and purchase controls. The two flows read as a configured preset purchase and an authenticated custom reference. Finer Details, Warranty & Care, Landing, Collections and the shared navbar retain their existing source. The existing artwork, text arrangement and palette of the Design Yours banner move together below the viewer.

### Business rules and field mapping

| Journey | Verified contract |
| --- | --- |
| No engraving | `personalizationPackage=NONE` with `memoryEnabled=false` uses the guest or account cart according to the current session. Guest placement needs verified email bound to the selected cart. An existing expired account keeps its recovery path. |
| FP and SW | An anonymous Buy Now or Add to bag goes to the existing sign-in page before creating a guest session or draft. The guest add and draft-edit APIs independently reject personalized writes. Older guest drafts can still be reviewed or claimed through the existing account path. Commerce `c781bd87` already gates personalized order placement behind an account. The latest direction supersedes the earlier guest FP/SW proposal. |
| Design yours | `/design/custom/[productId]` checks `/api/account/session?verify=1` through the shared account client. The return URL allowlists local preset routes and supported configuration fields. The catalog server revalidates template, collection, variant, size, stones and package. The reference contains published catalog data. Protected edits and purchase writes use their existing account APIs. |
| Pricing and configured media | Material maps to an in-stock `variantId`; `targetSize`, `personalizationPackage`, `memoryEnabled`, gemstone `slotNumber` and `optionId` and the exact certified-unit and price-version IDs remain the canonical selections. The selected quote cache still uses exact configurations, a 150 ms debounce and a 30-second lifetime. Stale and provisional pricing cannot drive a cart write. Commerce revalidates placement and orders authorize the actual PayOS amount. The 30% on a confirmed all-NONE estimate remains a preview. |
| Fulfillment and payment | Checkout binds a verified delivery address or pickup mode to the reviewed draft and recipient. Quote conflicts require a new review. PayOS success requires a receipt matching the same order, charge, stage, attempt and amount. Failed, cancelled, pending or mismatched attempts cannot produce a success receipt. |

### Files and evidence

- PDP layout and controls in `product-detail-page.tsx` and `preset-product.module.css`. Digital Memory pacing and tabs in `memory-discovery-drawer.tsx` and `memory-discovery-drawer.module.css`.
- Access and sign-in return in `custom-design-access.tsx`, `app/(marketing)/design/custom/[productId]/page.tsx`, `lib/account-destination.ts`, `studio-cart-add.ts`, `app/api/guest/cart/route.ts` and `server/cart/edit-design.ts`.
- Purchase and authentication regression cases in `lib/guest-cart.test.mjs`, `lib/account-google.test.mjs` and `lib/order-payment.test.mjs`. Earlier phase deltas are documented in the milestone entries below.
- [Desktop before](../../coverage/pdp-final-review/before-pdp-1440.png) · [Desktop after](../../coverage/pdp-final-review/after-pdp-1440.png) · [Mobile before](../../coverage/pdp-final-review/before-pdp-390.png) · [Mobile after](../../coverage/pdp-final-review/after-pdp-390.png). These captures compare the working storefront immediately before and after this review. The earlier redesign baseline is linked in Preset shopping layout below.
- [17 responsive sizes and heights](../../coverage/pdp-final-review/after-matrix.json) · [Keyboard, invalid size and Vietnamese title](../../coverage/pdp-final-review/keyboard-and-title.json) · [PDP axe results](../../coverage/pdp-final-review/axe-pdp.json). Edge checked 1920, 1440, 1280, 1024, 768, 430, 390 and 360 px in short and tall profiles, plus 320 px. All PDP profiles contained the gemstone menu and had reachable purchase controls without horizontal overflow. Axe reported 42 passing rules and zero automatic violations in the sampled PDP state.
- Edge verified the banner order, opacity-only gemstone menu, envelope and replay, 230 ms pill transition and Escape dismissal at 1440 and 390 px. [Motion results](../../coverage/pdp-final-review/motion.json) · [Mobile interaction recording](../../coverage/pdp-final-review/mobile-interaction.webm) · [Mobile tabs](../../coverage/pdp-final-review/memory-tabs-390.png) · [Mobile configured ticket](../../coverage/pdp-final-review/configured-ticket-390.png)
- Eight isolated commerce-response browser cases passed on the local storefront with published catalog reads. They covered guest and account No engraving, both authenticated FP/SW paths into Checkout, both anonymous FP/SW redirects without cart writes, and both account states on the direct Design Yours route. The guest case also checked a failed session initialization, recovery, repeated activation and a single draft write. [Request assertions](../../coverage/pdp-final-review/purchase-access.json) · [Account checkout](../../coverage/pdp-final-review/checkout-1440-account.png) · [Guest checkout](../../coverage/pdp-final-review/checkout-390-guest.png)
- The ready guest Checkout form kept the focused recipient field within the viewport at 16 short and tall profiles from 360 through 1920 px without horizontal overflow. The Checkout axe sample reported 26 passing rules and zero automatic violations. [Checkout layout and accessibility](../../coverage/pdp-final-review/checkout-widths.json)
- The guest purchase fixture exercised email verification, pickup, a `409` review expiry, a changed total that required confirmation, one `201` order receipt and the payment outcome sequence. Pending, failed and wrong-attempt responses left the order unpaid. The exact confirmed fixture receipt unlocked the paid display. The domain suite also rejects cancelled transactions as confirmation. [Redacted order and payment responses](../../coverage/pdp-final-review/full-checkout/requests-redacted.json) · [Confirmed fixture receipt](../../coverage/pdp-final-review/full-checkout/guest-deposit-confirmed.png)
- The authorized Checkout cases exercised No engraving pickup, Fingerprint pickup and SoundWave home delivery through a fixture `201` order receipt. The personalized cases required the versioned acknowledgements. Delivery sent the exact reviewed address and proof. An account outage produced zero cart writes. Expired guest sessions were covered at the API-test level with `401` and `guest-expired`. [Account and delivery response assertions](../../coverage/pdp-final-review/authorized-cases/requests-redacted.json)
- Scoped ESLint, TypeScript, the 582-test domain suite, the 34 focused regressions and the Webpack production build passed. [Build log](../../coverage/pdp-final-review/refinement-build.log) · [Domain tests](../../coverage/pdp-final-review/refinement-unit.log)

## Preset and Digital Memory discovery · Phase 4 · 2026-12-17

The navy Design Yours banner keeps its artwork, lighting, composition and styles. The new copy names shape and stone placement as reasons to use the ring as a design reference. Buy Now names the preset purchase beside the estimate. The catalog validates compatible configurations for both entries and the reference keeps the original template for the return link.

| Journey | Existing route and components | Data and API dependencies |
| --- | --- | --- |
| Preset purchase | `/collection/[id]/[productId]`, `ProductDetailPage`, `PresetProductMedia` and the existing Cart and Checkout | Gateway published collection membership, template detail, variants, configuration options, resize, gemstones and 3D assets via `server/catalog/published-ring.ts`. The current PDP uses `GET /api/catalog/studio` for gemstone recovery and `POST /api/catalog/estimate` before the existing guest/account draft and cart operations. |
| Design yours | `/design/custom/[productId]`, `CustomDesignReference` and `PresetConfiguredDetailImage` | The server revalidates the published collection, source template, compatible in-stock variant, size, stones and package. The reference preserves Digital Memory as preset context for a round trip. It uses catalog reads and rendering, with guest access. Custom geometry generation, custom purchase requests and quotes have no verified contract. |
| Catalog Studio and consultation | `/design/[productId]`, `PublishedRingDesigner`; `/consultation`, available through the existing customer and guest access rules | Studio configures and prices catalog rings. The consultation APIs at `/api/account/consultation` and `/api/guest/consultation` return chat messages. Those flows offer no verified path from the preset reference to submitting a different geometry or setting layout. |
| Digital Memory discovery | On the PDP, `MemoryDiscoveryDrawer` uses the existing Radix Dialog and Tabs, `EnvelopeScene`, `createDrawerMemoryOpening` and `memoryArchiveEntries` | Local layered Envelope assets and existing Memory Kit thumbnails or completed archive artwork. WebAR uses `/video/webar-demo.mp4` with user-initiated playback. Discovery uses public media assets. The independent order opt-in is the existing `memoryEnabled` field. |
| Actual Memory creation | Order Details links to `/account/memory?card=<cardId>&order=<orderId>` with the existing `AccountMemoryCards`, `MemoryTemplatePicker` and `MemoryPosterEditor` | `/api/account/memory` checks ownership and editing eligibility through the existing order and payment access. The authorized editor uses existing `/api/account/memory/templates`, `/api/account/memory/poster`, `/api/account/memory/photo` and `/api/account/memory/notes` routes. FP and SW capture and consent use their established order flows. |

The envelope takes 1.18 seconds through the existing seal, hinge and pocket poses. Reduced motion goes directly to the artwork. Users can switch tabs during opening, replay the letter or close the drawer. The Templates view reserves space for artwork before it loads and prioritizes the visible samples. The selected preview remains drawer state. The WebAR film uses a reserved frame with native playback controls and starts paused and muted.

Edge used the published Aurelia Signet and Bar at 1440, 390 and 320 px. The checks covered FP and SW eligibility, the hidden entry with NONE, focus trapping and restoration, scroll lock, Escape, backdrop and button dismissal, the envelope hinge and pocket during playback, reduced motion, all 14 samples, fixed preview dimensions with delayed assets, portrait video fit and playback, fallback and retry, and the configured Custom reference round trip. The Signet Escape dismissal restored the page to the same scroll position. The browser intercepted protected Memory, cart and live scan requests and observed zero from these interactions. Actual order editing and device camera scans were outside this QA run. [Main browser results](../../coverage/pdp-discovery-phase4/browser.json) · [Responsive and delayed-media checks](../../coverage/pdp-discovery-phase4/responsive.json)

TypeScript, scoped ESLint, `git diff --check` and the Webpack production build passed. [Production build log](../../coverage/pdp-discovery-phase4/build.log)

- Banner and entry. [Desktop banner](../../coverage/pdp-discovery-phase4/design-yours-1440.png) · [390 px banner](../../coverage/pdp-discovery-phase4/design-yours-390.png) · [390 px contextual entry](../../coverage/pdp-discovery-phase4/memory-entry-390.png) · [Custom reference](../../coverage/pdp-discovery-phase4/custom-reference.png)
- Envelope. [Sealed](../../coverage/pdp-discovery-phase4/experience-sealed.png) · [Opening](../../coverage/pdp-discovery-phase4/experience-opening.png) · [390 px open sample](../../coverage/pdp-discovery-phase4/mobile-experience-open.png) · [320 px reduced motion](../../coverage/pdp-discovery-phase4/mobile-320.png)
- Gallery and video. [Template grid](../../coverage/pdp-discovery-phase4/templates-1440.png) · [Template preview loading](../../coverage/pdp-discovery-phase4/templates-loading.png) · [390 px gallery](../../coverage/pdp-discovery-phase4/templates-390.png) · [390 px WebAR demo](../../coverage/pdp-discovery-phase4/mobile-webar.png) · [390 px video loading](../../coverage/pdp-discovery-phase4/mobile-webar-loading.png)

## Preset interaction and quote verification · 2026-12-17

Before refinement the PDP called `/api/catalog/estimate` for the selected engraving package and for each supported alternate after configuration changes. Each call traversed the same catalog validation and pricing chain. Separate debounce settings limited bursts, but a request that had started continued after its selection was replaced. The client could retain a settled estimate beyond the shared cache lifetime. The renderer also requested a configured still for each look even when the corresponding image area was offscreen.

Commerce selects effective blank, resizing, gemstone and personalization pricing at quote time. Personalization prices are looked up by package alone, so recent verified surcharges can be shown on the appropriate options. When engraving alone changes and both prices are still recent, the PDP can show an explicitly provisional total based on the verified price breakdown. The storefront does not have effective local prices for every combination, especially resized blanks and certified units. Other changes retain the previous clearly labeled total during verification. An exact matching quote is reusable for 30 seconds. The key binds the template, variant, target size, package and ordered stone choices, including certified-unit and price-version IDs. Digital Memory is independent of the estimate request. A purchase cannot use an expired, provisional or invalid quote. Cart and checkout retain their existing server price checks and confirmation on changes.

The selected quote uses a 150 ms debounce with same-key reuse. The PDP can prefetch one supported alternative after a verified configuration without stones has settled. Obsolete requests release their subscription and abort when no other subscriber still needs the result. The BFF propagates the request signal to live catalog reads, configuration validation and pricing. Cached catalog reads keep their established cache. Price and deposit figures keep their layout during updates. The displayed amount uses a brief opacity transition and real decimal values.

The GLB and its camera stay mounted through compatible edits. A metal tint blends from its displayed value when changes interrupt each other. Rotary motion uses 0.17 rad/s on the PDP, stops after intentional viewer input and is disabled in reduced motion. Native vertical scrolling and browser pinch remain available over the viewer. Rendered stills are still bound to the configured material and model-supported stones. They are queued near the viewport after a short settling interval.

In an isolated Signet fixture, the previous request scheduling sent two estimate calls after one material change. The updated implementation sent one with the same inputs. Both runs made two calls on initial load because the updated page primes one supported alternative. This measures request counts under the controlled scenario. [Previous scheduling](../../coverage/pdp-motion/before-traffic.json) · [Updated scheduling](../../coverage/pdp-motion/after-traffic.json)

Edge fixture checks covered three aborted obsolete requests, late responses, rapid material, size and stone choices, both engraving packages, the package-only provisional amount, an exact cache hit, a failed estimate and retry, and expiry blocking the cart write. Switching Digital Memory caused zero price requests. An isolated guest checkout retained the selected stone and size, then restored them on return to the PDP. No live order or payment was made. [Interaction results](../../coverage/pdp-motion/interactions.json) · [Checkout return](../../coverage/pdp-motion/requests-redacted.json)

Edge loaded the published Signet GLB and retained the original canvas during material changes and viewport resize at 1440, 390 and 320 px. The material change made no additional GLB request. Mouse dragging paused rotation, zoom and reset remained available, and reduced motion disabled autoplay. Wheel input on desktop and vertical touch input on both narrow sizes scrolled the document through the canvas area. The configured thumbnail decoded after returning to the gallery, without a stale object URL. These checks used Edge with software WebGL and do not establish a frame-rate gain on physical devices. [Viewer results](../../coverage/pdp-motion/viewer.json) · [Desktop viewer](../../coverage/pdp-motion/viewer-1440.png) · [390 px viewer](../../coverage/pdp-motion/viewer-390.png)

TypeScript, scoped ESLint, all 582 tests, the Webpack production build and `git diff --check` passed. [Unit tests](../../coverage/pdp-motion/unit.log) · [Production build](../../coverage/pdp-motion/build-final.log)

## Preset shopping layout · 2026-12-17

Compared the incumbent PDP with the supplied `MEMORA_PDP_Interactive_Preview.html`. The PDP keeps the existing live viewer, sticky media, typography and navy/ivory palette. The right column uses text hierarchy and dividing rules for Your ring and Make it personal, with a single warm price and purchase area. Existing Finer Details, Warranty & Care and the Design Yours banner keep their markup, images, placement and styles. The mobile page keeps one inline Buy Now action.

Material and size remain catalog-backed. The Mobile measurement reference omits size 14, and the checkout/catalog contract provides a supported size range without dimensions. Size 14 and decimal sizes remain selectable when the blank supports them. Unmapped measurements are withheld and the wheel reserves their space. Gemstone settings use the existing anchored Select and its keyboard behavior. Multiple settings keep their numbered labels. The existing certified-stone flow remains available. The 30% all-NONE deposit is an estimate derived from reconciled pricing. Authorized Order Detail determines the payable amount.

Edge checked 320, 375, 390, 768, 1024, 1280, 1440 and 1920 px against the public catalog. The matrix checked sticky media, horizontal overflow, enclosure and Escape behavior for the gemstone dropdown, Buy Now reachability, invalid size entry, Digital Memory and the current warranty table. [Viewport evidence](../../coverage/pdp-commerce/after.json)

The additional 390 and 1440 px checks used real catalog data and deterministic quote responses to compare the same size and finish. The size 14 measurement row kept the same height, Bar showed separate setting controls, Arrow Down opened the anchored dropdown, Escape restored focus, and the Fingerprint Memory preview remained available. [Focused browser evidence](../../coverage/pdp-commerce/polish.json)

| Viewport | Baseline | Updated |
|---|---|---|
| Desktop | [1440px PDP](../../coverage/pdp-commerce/before-1440.png) | [1440px PDP](../../coverage/pdp-commerce/composition-1440.png) |
| Mobile | [390px PDP](../../coverage/pdp-commerce/before-390.png) | [390px PDP](../../coverage/pdp-commerce/composition-390.png) |

## Guest checkout recovery · 2026-12-17

The configured local server verified anonymous account resolution and used the actual Gateway to issue one HttpOnly guest cookie. A second call observed the same cookie without creating another session. The cross-origin request returned 403, and the cookieless guest cart returned 401 after configuration. [Session evidence and endpoint audit](GUEST_CHECKOUT.md#local-recovery-and-purchase-review--2026-12-17)

Seven isolated Edge scenarios passed. The guest NONE flow verified email, recovered from an expired review without losing the recipient or pickup choice, placed one order, and verified its exact deposit after returning and reloading. Pending, unavailable and mismatched payment responses did not show paid confirmation. The receipt persisted after a second reload and the first-deposit celebration did not replay. At 390 and 320 px the single-column checkout allowed the order details to collapse. The 390 px case preserved a Blue Sapphire selection through a guest-session failure and retry. Guest FP/SW drafts kept their selected Digital Memory option through review and remained blocked at order placement. Signed-in checkout received the matching order reference. The account outage made no cart write. [Redacted browser evidence](../../coverage/checkout-recovery/requests-redacted.json) · [Desktop checkout](../../coverage/checkout-recovery/guest-desktop.png) · [Mobile checkout](../../coverage/checkout-recovery/guest-390.png) · [Confirmed PayOS fixture](../../coverage/checkout-recovery/guest-deposit-confirmed.png)

The browser used an isolated catalog/identity Gateway fixture and intercepted order, OTP, authenticated cart and payment requests. No live order, OTP or PayOS transfer was created. The Operations service remains the authority for dates and pickup eligibility. Customer-facing errors use the existing retry or access-recovery UI with the selected configuration retained. Scoped ESLint, TypeScript, 582 domain tests and the Webpack production build passed. [Unit tests](../../coverage/checkout-recovery/unit.log) · [Production build](../../coverage/checkout-recovery/build.log)

| Change | Source files |
|---|---|
| Preset layout | `components/collection/product/product-detail-page.tsx`, `preset-product.module.css`, `preset-size-wheel.tsx` |
| Session and cart recovery | `app/api/guest/session/route.ts`, `lib/guest-session-client.ts`, `components/cart/use-guest-cart.ts`, `components/shop/designer/studio-cart-add.ts` |
| Checkout summary and receiving | `components/cart/checkout-page.tsx`, `checkout-frame.tsx`, `checkout-loading.tsx`, `checkout-summary.tsx`, `cart-place-order.tsx`, `configured-design-thumbnail.tsx`, `lib/catalog/design-thumbnail.ts` |
| Payment confirmation | `components/account/order-pay-os-payment.tsx`, `components/account/orders/account-order-overview.tsx`, `guest-order-overview.tsx` |
| Handoff | `README.md`, `docs/CURRENT_STATE.md`, `docs/redesign/GUEST_CHECKOUT.md`, `docs/redesign/QA_REPORT.md` |

## Final preset product and checkout refinement · 2026-12-17

### Visual review

The larger jewelry gallery and stronger Buy Now create a clearer visual path from configuration to purchase. The narrower selection controls keep the estimate close to the active choices. The warm Digital Memory panel and secondary Custom invitation keep each optional path visible. The Warranty & Care table uses three champagne headers over warm ivory with visible column and row rules. Three mobile illustrations remain in Wear & Care. Smaller screens reserve space for the consultation handle so it cannot cover the table or purchase controls.

| Capture | Before | After |
|---|---|---|
| Desktop · 1440 × 900 | [PDP](../../coverage/preset-final/before-1440.png) | [PDP](../../coverage/preset-final/after-1440.png) |
| Mobile · 390 × 844 | [PDP](../../coverage/preset-final/before-390.png) | [PDP](../../coverage/preset-final/after-390.png) |
| Warranty · desktop | [Care](../../coverage/preset-final/before-1440-care.png) | [Current policy](../../coverage/preset-final/after-1440-care.png) · [New policy fixture](../../coverage/preset-final/published-1440-care.png) |
| Warranty · mobile | [Care](../../coverage/preset-final/before-390-care.png) | [Current policy](../../coverage/preset-final/after-390-care.png) · [New policy fixture](../../coverage/preset-final/published-390-care.png) |

### Verified behavior

- **Live public reads in Edge.** The published Signet rendered and returned an estimate. The matrix covered 320, 375, 390, 768, 1024, 1280, 1440 and 1920 px, with desktop heights of 720, 768 and 900 px. It checked horizontal overflow, sticky media, contained gemstone controls, the reachable Buy Now button, keyboard dismissal, invalid size and the currently published warranty. [Public matrix](../../coverage/preset-final/after.json)
- **Isolated fixture.** The same matrix verified the exact lifetime and six-month table. Configuration checks covered rapid selections and late estimates, decimal size entry, two gemstone positions, compatibility, return from Custom and Digital Memory discovery. The certified-stone fixture checked the exact certificate and price version, estimate timeout and recovery, and expired stock. [Policy matrix](../../coverage/preset-final/published.json) · [Configuration](../../coverage/preset-final/configuration/browser-checks.json) · [Certified stone](../../coverage/preset-final/certified.json)
- **Motion and keyboard.** At 1440 and 390 px the envelope opened in the normal-motion drawer, the template list scrolled independently, and Escape restored focus and the underlying scroll position. The reduced-motion path displayed the sample poster without requiring an opening animation. [Drawer motion](../../coverage/preset-final/motion.json)
- **Isolated checkout.** A guest `NONE` order passed cart-bound email verification, recovered from an expired price review without losing recipient or pickup details, and opened the matching order from the successful receipt. Account checkout opened its matching order as well. Add to bag wrote once. Guest FP and SW drafts retained Digital Memory through review and displayed the service restriction before placement. The session-outage scenario made no cart write. PayOS pending, unavailable and mismatched responses produced no confirmation. A matching first-deposit response displayed the durable receipt and registered the celebration once per attempt in the tab. [Checkout requests](../../coverage/preset-final/checkout/requests-redacted.json) · [Deposit confirmation](../../coverage/preset-final/checkout/guest-deposit-confirmed.png)
- **Local checks.** TypeScript, ESLint on the changed source, all 582 tests and the Webpack production build passed. The domain suite exercised handover and appointment eligibility and confirmed that stale or missing payment evidence cannot book a date. Repository-wide lint reported 10 errors and 7 warnings in files outside this change. [Unit summary](../../coverage/preset-final/unit.log) · [Build](../../coverage/preset-final/build.log) · [Full lint](../../coverage/preset-final/lint.log)

### Remaining verification

Operations `c781bd87` still derives coverage at 12 months from handover. Commerce supports the paid `POLISHING_3Y` plan and recognizes lifetime metadata on stored quotes. Automatic lifetime enrollment for eligible new orders and the six-month claims rule still need a shared effective date and contract. Existing rights and purchased plans retain their current behavior. The six-month flag stayed unset outside the isolated preview. [Policy differences](RING_AFTERCARE.md)

Guest FP/SW order creation remains blocked by the current backend. Fixture checks prove draft retention, and actual guest entitlement issuance is unverified. No live OTP, account purchase, PayOS transaction, Memory save or handover booking was made. Custom remains a configuration reference pending the geometry, design review and quote contracts. Mobile testing used Edge viewport and touch emulation. The native on-screen keyboard still needs a device check. The checkout results do not constitute production sign-off. [Guest contract](GUEST_CHECKOUT.md)

### Changed files

| Area | Files |
|---|---|
| Product page | `app/(marketing)/collection/[id]/[productId]/page.tsx`, `components/collection/product/product-detail-page.tsx`, `product-detail-notes.tsx`, `preset-product.module.css` |
| Purchasing and feedback | `components/ui/customer-feedback.tsx`, `components/cart/checkout-page.tsx`, `cart-place-order.tsx` |
| Payment, Memory and handover | `components/account/order-pay-os-payment.tsx`, `payment-confirmed.module.css`, `memory-poster-editor.tsx`, `order-delivery-appointment.tsx`, `account-pickup-status.tsx` |
| Handoff | `docs/CURRENT_STATE.md`, `docs/redesign/QA_REPORT.md`, `RING_AFTERCARE.md` |

## Preset discovery and personalization · 2026-12-17

Audited web `dev` at `7611093` with the Phase 2 worktree and the local Gateway source at `c781bd87`. The Custom route verifies the published collection and template and revalidates the selected variant, size, stones and package. The reference returns those selections and the eligible Memory flag to the PDP. The adjacent Gateway implements catalog configuration and post-deposit engraving review. A full Custom Studio still needs a geometry-generation request and result API tied to authenticated ownership and preset provenance, versioned design assets with revision checks, a feasibility review linked to the exact version, and a separate quote lifecycle tied to the approved version and explicit acceptance.

Edge used the local storefront and live public Signet catalog at 1440, 390 and 320 px. It checked the seal, hinge rotation, pocket occlusion, poster settle, replay interruption, tabs, Escape, focus return and page scroll restoration. All 14 sample templates were present. Reduced motion presented the poster directly. WebAR was paused and muted on entry, played on request and unmounted when leaving its tab. Injected envelope and video errors exercised the poster fallback and video retry. Navigation to the Custom reference and back retained the engraving and Memory choice. The browser recorded no cart or protected Memory requests during discovery. [Browser results](../../coverage/preset-discovery/browser.json)

[Custom invitation](../../coverage/preset-discovery/desktop-invitation.png) · [Sealed envelope](../../coverage/preset-discovery/experience-sealed.png) · [Poster reveal](../../coverage/preset-discovery/experience-open.png) · [Templates](../../coverage/preset-discovery/templates.png) · [WebAR](../../coverage/preset-discovery/webar.png) · [Mobile 390](../../coverage/preset-discovery/mobile-390.png) · [Mobile 320](../../coverage/preset-discovery/mobile-320.png)

## Premium preset product detail · Phase 2 · 2026-12-17

Edge checked the horizontal size wheel, boundary controls, decimal entry, the Mobile size-13 measurements, two gemstone positions, out-of-stock options, keyboard dismissal, material compatibility, slow and failed estimates, and the Digital Memory drawer and Custom reference return. The layout checks covered 1440, 1280, 1024, 768, 390, 360 and 320 px without document overflow. A read-only public catalog run also rendered the published Signet and obtained a current estimate. [Implementation and screenshots](PRESET_PRODUCT_PHASE_2.md)

## Preset Product Detail V2 · 2026-12-17

On public catalog data in Microsoft Edge, Signet `NONE` and Fingerprint and Bar SoundWave returned valid estimates. A decimal size of 12.5 and the selected package reached the Custom reference and were restored on return. The Custom route exposed reference details only. The layout matrix checked the requested nine viewports from 1920×1080 to 320×740 without horizontal overflow or obscured controls. Dialog escape restored focus and native 3D fullscreen worked. [Browser evidence](../../coverage/preset-product-v2/browser.json)

After the gallery follow-up, the media stayed pinned at 86 px across three scroll positions while the longer purchase column moved. The default interactive model rotated, could be paused and stayed mounted through a material change. The corresponding still changed for yellow gold and a mapped blue sapphire. Catalog photos remained individually accessible and served as fallback on a failed GLB. Reduced motion started with rotation paused. All six aftercare images decoded, and the PDP footer matched Collections. [Media evidence](../../coverage/preset-product-v2/media-refinement.json) · [Gemstone evidence](../../coverage/preset-product-v2/gemstone-media.json)

Isolated fixtures covered guest plain checkout, personalized guest sign-in, account SoundWave checkout, adding to bag then buying without a second write, changed cart price, ambiguous writes, failed estimates, late estimates and exact certificate/price-version propagation. The shared renderer still produced different thumbnails for the two metals in a fixture cart using the live catalog model. All 581 domain tests, targeted ESLint, TypeScript and the Webpack production build passed. The local account session endpoint returned HTTP 503, so no live authenticated checkout, order or payment was verified. The certified purchase lifecycle and the pending warranty rollout also remain unverified. [Purchase fixtures](../../coverage/preset-product-v2/purchase-fixtures.json) · [Estimate and certificate fixtures](../../coverage/preset-product-v2/edge-fixtures.json) · [Shared Cart renderer](../../coverage/preset-product-v2/cart-renderer.json)

[Desktop gallery](../../coverage/preset-product-v2/1536-configured-3d.png) · [Desktop sticky](../../coverage/preset-product-v2/1536-sticky.png) · [Configured sapphire](../../coverage/preset-product-v2/1440-configured-sapphire.png) · [Mobile illustration](../../coverage/preset-product-v2/390-configured-still.png) · [Aftercare](../../coverage/preset-product-v2/1536-aftercare.png) · [Custom reference](../../coverage/preset-product-v2/1440-custom-reference.png)

## Preset Product Detail · 2026-12-17

Verified on `dev` against the development server with Microsoft Edge. The published Signet returned a live VND estimate and rendered its published GLB. The related product gallery supported keyboard dismissal and focus return, and it restored its catalog photo when the GLB request failed. The no-photo Signet showed an unavailable state if its GLB failed. A material change selected the correct new variant and Studio's size control displayed the transferred size. The Bar requested a quote for the selected blue sapphire and Studio showed the same stone selected in Position 1. Back restored the preset configuration and Forward returned to Studio. [Gemstone handoff](../../coverage/preset-product/gemstone-handoff.json)

The viewport matrix covered 1920×1080, 1440×900, 1366×768, 1280×720, 768×1024, 430×932, 390×844, 360×800 and 320×740. All had zero horizontal overflow. The breadcrumb cleared the fixed navbar and the primary CTA fit in the initial viewport at the four desktop sizes. At 390 px the page respected reduced motion. Edge accepted keyboard controls on the canvas, and wheel input over it on desktop and vertical touch input over it on mobile scrolled the document. [Layout and Studio evidence](../../coverage/preset-product/final-layout-and-studio.json) · [Canvas gesture checks](../../coverage/preset-product/gesture-checks.json)

Checkout tests intercepted the existing browser API calls with isolated fixtures. Repeated clicks created one cart line and checkout reviewed the same draft in both guest and authenticated flows. Invalid size, an unavailable-stone quote response, retry and an artificially delayed superseded estimate were exercised. [Checkout results](../../coverage/preset-product/checkout-final.json) · [Slow estimate and missing model](../../coverage/preset-product/edge-checks.json)

All 581 domain tests, focused ESLint, TypeScript and the Webpack production build passed. Checkout used synthetic cart and review responses. Live account checkout, email verification, certified-stone purchase, order creation and payment remain unverified. The audit found no verified Studio AI design workflow, public ring dimensions or published warranty duration. [Catalog and contract audit](PRESET_PRODUCT_DETAIL.md)

[Desktop](../../coverage/preset-product/1440.png) · [Mobile](../../coverage/preset-product/390.png) · [Photo gallery](../../coverage/preset-product/gallery.png) · [Buy Now recording](../../coverage/preset-product/preset-buy-now.webm)

## Landing experience · Phase 3 · 2026-12-16

Audited reviewed `5b5991e` against `3ecab4b`. The Phase 2 Cabinet was computing both the sequential frame and direct destination on each update. Direct mode now caches its destination, avoids sequential frame sampling and skips identical property writes. Changes to the gallery size or trigger range invalidate cached geometry. Refreshes with unchanged geometry preserve the selection. The scroll bridge notifies a rejected request, so a locked page cannot leave a stale direct morph. Cabinet duration, the scroll curve and the navbar and reload contracts carry forward from Phase 2.

### Assembly timeline

The first column describes physical pose progress. The remaining columns are scroll-score progress and use the same scroll mapping in reverse.

| Physical beat | Before | Phase 3 |
| --- | --- | --- |
| Form and stone to seated pose .241 | .052–.170 | .045–.136 |
| Fingerprint source and transfer to finished Signet .448 | .201–.319 | .167–.232 source, .246–.321 transfer |
| Finished Signet pose .448 | .319–.351 | .321–.399 |
| Sample recording to completed Bar | .351–.477 including the paired move | .399–.462 source, .478–.549 transfer and Bar pose .596 |
| Finished Bar pose .596 | Passed through the paired move | .549–.605 |
| Finished pair pose .642 | .477–.509 | .642–.701 |
| Seating and box closing to .809 | .509–.695 | .701–.809 |
| Arrival, cargo and departure | .719–1.000 | .816–1.000 |

The fully visible Fingerprint note grows from 6.2% to 7.9% of the score. SoundWave spends 6.5% fully visible during its dedicated Bar close-up, followed by the 4.6% finished-pair note. The previous SoundWave note spent 7.5% spanning a single transition into the pair. Lid, cargo and departure notes move from 4.3%, 4.6% and 2.1% to 2.2%, 3.0% and 1.4%. Existing descriptions still present the two engravings as alternatives on separate rings. Heading sizes preserve the editorial distinction between the engraving and logistics notes.

The fixed desktop sticky runway measured 4,230 px at 1440 × 900 before and after. This excludes the viewport occupied by the pinned stage. The previous report's 5,130 px figure included that extra 900 px. At 390 × 844 the authored sticky budget was reduced from `420svh` to `390svh`, approximately 3,545 to 3,292 px. The natural mobile gallery follows the Assembly without an overlapping pin.

### Shot, fabric and render changes

`assembly-camera.ts` keeps the approved foundation framing, separates the Bar close-up from the finished pair and removes camera drift during pose holds. `assembly-score.ts` redistributes observation time. `assembly-stage.tsx` retains the physical gemstone, lid and cargo contacts and skips projecting the delivery vehicle before it enters. `assembly-section.tsx` stops requesting GPU frames when the visible pose, specimen and annotation are unchanged. The fallback poster remains available during loading. The silk's edge movement is restrained in `silk-fold.tsx`. `flagship-motion.tsx` gives the copy a longer reading window and disables links before they cross the actual fold.

### Verification and remaining work

The reviewed commit compiled successfully with `next build`. The production server then refused startup because the required production API origins and account session configuration were absent. The automatic review blocked the attempt to supply temporary runtime configuration. Production warm and cold performance therefore remain unverified. The browser captures below use local development with the published catalog and the existing sample artwork. Hardware phone, Safari and a participant comprehension study are outside this evidence.

The 1440 × 900 non-recording performance pass used Windows Edge 159 and the Intel Direct3D 11 ANGLE renderer. Cold navigation recorded 7.53 s to first byte, 10.65 s to DOMContentLoaded and .00047 aggregate observed layout shift. Two synthetic warm traversals per segment produced these local samples.

| Segment | Frame-interval p95 in the two runs | Layout-shift sum in the two runs |
| --- | --- | --- |
| Assembly | 617 ms, 300 ms | 0, 0 |
| Collection | 66 ms, 250 ms | .061, .072 |
| Mini Studio | 217 ms, 4,783 ms | 0, 0 |
| Full landing | 2,019 ms, 2,100 ms | .082, .055 |

The Collection trace attributed movement to its image, rail and story descendants during the authored resize. The full-page trace attributed most sampled movement to the navbar during its existing geometry morph. The isolated Assembly runs had zero sampled layout shifts. The performance runs overlapped other local verification, and Mini Studio produced a several-second outlier. These traces identify the sources for a controlled retest. They do not establish a performance improvement or a production regression. [Non-recording timing trace](../../coverage/landing-phase-3/after/perf.json) · [Browser and GPU](../../coverage/landing-phase-3/after/browser.json)

[Desktop before](../../coverage/landing-phase-3/before/1440-hero-assembly.webm) · [Desktop after](../../coverage/landing-phase-3/after/1440-hero-assembly.webm) · [Fingerprint hold](../../coverage/landing-phase-3/after/1440-fingerprint-hold.png) · [SoundWave hold](../../coverage/landing-phase-3/after/1440-soundwave-hold.png) · [Finished pair](../../coverage/landing-phase-3/after/1440-pair.png) · [Seated ring](../../coverage/landing-phase-3/after/1440-ring-seat.png) · [Cargo](../../coverage/landing-phase-3/after/1440-cargo.png)

For Phase 4, profile the finished production bundle with the approved runtime environment and a reference phone. Compare Assembly and Mini Studio independently and attribute shifts after asset readiness. Use that evidence to decide whether camera or shader work is warranted.

## Collection Showroom · Weighted Cabinet Morph · 2026-12-16

The prior rail action sent Lenis through the sequential score, making Nocturne active during an Aurelia-to-Roseraie selection. The revised renderer follows the same ScrollTrigger and scroll position while interpolating directly from the displayed panel rectangles to the requested hold. The `showroom-enhancements.tsx`, `showroom.module.css` and `lenis-scroll-bridge.ts` changes keep one geometry writer and use 760 ms for adjacent selections and 840 ms for distant selections. The easing is `M0,0 C.22,.04 .12,1 1,1`. Group opacity and the panel aperture drive the text and image reveals.

The 1440 px Edge capture recorded `Aurelia → Nocturne → Roseraie` in the old implementation and `Aurelia → Roseraie` in the new one. The requested story became actionable in about 844 ms in the new capture. Sampled cabinet width varied by about .02 px and gaps remained at about 21.6 px. Frame-interval p95 was 17 ms before and 33 ms after in these single development captures with video recording. The captures are local samples and production performance remains unverified. [Video before](../../coverage/cabinet-morph/before/aurelia-roseraie.webm) · [Video after](../../coverage/cabinet-morph/after/aurelia-roseraie.webm) · [Intermediate frame](../../coverage/cabinet-morph/after/midpoint.png) · [Baseline trace](../../coverage/cabinet-morph/before/trace.json) · [Updated trace](../../coverage/cabinet-morph/after/trace.json)

The same pass made the Luminous navbar's outer stroke transparent, made Home reloads start at the campaign, enlarged the live Assembly annotations and removed the scanning link from the Digital Memory control row. The early reload behavior lives in `app/layout.tsx`. The remaining changes are local to the navbar, Assembly and Digital Memory styles and markup.

Edge checked eight viewport sizes from 360 × 800 to 1920 × 1080 and the reduced-motion document flow. The 1440 px run exercised adjacent and distant selections, keyboard activation, retargeting during a morph, wheel interruption without stale focus, resize during selection, a hash reload to the campaign, the transparent navbar edge and the removal of the scanning CTA. Focused ESLint, TypeScript and `git diff --check` passed. [Browser checks](../../coverage/cabinet-morph/after/checks.json) · [390 px Gallery](../../coverage/cabinet-morph/after/390.png)

The live Assembly stage displayed “Ready for delivery” at 48.24 px at 1440 × 900. A separate Edge check verified the homepage reload reset from a scrolled position without a hash. [Live Assembly annotation](../../coverage/cabinet-morph/after/assembly-cargo.png)

## Landing experience · Phase 2 · 2026-12-16

Audited clean `dev` at `3ecab4b` against `5e287d1` and `bd9f347`. Phase 1 provided the copy, navbar and Atelier wrapping baseline. Home mounts `LuminousHome` from `app/page.tsx`. The legacy orchestrator and its refresh calls are outside that tree. The current app uses one route-level Lenis instance on the document and one GSAP ticker registration for that instance. Ring Studio resolves a published template, compatible configuration and optional saved draft. The Atelier registry maps hand-written prompts to supported catalog configurations. The customer AI design workflow and matching asset provenance remain unverified.

### Motion inventory at 1440 × 900

Distances use the measured document geometry and the owners' score endpoints. The Assembly trigger continues briefly beyond its sticky boundary so that the Gallery handoff can finish.

| Section and owner | Scroll distance, before → after | Scrub, before → after | Holds and exit |
| --- | ---: | --- | --- |
| Hero, FlagshipMotion | 756 → 756 px | .15 s → direct | Silk lifts with separate fabric tension and hem follow. The incoming Assembly poster occupies the revealed surface. |
| Assembly, AssemblySection and demand Canvas | 5,130 → 5,130 px at the sticky release, approximately 5,192 px to the score end | 1 s → .52 s | Existing pose rests and annotation windows. The transport beat hands off under the Gallery. |
| Collections, ShowroomJourney | 2,493 → 1,944 px of scored travel | Direct → direct | Overview holds for the first 12% of the visible score, then three exhibits and release. The stage starts after 549 px of shared overlap. |
| Mini Studio, CSS sticky room | 225 → 135 px before the 900 px paper reveal | Time entrance .78 → .55 s | The ring, controls and composer remain available throughout the hold. Short and narrow layouts keep the document flow. |
| Digital Memory, useMemoryOpening | 738 → 738 px | .32 s → direct | Seal at 15%, flap edge at 38.5%, paper clears the pocket at 60%, gallery controls at 86%. Tap mode opens on request. |
| Memory Lens and footer | 913 and 567 px section heights in both versions | Native | Intersection-based media playback and natural document flow. |

Desktop document height moved from 12,972 to 12,882 px. At 390 × 844 the document moved from 9,877 to 10,333 px when the 456 px overlap was removed, restoring a visible gallery heading at its anchor. Assembly's sticky travel remains approximately 4,389 px on that phone viewport. The gallery, Atelier, envelope and film flow vertically there. Fingerprint, SoundWave, seating, lid, cargo and departure retain fully visible annotation ranges of 6.2%, 7.5%, 4.7%, 4.3%, 4.6% and 2.1% of the Assembly score respectively.

### Findings and implementation

- Reproduced a direct `/#atelier` load at desktop y=4,639 with the target still 1,229 px below the viewport edge and no Flagship or Assembly trigger. The hash guard suppressed both early chapters. Flagship now restores the initial position once the chapter geometry exists and keeps both chapters ready for reverse scroll. The authoritative user input can cancel that initial correction.
- The gallery previously spent 549 px of its timed overview below the Assembly overlap. Its desktop anchor and score now enter together. The mobile gallery starts at the natural section boundary, with its heading visible at the anchor. The Lenis bridge keeps lerp `.10`, wheel multiplier `.90`, native touch and one ticker. Exhibit selection uses a .46 s unforced scroll with cancellation and focus on completion. Immediate restoration still uses the document position.
- The navbar lock had shifted the desktop Gallery stage 549 px while the menu was open, with no change to document scroll position. The shared dialog lock now targets the document scroller and keeps `body` from becoming a new sticky containing block. The sample poster holds that lock through its closing animation to keep the source card aligned. Repeated releases and Lenis re-registration with a lock held were checked independently. The navbar score and shape stay the approved ones.
- Assembly keeps the authored GLBs, camera and annotation score. The prewarm checks stop once loading starts, and scroll-driven invalidation stops when the stage leaves the viewport. Global refresh requests from the provider and showcase share a frame. Digital Memory uses one progress owner at a time, with replay yielding to document motion. Memory Lens resumes only viewport-suspended muted playback and retains explicit playback choices.
- The composed headline entrance and Mini Studio entrance were simplified. The Atelier keeps the Phase 1 wrap limits and CTA. No catalog, authentication, engraving, Digital Memory authorization or asset changes were needed.

[Desktop before](../../coverage/landing-phase-2/before/1440-journey.webm) · [Desktop after](../../coverage/landing-phase-2/after/1440-journey.webm) · [Mobile before](../../coverage/landing-phase-2/before/390-journey.webm) · [Mobile after](../../coverage/landing-phase-2/after/390-journey.webm) · [Desktop Gallery](../../coverage/landing-phase-2/after/1440-showroom.png) · [Desktop Atelier](../../coverage/landing-phase-2/after/1440-atelier.png) · [Mobile Digital Memory](../../coverage/landing-phase-2/after/390-memory.png)

Edge checked the Atelier layout at 12 viewports from 320 × 740 to 1920 × 1080, including 1251 × 680. The CTA fit and the desktop description ended before the model stage. The browser verified direct anchors, reverse reconstruction, hash reload, history, Gallery selection interruption, desktop envelope replay interruption, mobile tap and replay, reduced-motion manual film playback and the live catalog handoff into Ring Studio. The navbar harness passed desktop and phone interruption, route navigation, reduced motion and the synthetic signed-in inbox. Focused ESLint, TypeScript and five storefront navigation tests passed. [Viewport measurements](../../coverage/landing-phase-2/after/viewports.json) · [Anchor and live Atelier checks](../../coverage/landing-phase-2/after/anchor-atelier.json) · [Gallery, poster lock and film checks](../../coverage/landing-phase-2/after/gallery-memory.json) · [Navbar regression checks](../../coverage/landing-phase-2/after/navbar/navbar-qa.json)

A separate synthetic session changed from guest to signed in during the compact morph while resizing from 390 to 320 px. The menu action stayed inside the shell and the unread badge updated from three to six. [Session and badge trace](../../coverage/landing-phase-2/after/navbar/session-morph.json)

### Performance and Phase 3

Headless Edge on local Next development with SwiftShader and video recording sampled a 13 s forward scroll and 2.43 s reverse segment. At 1440 px the single-run p95 frame interval was 750 → 1,850 ms, with 36 → 21 long tasks and 6.56 → 7.33 s of long-task time. At 390 px p95 was 117 → 183 ms, with 23 → 14 long tasks and 2.68 → 2.71 s of long-task time. Layout-shift sums excluding recent input were .067 → .125 on desktop and .007 → .009 on phone. Software rendering, video capture and concurrent verification load affect these development traces. They show slow frames in the capture setup. Frame rate and layout stability on production hardware remain unverified. [Baseline data](../../coverage/landing-phase-2/before/motion.json) · [Refinement data](../../coverage/landing-phase-2/after/motion.json)

Phase 3 should measure the engraved-face reading holds independently from the vehicle sequence, then redistribute camera travel and reading space within the existing runway. Seating, lid, cargo and departure need intermediate pose captures before changing their score. Profile warmed production builds on reference GPU hardware and a real phone, isolate Assembly from Atelier demand rendering, and attribute unexpected layout shifts before changing visual quality. Hardware trackpad, Safari and protected account scanning were outside the local browser evidence.

## Landing experience · Phase 1 · 2026-12-16

The Atelier intro had inherited the width of its text inside an absolutely positioned header. Edge verified the live page at 1536, 1251 and 1100 px, where the wrapped text now ends before the model stage, and at 390 and 320 px, where the intro wraps above the stage in the mobile flow. [Desktop with live model](../../coverage/landing-phase-1/atelier-copy/1251.png) · [Phone](../../coverage/landing-phase-1/atelier-copy/390.png)

### Detailed brief follow-up

| Section | Before | After |
| --- | --- | --- |
| Hero | “Discover how it’s made” suggests manufacturing alone. | “Discover how it works” leads to the personalization story. The headline, campaign image and collection CTA continue from the previous pass. |
| Assembly | “The blank form,” “Seated in velvet,” and “The box enters through the rear door” describe motion or materials in isolation. | “Choose your form” explains the silhouette and metal choice. Fingerprint and SoundWave remain separate options, and “Made for you” gives the finish a purpose. Later delivery notes use shorter, smaller type. |
| Collection | “Explore the ring designs in Memora’s collections” gives no example of the available forms. | “From classic signets to sculptural bands” explains the range. Published exhibit details and their destinations come from the existing catalog projection. |
| Mini Studio | “Try a sample prompt” and “Explore this idea” leave the result of pressing the action implicit. | “Sample design prompt” and “Show this concept” distinguish the pending prompt from the displayed model. The intro names metals, stones, engravings and the 3D preview. |
| Digital Memory | “Digital Memory” is the headline and “A little piece of forever” is a second line. | “Digital Memory” identifies the feature above the emotional headline. The description and sample-preview action keep the connection to eligible rings explicit. |
| Memory Lens | Promotional framing and the description sit alongside eligibility and sharing. | The current description continues to identify the engraved mark and who can open the linked memory. |
| Closing | “Choose a form, make it personal, and keep a memory close” with “Choose a ring.” | The same closing provides the next step into Collections, with the Studio CTA available inside the Atelier. |

The updated files are the Hero and Showroom components, the Assembly score and its stylesheet, the Atelier component, and the Digital Memory component and stylesheet. The revised Memory headline uses Manrope and Newsreader at 38–68 px on wider screens and 34–47 px on phones. Its section label has a 12 px gap. The shared landing gutter remains the alignment reference. The silk, Assembly, Showroom and envelope timelines, media controls and navbar morph use their existing choreography.

The Atelier registry documents hand-written prompts attached to eligible published catalog configurations. An AI-assisted claim needs a verified workflow or recorded asset provenance. Phase 2 can examine annotation dwell and intermediate scroll poses under both Lenis and native input. Protected scanner access remains a separate browser check with authorized sample data.

The same-viewport comparisons show the previous implementation on the left and the refinement on the right. The Edge interaction check used the published catalog to apply a prepared prompt, change the visible concept, and resolve its variant in Ring Studio. It also opened the envelope and sample preview, dismissed the preview with Escape, followed the Memory Lens anchor, and played the muted video. Focused ESLint and TypeScript passed. [Desktop Digital Memory](../../coverage/landing-phase-1/refinement/1440-memory-comparison.png) · [Phone Digital Memory](../../coverage/landing-phase-1/refinement/390-memory-comparison.png) · [Phone Atelier](../../coverage/landing-phase-1/refinement/390-atelier-comparison.png) · [Desktop scroll](../../coverage/landing-phase-1/refinement/1440-scroll.webm) · [Phone scroll](../../coverage/landing-phase-1/refinement/390-scroll.webm)

Several sections opened with brand language that left the next action unclear. The Studio entry now describes prepared prompt examples, the Digital Memory preview names its sample content, and the gallery’s second action names scanning. Hero and Assembly explain the two engraving alternatives. The parked text beside the Memory Lens video explains eligibility and sharing.

The follow-up Edge pass measured nine viewports from 360 × 800 to 1920 × 1080. The six main headings had no horizontal clipping, and the page had no horizontal overflow or uncaught errors in those contexts. [Viewport measurements](../../coverage/landing-phase-1/refinement/viewports.json)

- The copy changes are in `first-encounter.tsx`, `assembly/assembly-section.tsx`, `assembly/assembly-score.ts`, `collection-showroom.tsx`, `atelier-preview.tsx`, `digital-memory/digital-memory.tsx`, `memory-lens-closing.tsx` and `luminous-home.tsx` under `components/showcase`. The layout changes are in `luminous-home.module.css`, `first-encounter.module.css`, `assembly/assembly.module.css`, `showroom.module.css` and `memory-lens-closing.module.css`.
- The copy follows the current catalog and account contracts. Each ring has one personalization package. Digital Memory requires eligibility and activation, and its access follows sharing settings. The Mini Studio uses prepared concepts and links to the existing design route.
- Desktop and phone captures show the page before and after. The recordings include the full scroll from hero to footer. [Mobile comparison](../../coverage/landing-phase-1/mobile-comparison.png) · [Desktop Memory Lens comparison](../../coverage/landing-phase-1/desktop-memory-lens.png) · [Desktop before](../../coverage/landing-phase-1/before/1440-scroll.webm) · [Desktop after](../../coverage/landing-phase-1/after/1440-scroll.webm) · [Mobile before](../../coverage/landing-phase-1/before/390-scroll.webm) · [Mobile after](../../coverage/landing-phase-1/after/390-scroll.webm)
- Edge reported no horizontal overflow or page errors at 1920, 1440, 1366, 1280, 1024, 768, 430, 390 and 360 px. The phone check opened the envelope and a sample preview, dismissed it with Escape, followed the Memory Lens anchor and played the clip muted. The Studio CTA resolves to the existing design route. Focused ESLint, TypeScript and the five storefront navigation tests passed.
- A full motion and GPU check belongs to the subsequent phases. The browser checks above used the public showcase and its sample artwork. Authorized scanning and protected customer memories require separate test data.

## Storefront navbar refinement · 2026-12-16

Edge measured the flat, floating and open navbar at 1920, 1440, 1280, 1024, 768, 430, 390, 375, 360 and 320 px with guest and signed-in fixtures. All 60 settled configurations kept the action bounds inside the shell. The 1440 px guest compact shell moved from 440 × 54 to 384 × 52 px, and its symbol-to-actions clearance moved from 72.8 to 22.5 px. The signed-in compact shell measures 397 × 52 px at 1440 and 296 × 52 px at 320. Its unread badge remains visible. [Desktop comparison](../../coverage/navbar-refinement/desktop-comparison.png) · [Mobile comparison](../../coverage/navbar-refinement/mobile-comparison.png) · [Viewport measurements](../../coverage/navbar-refinement/verified.json)

The browser harness covered desktop and phone interruption, reverse and reopen, Escape and focus return, reduced motion, route navigation and the synthetic signed-in inbox. The timeline captures passed the existing menu sequence checks at 1440 and 390 px. [Timeline recordings](../../coverage/navbar-refinement/timeline/navbar-qa.json) · [Interaction results](../../coverage/navbar-refinement/motion/navbar-qa.json) · [Signed-in rerun](../../coverage/navbar-refinement/signed-final/navbar-qa.json)

A delayed session fixture moved from loading to guest to signed in, displayed an unread badge and kept all controls inside the shell through a 390 to 320 px resize and interrupted scroll morph. The five storefront navigation tests, focused ESLint, TypeScript and the production build passed. The build emitted a file-tracing warning for the existing WebAR fixture route.

`navbar.tsx` and `storefront-navbar.module.css` define the label, icon and spacing refinements. `use-storefront-menu.ts` measures the action row and feeds the existing GSAP geometry. `notification-inbox.tsx` lets the navbar size the bell independently of its badge. `capture-navbar-motion.mjs` reads the measured compact width for verification.

## Chapter IV refinement · The Personal Atelier

The selector and lighting refinement was reviewed in Edge at 1920 × 1040, 1280 × 720, and 390 × 844. The three frames had no horizontal overflow or page errors. The CTA was visible in the first view at both desktop sizes and reachable by normal scroll on the phone. The browser exercised gemstone selection, cancellation of an incompatible metal change, Fingerprint, and explicit confirmation to switch to the SoundWave Bar with both gemstone seats visible. [Desktop](../../../memora-renaissance-evidence/personal-atelier/polish/atelier-1920.png) · [Compact desktop](../../../memora-renaissance-evidence/personal-atelier/polish/atelier-1280.png) · [Phone controls](../../../memora-renaissance-evidence/personal-atelier/polish/atelier-mobile-options.png) · [Browser measurements](../../../memora-renaissance-evidence/personal-atelier/polish/browser.json)

## The Moving Anthology · 2026-12-13

The softer fabric revision extends the three bands to both viewport edges. The reserved area measures 246 px at a 1920 px viewport and 94 px at 390 px. The next chapter keeps 18 px and 13 px of additional clearance, respectively. [Desktop fabric](../../coverage/renaissance/anthology/soft-fabric/seams/nocturne-1920.png) · [Phone fabric](../../coverage/renaissance/anthology/soft-fabric/seams/aurelia-390.png) · [Browser results](../../coverage/renaissance/anthology/soft-fabric/browser.json)

The alternating layout uses the fabric alone across each solid-color boundary. Chromium checked all three seams at ten viewport sizes and seven animated positions per seam. At 1440 px the reserved band has 13–20 px clear of preceding content and 18 px before the next gallery or title. At 390 px those measurements are 13–21 px and 13 px. The desktop galleries alternate left, right and left, and the phone view stays stacked. [Desktop seam](../../coverage/renaissance/anthology/alternating/seams/nocturne-1440.png) · [Phone seam](../../coverage/renaissance/anthology/alternating/seams/nocturne-390.png) · [Latest measurements](../../coverage/renaissance/anthology/alternating/browser.json)

The reviewed local and remote `dev` heads matched at `d0ff5748b1e4df45fd70d940f53fdf808b4e9995`. The working tree already contained the Cabinet and Salon implementation, newer gallery imagery and unrelated staged Homepage work. The before frames came from the Cabinet with three links to separate collection pages. [Before desktop](../../coverage/renaissance/anthology/before/cabinet-1440.png) · [Before mobile](../../coverage/renaissance/anthology/before/cabinet-390.png)

- The review covered ten Chromium viewport pairs from 320 px to 1920 × 1080 and 844 × 390 landscape. The static critique refined title wrapping, the edges of the generated silk, mobile heading clearance and shared luminous footer text. All active collections remain visible in the mobile Cabinet overview. The three chapter styles were checked as a full page and at the principal transition boundaries. [Desktop](../../coverage/renaissance/anthology/delivered/anthology-full-1440.png) · [Mobile](../../coverage/renaissance/anthology/delivered/anthology-full-390.png)
- The three frame sets capture seven forward positions and a reverse frame for each handoff. Each section stays in document flow with readable text as its media settles. The desktop recording includes deliberate and fast wheel input, small continuous deltas, reverse movement, keyboard anchor selection, direct hash and reload, resize, and cycling through Roseraie's Salon with Back and Forward. The phone recording uses emulated touch. [Dune frames](../../coverage/renaissance/anthology/alternating/aurelia-contact-sheet.png) · [Ocean frames](../../coverage/renaissance/anthology/alternating/nocturne-contact-sheet.png) · [Rose frames](../../coverage/renaissance/anthology/alternating/roseraie-contact-sheet.png) · [Desktop video](../../coverage/renaissance/anthology/alternating/desktop-relay.webm) · [Mobile video](../../coverage/renaissance/anthology/alternating/mobile-relay.webm)
- The degraded-media run disables WebGL, delays fonts, blocks the Aurelia campaign image, and verifies the same-ring poster fallback and working Salon link. The desktop run also checks live switching to reduced motion and removal of anthology triggers on the Salon route. The isolated Gateway scenarios cover one design, two designs, empty, partial, unavailable, retry and delayed responses. [Browser manifest](../../coverage/renaissance/anthology/delivered/browser.json) · [Fixture results](../../coverage/renaissance/anthology/fixtures/fixtures.json)
- Live reads confirmed three collections with five published designs each, exact template/variant/material bindings and three successful model responses. The remaining published `LUMIERE` record has no storefront mapping. The design price remains configuration-specific. [Catalog verification](../../coverage/renaissance/anthology/live-catalog.json) · [Pricing contract](BE_HANDOFF.md#moving-anthology-pricing-and-provenance)

The implementation is in [the Collection route](../../app/(marketing)/collection/page.tsx), [chapter layout and motion](../../components/collection/anthology/), [the catalog projection](../../server/catalog/collection-exhibition.ts) and [the render assets](../../public/showcase/anthology/). The same Salon URLs and their existing product and Studio flows carry the public browsing journey. Chrome on physical phones and trackpads, Safari and signed-in or transactional journeys still need separate verification.

## Jewelry Cabinet and Collection Salon · 2026-12-13

The Cabinet and Salon baseline was checked across desktop, mobile, tablet and short landscape layouts. The public route recording opened an actual design and reached Studio, then traversed Back and Forward. Fixture coverage included missing imagery, partial data, an empty catalog and failed-response recovery. The later Moving Anthology keeps the Salon as the existing destination. [Cabinet and Salon captures](../../coverage/renaissance/collection/responsive-review.png) · [Navigation evidence](../../coverage/renaissance/collection/interaction-live/browser.json)

## Chapter II annotation placement · 2026-12-13

Live annotations use a 30 px horizontal rule on desktop and 24 px on narrow layouts. SoundWave was checked in Edge at 1440, 688 and 390 px, both while the Bar enters and as the pair settles. The labels cleared both ring silhouettes. Scrolling past the cue hid the caption and reversing restored it. The open-box caption also stayed in the upper-left clearing at 688 px through forward and reverse scroll. [Desktop](../../../memora-renaissance-evidence/assembly-annotation/checked-1440-soundwave-0.589.png) · [688 px](../../../memora-renaissance-evidence/assembly-annotation/checked-688-soundwave-0.589.png) · [390 px](../../../memora-renaissance-evidence/assembly-annotation/checked-390-soundwave-0.589.png) · [Open box](../../../memora-renaissance-evidence/assembly-annotation/verified-688-ring-seat-0.78.png)

## Chapter III · Full-viewport Gallery Journey · 2026-12-13

Reviewed `d0ff574` on `dev` with the V8 assembly, recent Gallery and Collection work, and restored navbar in the working tree. The current-page baseline measured the Gallery at 1,063 px inside a 900 px viewport, with its Collection CTA ending below the frame. The reference URL timed out in Edge and was unavailable through the web reader. The named WebP was absent from the available attachments. The documented accordion behavior in the brief guided the local composition. [Rendered baseline](../../../memora-renaissance-evidence/gallery-journey/before-1440.png)

- Edge measured the heading, primary CTA, artwork, active story and collapsed rails in the overview and every settled introduction at 1024 × 768, 1280 × 720, 1366 × 768, 1440 × 900, 1920 × 1080 and 2560 × 1440. The 82 px top clearance places the header below the compact navbar. The image source, dimensions relative to its panel and transforms stayed stable on hover. Pure layout checks covered one to five exhibits. [Viewport and quiet hover](../../../memora-renaissance-evidence/gallery-journey/verified-fit/journey-qa.json) · [Overview](../../../memora-renaissance-evidence/gallery-journey/verified-fit/1440-overview.png) · [Aurelia](../../../memora-renaissance-evidence/gallery-journey/verified-fit/1440-aurelia.png) · [Nocturne](../../../memora-renaissance-evidence/gallery-journey/verified-fit/1440-nocturne.png) · [Roseraie](../../../memora-renaissance-evidence/gallery-journey/verified-fit/1440-rose-memory.png)
- The continuous wheel recording crossed Delivery, the overview hold, all three introductions and Atelier, then reversed and made a fast forward pass. A separate full run starts at the assembly foundation and ends inside Atelier. The transition run sampled the three main morphs at 10% intervals. The browser exercised direct hashes, explicit keyboard rail activation, viewport resize, switching to reduced motion, collection navigation and history Back. [Full Assembly to Atelier](../../../memora-renaissance-evidence/gallery-journey/full-run/assembly-through-atelier.webm) · [Wheel and reverse](../../../memora-renaissance-evidence/gallery-journey/final-motion/delivery-gallery-atelier.webm) · [Motion contact sheet](../../../memora-renaissance-evidence/gallery-journey/motion-contact-sheet.png) · [Motion assertions](../../../memora-renaissance-evidence/gallery-journey/final-motion/journey-qa.json)
- Normal-flow layouts ran at 320, 375, 390 and 430 px, tablet portrait and a short desktop viewport. The 390 px case issued native emulated touch input and opened Nocturne. Reduced motion and JavaScript-disabled runs kept all collection links available. [Mobile recording](../../../memora-renaissance-evidence/gallery-journey/final-fallback/flow-390x844.webm) · [Mobile page](../../../memora-renaissance-evidence/gallery-journey/final-fallback/flow-390.png)
- The browser used the real published links while aborting six separate image requests. The three exhibits resolved to their branded placeholders and Aurelia still opened. Delayed images preserved the measured three panel heights. A separate run verified the existing navbar lock during the overview, unanchored reload restoration and normal flow at a 640 × 360 CSS viewport with device scale 2 and text enlarged to 125%. [Asset errors and delays](../../../memora-renaissance-evidence/gallery-journey/verified-network/journey-qa.json) · [Navbar and reflow](../../../memora-renaissance-evidence/gallery-journey/navigation-and-reflow.json)
- The current route run checked 12 customer URL entries including Home, Collection, a published Product Detail, Studio, Cart and Checkout. It confirmed the HTML scroll root, hidden scrollbar and zero document overflow. Protected pages were checked through their unauthenticated presentation. [Route and scrollbar results](../../../memora-renaissance-evidence/gallery-journey/route-regression/showroom-qa.json)
- The asset pass verified Aurelia `SIGNET_002_FP` in YG18K, Nocturne `BAR_001_SW` in WG18K and Roseraie `BYPASS_001_SW` in RG18K against the live catalog. The new shared artwork uses approximately 52 kB across the three WebPs. The report records GLB hashes, material variants, mapping revision 1.0 and the render cameras. [Verified catalog and renders](../../../memora-renaissance-evidence/gallery-journey/verified-models.json)
- Scoped ESLint, TypeScript, the Webpack production build and all 581 automated tests passed. The automated browser used Windows Edge with emulated touch. Safari, real trackpad and phone hardware, the browser's native zoom control and authenticated checkout completion remain open. [Unit test results](../../../memora-renaissance-evidence/gallery-journey/tests.txt) · [Build log](../../../memora-renaissance-evidence/gallery-journey/production-build.txt)
- Three isolated local production reads per viewport produced median LCP of 1.14 s desktop and 1.09 s mobile. Maximum CLS was .00103 and 0 respectively, with zero initial Gallery image requests. The 5.8 s Gallery traversal sampled 330 frames with a p95 interval of 32 ms, 113 ms of browser layout and no Long Tasks during that traversal. A concurrent run reached 50 ms p95. These are local Edge measurements with Assembly WebGL disabled for the production performance check. The continuous video separately exercises the real Assembly renderer. [Isolated run](../../../memora-renaissance-evidence/gallery-journey/production-performance.json) · [Concurrent run](../../../memora-renaissance-evidence/gallery-journey/production-performance-parallel.json)

The implementation is in the [viewport shell](../../components/showcase/collection-showroom.tsx), [exhibit and ScrollTrigger](../../components/showcase/showroom-enhancements.tsx), [deterministic layouts and scroll score](../../components/showcase/showroom-score.ts), [Gallery CSS](../../components/showcase/showroom.module.css) and [Assembly overlap CSS](../../components/showcase/luminous-home.module.css). The [public catalog binding](../../server/catalog/published-showroom.ts), [GLB renderer](../../scripts/quality/render-showroom-assets.mjs) and [Edge capture](../../scripts/quality/capture-gallery-journey.mjs) provide the verified assets and evidence.

## Navbar motion restoration · 2026-12-13

Compared `2f0a77d` in a detached local worktree, the earlier reference `7cad903`, the `de3d996` regression and the `d0ff574` working branch. The approved width and height CustomEase paths are unchanged. The original source gives the following score. [Side-by-side video](../../../memora-renaissance-evidence/navbar-restoration/comparison/historical-vs-restored.webm)

| Phase | Approved and restored | Regressed |
| --- | --- | --- |
| Width | 610 ms from 0 | 340 ms from 0 |
| Vertical drop | 500 ms from 0 | 270 ms from 0 |
| Height | 870 ms from 150 ms | 340 ms from 0 |
| Links | Rise 50 px, opacity 0 → 1, 360 ms each, start 210 ms, 50 ms stagger | Rise 8 px, opacity .75 → 1, 160 ms each, start 0, 12 ms stagger |
| Aside | Move left 20 px, opacity 0 → 1, 500 ms from 210 ms | Rise 8 px, opacity .75 → 1, 270 ms from 0 |
| Full score and reverse | 1,020 ms and 1× reverse | 340 ms and 1.7× reverse |

- Edge exercised the current menu at 1366 × 768, 1440 × 900, 1920 × 1080, 390 × 844 and 375 × 500. The captures include flat and compact opening, both closing destinations, interruption in both directions, an opening during the scroll morph and the menu over Hero, Assembly and Gallery. The current compact shell measures 54 px with a 27 px radius. The earlier shell measured 64 px with a 32 px radius. Both expanded corners measure 24 px. [Rendered trace](../../../memora-renaissance-evidence/navbar-restoration/curves/navbar-qa.json) · [Intermediate frame](../../../memora-renaissance-evidence/navbar-restoration/comparison/comparison-compact-open-2.png) · [Phone Gallery](../../../memora-renaissance-evidence/navbar-restoration/verified-interaction/showroom-menu-390.png)
- For compact at 1440 px, the measured opening reached the visual tolerance at 989 ms on the baseline and 993 ms on `dev`. The reverse reached its closed state at 1,027 ms and 1,024 ms respectively. The graph uses measured normalized shell width, panel reveal and first-link opacity. The 1,020 ms score and easing remain explicit in the source. [Curve comparison](../../../memora-renaissance-evidence/navbar-restoration/curves/navbar-motion-curves.png)
- The focus check kept Tab out of the clipped panel, then wrapped focus within the open shell. Escape restored the menu button. Normal dismissal retained the scroll lock through the reverse, while Collection routing and the Assembly anchor released it before navigation. A synthetic signed-in session at 320 px exercised a populated Notifications dialog over the closing menu, plus Cart, Orders and Profile links. The dialog retained its shared lock when the navbar finished closing. Guest routing to the sign-in page and reduced-motion application were covered. Safari, device hardware and live signed-in Gateway behavior remain unverified. [Interaction results](../../../memora-renaissance-evidence/navbar-restoration/verified-interaction/navbar-qa.json)

The restoration changes the [menu hook](../../components/ui/use-storefront-menu.ts), [navbar](../../components/ui/navbar.tsx), [navbar CSS](../../components/ui/storefront-navbar.module.css), [shared lock](../../lib/ui/use-dialog-scroll-lock.ts) and [notification inbox](../../components/shared/notification-inbox.tsx). [Browser capture](../../scripts/quality/capture-navbar-motion.mjs) records timing, geometry and navigation. The existing root and loading-cover scrollbar rule stays in effect.

Scoped ESLint, TypeScript, the Webpack production build and all 581 automated tests passed. [Build log](../../../memora-renaissance-evidence/navbar-restoration/final-build.txt) · [Unit tests](../../../memora-renaissance-evidence/navbar-restoration/tests.txt)

## Chapter III refinement · 2026-12-13

Reviewed `dev` at `d0ff5748b1e4df45fd70d940f53fdf808b4e9995` and carried forward the working V8 assembly. The review video named in the brief was absent from the available attachments and workspace. The comparison uses the local baseline render from the reviewed Gallery and new browser captures. [Previous desktop](../../../memora-renaissance-evidence/chapter-iii-refinement/before-1440.png) · [Previous phone](../../../memora-renaissance-evidence/chapter-iii-refinement/before-390.png) · [Previous macro hover](../../../memora-renaissance-evidence/chapter-iii-refinement/before-hover.png)

- The rendered review covers 320, 375, 390, 430, 768, 1024, 1280, 1366, 1440, 1920 and 2560 px. The 7/5 desktop composition, full-width supporting art, separate mobile crops and label placement were checked in Edge. At 320 px the Aurelia description wraps within its label. The current worktree has six exhibition images. The three optional product detail assets remain in the repository. [Desktop](../../../memora-renaissance-evidence/chapter-iii-refinement/responsive-confirmed/gallery-1440.png) · [Phone](../../../memora-renaissance-evidence/chapter-iii-refinement/responsive-confirmed/gallery-390.png) · [320 px](../../../memora-renaissance-evidence/chapter-iii-refinement/responsive-confirmed/gallery-320.png) · [2560 px](../../../memora-renaissance-evidence/chapter-iii-refinement/responsive-confirmed/gallery-2560.png)
- Browser layout fixtures checked one to five verified-card positions at both 390 and 1440 px. They used the rendered exhibit markup and measured panel bounds at every count. [Partial layout evidence](../../../memora-renaissance-evidence/chapter-iii-refinement/partial-layout.json)
- The public catalog verified `SIGNET_002_FP` in YG18K, `BAR_001_SW` in WG18K and `BYPASS_001_SW` in RG18K. The renderer checked exact variant IDs, GLB keys, mapping version 1.0 and gemstone slots. Each product was compared in soft and directional lighting. The delivered directional grade uses broad and narrow reflections plus a contact shadow at the authored lowest portion of the geometry. [Catalog and render report](../../../memora-renaissance-evidence/chapter-iii-refinement/catalog-and-lighting.json)
- The current document and full-page route loading cover hide their scrollbar indicators. Edge verified 40 customer URL entries with no right gutter or horizontal document overflow. Sixteen pages with enough content were checked with real wheel input and a keyboard return to the top. The menu stopped page scroll until Escape closed it, and the Collection design rail kept its own visible scrollbar and horizontal gesture. The results record redirects and pages that fit the viewport. Protected paths were checked through their public, unauthenticated surfaces. [Route evidence](../../../memora-renaissance-evidence/chapter-iii-refinement/customer-scrollbars.json) · [Menu and rail](../../../memora-renaissance-evidence/chapter-iii-refinement/modal-and-rail.json)
- The 21 handoff frames show the heading at raw progress .958, the leading artwork at .966 and the van fully outside the 1440 px frame at .977. The Gallery reaches its settled position at .988. Focus stayed out of the covered Gallery. The closed box was rechecked at scale 1 with .0476 model units of clearance. The wheel recording includes fine deltas, stops, reversals and navigation away, which removed the assembly trigger. [Frames](../../../memora-renaissance-evidence/chapter-iii-refinement/handoff-and-focus-final/handoff-contact-sheet.png) · [Wheel recording](../../../memora-renaissance-evidence/chapter-iii-refinement/verified-walk/gallery-walk.webm) · [Closed box](../../../memora-renaissance-evidence/chapter-iii-refinement/handoff-and-focus-final/closed-box.png)
- The hover check measured identical image source, size, local position and transforms, and observed zero detail requests through rapid pointer changes. Keyboard focus displays a solid outline, opens Nocturne on Enter and returns to Home through browser history. [Hover recording](../../../memora-renaissance-evidence/chapter-iii-refinement/verified-hover/quiet-hover.webm) · [Keyboard focus frame](../../../memora-renaissance-evidence/chapter-iii-refinement/verified-hover/gallery-keyboard-focus.png)
- With JavaScript disabled and with WebGL and gallery media unavailable, the Gallery kept usable links. Slow images held the exhibit dimensions. Emulated touch crossed the delivery boundary and opened Roseraie. [Fallback results](../../../memora-renaissance-evidence/chapter-iii-refinement/touch-and-focus-final/showroom-qa.json) · [Mobile recording](../../../memora-renaissance-evidence/chapter-iii-refinement/touch-and-focus-final/phone-touch.webm)
- Scoped ESLint, TypeScript, the Webpack production build and 581 automated tests passed. Node 22.17 needed experimental type stripping for the repo's TypeScript imports. Safari, physical touch and trackpad hardware and signed-in Gateway screens remain unverified. [Unit test log](../../../memora-renaissance-evidence/chapter-iii-refinement/unit-tests.txt) · [Build log](../../../memora-renaissance-evidence/chapter-iii-refinement/production-build.txt)
- Three local Edge runs per viewport against the Webpack production build measured median LCP of 1.15 s at 1440 px and 1.12 s at 390 px. Maximum CLS was .00103 and 0 respectively. All six initial Home loads resolved all three verified exhibits and made zero Gallery image requests before scroll. The measurements used `next start` locally with the live public catalog and a placeholder account origin. [Production measurements](../../../memora-renaissance-evidence/chapter-iii-refinement/production-performance.json)

The refinement changes the [Gallery markup](../../components/showcase/collection-showroom.tsx), [exhibition image and link](../../components/showcase/showroom-enhancements.tsx), [Gallery CSS](../../components/showcase/showroom.module.css), [home overlap](../../components/showcase/luminous-home.module.css) and [assembly focus gate](../../components/showcase/assembly/assembly-section.tsx). The [catalog binding](../../server/catalog/published-showroom.ts) points to the new variants. The [document policy](../../app/globals.css) and [full-page loading cover](../../components/ui/storefront-frame.tsx) share the scrollbar rule. The [offline renderer](../../scripts/quality/render-showroom-assets.mjs) and [browser capture](../../scripts/quality/capture-showroom.mjs) reproduce the assets and checks.

## Renaissance V8 · Physical continuity

The V8 browser captures measured the underlying model transforms on desktop and phone. The ring sat on the insert with zero measured contact gap and positive swept-lid clearance. The box kept scale 1 through the lid motion, then used the deliberately staged scale .41 for cargo delivery. The measured side and top cargo clearances were approximately .106 and .383 model units. The hatch closed after the load crossed the sill. [Baseline](../../../memora-renaissance-evidence/v8-before/baseline.json) · [Stage results](../../../memora-renaissance-evidence/v8/verified-stage/v8-checks.json) · [Cargo crossing](../../../memora-renaissance-evidence/v8/verified-stage/1440-cargo-crossing.png) · [Pose and velocity](../../../memora-renaissance-evidence/v8/pose-and-velocity.png)

The silk pass captured 42 forward and reverse frames on each of 1440 and 390 px. The early opening was interrupted at 0, 100, 250 and 500 ms. The checked reduced-motion, no-WebGL, short viewport and deep-link states kept usable content. The foundation still and live canvas were captured at matching poses on desktop and phone. [Silk comparison](../../../memora-renaissance-evidence/v8/silk-contact-sheet.png) · [Curtain checks](../../../memora-renaissance-evidence/v8/verified-curtain/v8-checks.json) · [Opening and fallback checks](../../../memora-renaissance-evidence/v8/interruptions/v8-checks.json) · [Poster comparison](../../../memora-renaissance-evidence/v8/poster-verification/)

## Chapter III · The Gallery of Identities

Chapter III started from `dev` at `de3d996`, which includes V7 and Global Motion. The initial showroom exposed one campaign picture at a time through a selector. The replacement presents the three verified collections in an asymmetric gallery and follows the real assembly departure. [Prior desktop](../../../memora-renaissance-evidence/chapter-iii/before-1440.png) · [Prior phone](../../../memora-renaissance-evidence/chapter-iii/before-390.png) · [Art direction and asset provenance](ART_DIRECTION.md#chapter-iii--the-gallery-of-identities)

- Edge captured all three exhibits at 320, 375, 390, 430, 768, 1024, 1280, 1366, 1440, 1920 and 2560 px. The desktop layout holds Aurelia beside stacked Nocturne and Roseraie, and the narrow layout keeps each link at full panel width in vertical order. The rendered review adjusted the crops, fixed implicit mobile grid columns and delayed the heading until the road mask had cleared it. [Desktop](../../../memora-renaissance-evidence/chapter-iii/gallery-1440.png) · [Mobile](../../../memora-renaissance-evidence/chapter-iii/gallery-390.png) · [Wide screen](../../../memora-renaissance-evidence/chapter-iii/gallery-2560.png) · [Aurelia macro](../../../memora-renaissance-evidence/chapter-iii/aurelia-detail-hover.png)
- The 11 handoff samples cover the closed van, movement, wheel travel, right-edge clearance and the static gallery boundary. The recorded walk includes slow wheel, fine pixel deltas, a pause, fast wheel and reverse, plus hover and keyboard navigation. A phone run uses emulated touch. [Handoff contact sheet](../../../memora-renaissance-evidence/chapter-iii/handoff-contact-sheet.png) · [Gallery walk](../../../memora-renaissance-evidence/chapter-iii/gallery-walk.webm) · [Phone touch](../../../memora-renaissance-evidence/chapter-iii/phone-touch.webm)
- Direct links reached the published collection destinations. Keyboard focus visited the exhibits in order, and Back returned to Home. Ready content and links rendered with JavaScript disabled. Forcing unavailable WebGL and a failed gallery image left the collection link functional. The gallery has no WebGL canvas of its own. [Browser assertions](../../../memora-renaissance-evidence/chapter-iii/showroom-qa.json)
- The live catalog confirmed all three exhibit template and finish IDs and mapping revision 1.0. Lumiere remains unmapped. The offline rendering audit verifies the exact variant, compatible round slots, GLB identity, image dimensions and sizes. The public catalog regression test covers unpublished/mismatched variants and an explicitly empty collection. [Catalog verification](../../../memora-renaissance-evidence/chapter-iii/catalog.json) · [Asset audit](../../../memora-renaissance-evidence/chapter-iii/assets.json)
- Three idle local runs per viewport produced median LCP of 1.30 s at 1440 px and 1.36 s at 390 px. CLS was 0.00103 and 0.00779 respectively, with zero showroom image requests during those initial reads. A separate dev recording with animation instrumentation measured 3.064 s LCP. The initial browser also observed the local account service's HTTP 503. These are local measurements. Physical mobile/trackpad, Safari, field INP and GPU retention remain unverified. [Home measurements](../../../memora-renaissance-evidence/chapter-iii/home-performance.json)
- The gallery walk verified teardown of all three showroom triggers when leaving Home. Slow media preserved the ready panel heights and visible links. The Impeccable pass flagged the large italic display treatment. The approved Manrope and Newsreader combination was retained after rendered review. [Design scan](../../../memora-renaissance-evidence/chapter-iii/impeccable-desktop.json)

## Global Motion · 2026-12-13

The working baseline was `dev` at `2f0a77db52ef3ccbe42a66d9bce9e6f9a551b6d3` with the in-progress V7 scenes. Source review covered engine ownership, navigation, CSS and WAAPI transitions, RAF, locks, 3D, state visibility and loading across the [Customer Web route inventory](ROUTE_INVENTORY.md). The local browser comparison started with the live working checkout. [Early route walkthrough](../../../memora-renaissance-evidence/global-motion/route-baseline.json)

| Priority | Observed behavior | Change |
| --- | --- | --- |
| P0 | Home was native. Marketing initialized Lenis with 1.26 s duration, exponential easing, lerp, simulated touch and a synthetic scroller proxy. The installed Lenis 1.3.17 uses duration and easing ahead of lerp when both are present. | One wheel owner in the root. One ticker. The document remains the actual scroller; responsive, balanced, cinematic and duration-based profiles are measurable in development. |
| P0 | Collection and chapter designs canceled vertical wheel, key and touch events. The chapter pinned a stage, stopped Lenis and advanced on wheel thresholds. Some pages modified Lenis options after mount. | Natural vertical chapter flow and native horizontal design overflow. Gallery links, buttons and anchors stay independently available. |
| P1 | Discovery waited for an outgoing page effect before route activation. Menu expansion and close were long. Body overflow could be released by the wrong overlay. | Start route activation immediately, use local loading states and short replacements, and allow menu animation to reverse. Gate focus and use reference-counted custom locks. |
| P1 | About ran a perpetual marquee, staged headings and zero-to-value counters. Product Detail covered information and media with long scroll reveals. | About and ready product content are readable at render. Retain bounded jewelry artwork movement in discovery and keep Studio input local to its existing controls. |
| P2 | Shared states had separate curves and indefinite shimmer. The scrollbar was hidden globally. | Shared timing, overlay states, limited skeleton shimmer and a visible native desktop scrollbar. |

Existing browser history, protected route contracts, published model identities, precise camera controls and server-owned progress provided the baseline for these changes. The [motion system](MOTION_SYSTEM.md) records route ownership and accepted motion ranges.

### Wheel profile measurements

Edge on Windows, 1440 × 900, local Next development. All candidates started at the top with the assembly assets already warmed. The timings report the first visible movement ≥1 px and reaching 95% of the commanded distance. Small deltas are synthetic precision-trackpad-like wheel events. The duration candidate used a .52 s cubic ease-out and the balanced multiplier.

| Profile | Single 160 px onset | Single 95% | Small delta onset / 95% | First reverse frame | Single destination |
| --- | ---: | ---: | ---: | ---: | ---: |
| Responsive | 13 ms | 497 ms | 16 / 149 ms | 21 ms | 144 px |
| Balanced | 12 ms | 680 ms | 48 / 359 ms | 4 ms | 128 px |
| Cinematic | 14 ms | 897 ms | 79 / 527 ms | 99 ms | 112 px |
| Duration | 13 ms | 330 ms | 31 / 87 ms | 33 ms | 128 px |

The smaller input latency and lower peak speed on fine deltas favored responsive lerp over the duration candidate. Home still uses the balanced scene scrub to keep the fabric and assembly legible after reversal. Browser frame p95 was 17–34 ms across the measured patterns. These observations are local and include browser, development and software-rendering load. [Raw inputs, positions, targets, velocities and render samples](../../../memora-renaissance-evidence/global-motion/profiles.json)

The selected combination reproduced 15 ms single-input onset, 499 ms to 95% of the single input, 16 ms onset on small deltas and 16 ms reversal. Every sample in this last run had a frame-interval p95 of about 17 ms. [Selected profile rerun](../../../memora-renaissance-evidence/global-motion/profile-selected.json)

### Route and interaction coverage

The matrix covers 41 Customer Web entries on desktop, a 390 px emulated phone and a reduced-motion desktop context, including redirects, a public published Signet design and isolated missing identifiers. Each result records the actual destination, status, engine, heading/loading region, canvas, overflow and page errors. Isolated rechecks cleared initial redirect timing and hydration errors. The WebAR demo returned its expected 404 outside the QA gate. Nine primary surfaces also rendered at 320 px with zero horizontal overflow. [Desktop matrix](../../../memora-renaissance-evidence/global-motion/routes-desktop.json) · [Phone matrix](../../../memora-renaissance-evidence/global-motion/routes-mobile-390.json) · [Reduced-motion matrix](../../../memora-renaissance-evidence/global-motion/routes-reduced.json) · [Isolated rechecks](../../../memora-renaissance-evidence/global-motion/route-rechecks.json)

| Surfaces | Scroll and navigation exercised | Component and loading state reached | Responsive and reduced-motion evidence |
| --- | --- | --- | --- |
| Home | Wheel, reverse, Page Up/Down and other keyboard paths through discovery, menu route action, reload and scene cleanup | Curtain and canvas handoff, projected notes, menu interruption, focus trap, Escape and focus restoration | Desktop, 390 px touch, short static viewport, live reduced-motion switch and static alternatives |
| Collection, chapter and published Product Detail | Vertical scroll, keyboard, scrollbar thumb drag, native horizontal swipe and buttons, chapter anchor, Back and Forward | Ring links, available gallery and immediate selected material; actual catalog read | Desktop recording, phone touch recording, 320 px and reduced-motion route renders |
| Studio and design URLs | Native canvas and panel ownership, no Lenis on Studio | Verified model zoom, material selection with canvas identity retained, Add second ring dialog, Save menu and unavailable shared design link | Desktop recording and 320/390 px and reduced-motion route renders; mobile canvas gestures require a device pass |
| Cart, checkout, identity, Orders, delivery, personalizing, claims, consultation, privacy and memory | Native route rendering, guard/recovery or redirect, read-only guest navigation | Public, missing-record, session and service fallback states; issued invites, validated guest checkout, order detail, uploads and payment paths require authorized fixtures | Route renders on desktop, at 390 px and in reduced motion; 320 px on selected transaction destinations |
| About, Blog, Sizing, compatibility routes and 404 | Discovery policy on content pages, final-route policy on redirects and native 404 | Readable marketing text, actual redirect destination, browser error fallback | Desktop, 390 px and reduced-motion route renders |

The desktop journey reached Studio from the menu through the actual Collection, chapter and Signet listing. Cart, checkout and Orders used the local guest flow. The account and cart service returned an unavailable state during the run. Existing payment, consent, custody, account and order writes therefore remain unverified here. [Desktop journey](../../../memora-renaissance-evidence/global-motion/desktop-navigation.webm) · [Desktop assertions](../../../memora-renaissance-evidence/global-motion/desktop-navigation.json) · [Studio dropdown, dialog and material](../../../memora-renaissance-evidence/global-motion/studio-controls-and-overlays.webm) · [Cart, Checkout and Orders evidence](../../../memora-renaissance-evidence/global-motion/cart-checkout-order-guards.webm) · [Phone swipe](../../../memora-renaissance-evidence/global-motion/mobile-touch.webm)

The manual rendered review covered the curtain midpoint, box cargo hold, Collection artwork/CTA, the Studio control groups and the narrow chapter boundary. The review moved the gallery controls above the cards and matched the skeleton to the rail. The initial Impeccable scan also led to larger navigation labels, higher-contrast Collection copy and a simpler heading outline. Home retains the brand serif and porcelain palette. Headless Chromium supplies touch and delta simulation. Physical trackpad, touch hardware, Safari and WebAR camera remain outside this local evidence. [Design scan](../../../memora-renaissance-evidence/global-motion/impeccable-desktop.json)

### Runtime and code verification

The final Home lifecycle run measured 1.428 s LCP and 0.00104 CLS in the local browser. Five long tasks reached 207 ms in development. Each of three client route round trips recreated exactly two owned Home triggers and one chapter canvas, then removed them on Collection. Collected JS heap after leaving Home was 31.25, 32.31 and 33.15 MB. That short series confirms the lifecycle assertions and leaves long-session heap, GPU retention, field INP and hardware frame pacing open. [Runtime checks](../../../memora-renaissance-evidence/global-motion/journey.json)

Scoped ESLint, TypeScript after route-type regeneration, Git whitespace checks and all 581 Node regression tests passed. The local profile logs and recordings include no real customer payload.

### V7 chapter evidence

- The supplied reference video was unavailable in the local files searched. The comparisons use newly captured V6 and restored Chapter II frames. [V7 baseline](../../../memora-renaissance-evidence/v7-before/) · [Story and blocking](ART_DIRECTION.md)
- The V7 score was rendered at 390 × 844 and 1440 × 900. The checks covered ring and cargo holds, readable and fading annotations, glass/stone contact, reverse, anchors, reload and Showroom. The separate 1920 × 1080 check measured the intermediate curtain overlap in pixels and verified reverse reconstruction. [Final V7 checks](../../../memora-renaissance-evidence/v7-suite/final-checks.json) · [First Encounter to Showroom](../../../memora-renaissance-evidence/v7-suite/v7-full-slow.webm) · [Reverse](../../../memora-renaissance-evidence/v7-suite/v7-full-reverse.webm) · [Emulated touch](../../../memora-renaissance-evidence/v7-suite/v7-full-touch.webm)
- Additional V7 recordings cover [fast scroll](../../../memora-renaissance-evidence/v7-suite/v7-full-fast.webm), [wheel](../../../memora-renaissance-evidence/v7-suite/v7-full-wheel.webm) and [small trackpad-like deltas](../../../memora-renaissance-evidence/v7-suite/v7-full-trackpad.webm). The V7-only lifecycle run measured LCP 1.476 s and CLS 0.00103, with no-JS, reduced motion, unavailable WebGL and forced model-failure fallbacks. [V7 lifecycle](../../../memora-renaissance-evidence/v7-after/lifecycle.json)

## Chapter II · Restored scene · 2026-12-13

The archived assembly source, engraving helpers and six fallback stills were restored behind the V6 curtain. Desktop and mobile kept the initial model pose throughout the silk lift and used a single canvas for the chapter. The restored live reads supplied both published templates.

- Chromium verified the six contact annotations, seven gaps with the annotation hidden, the reverse positions and the reduced-motion switch at 1440 × 900 and 390 × 844. The narrow 320 × 667 fallback used the ordered story without horizontal overflow. [Desktop contact sheet](../../../memora-renaissance-evidence/chapter-ii-recovered/1440-contact-sheet.png) · [Mobile contact sheet](../../../memora-renaissance-evidence/chapter-ii-recovered/390-contact-sheet.png) · [Rendered checks](../../../memora-renaissance-evidence/chapter-ii-recovered/review.json)
- Scoped ESLint and TypeScript passed. The 28 focused tests covered the public Catalog, gemstone fit and Studio engraving. The continuous recording used SwiftShader and includes capture overhead. Its frame timings describe the local software-rendered test. [Continuous recording](../../../memora-renaissance-evidence/chapter-ii-recovered/chapter-ii-scroll.webm) · [Recorded timings](../../../memora-renaissance-evidence/chapter-ii-recovered/recording.json)

## Renaissance V6 · 2026-12-13

The working baseline was dev at 86e80e6c6cc10a3853af0caa309fea638424a205. The named MP4 was absent from the supplied attachment and local media search. Comparison used new browser captures of the V5 checkout and the failure points described in the brief. [Before, studies and after](../../../memora-renaissance-evidence/v6-after/before-studies-after.png) · [Art direction and shared-plane contract](ART_DIRECTION.md)

- Edge captured 21 points per direction at 1440 × 900, 1920 × 1080 and 390 × 844. The 375 × 667 viewport used 21 normal-flow checkpoints. All 147 PNG dimensions were verified. At the midpoint the live incoming pixels accounted for 51% of the contrast sample at 1440 px and 53% at 1920 px, with matching reverse measurements. Controls became interactive at handoff. [Desktop forward](../../../memora-renaissance-evidence/v6-after/1440x900-forward-contact-sheet.png) · [Desktop reverse](../../../memora-renaissance-evidence/v6-after/1440x900-reverse-contact-sheet.png) · [Phone forward](../../../memora-renaissance-evidence/v6-after/390x844-forward-contact-sheet.png) · [Phone reverse](../../../memora-renaissance-evidence/v6-after/390x844-reverse-contact-sheet.png) · [Short-phone fallback](../../../memora-renaissance-evidence/v6-after/375x667-fallback-contact-sheet.png)
- The capture suite ran at 12 viewports. It verified the Trace range and SoundWave radio after handoff, direct Trace reload, an in-progress hash change, Showroom navigation, Back and Forward, responsive resize, Escape, logo return and live reduced motion. Navbar radii followed 0, 32, 24, 32 and 0 px within the animation sampling tolerance. A Porcelain poster fixture with no slider, heading or Trace component completed the reveal and reversed its focus gate. Pending readiness kept normal flow. [Browser manifest](../../../memora-renaissance-evidence/v6-after/manifest.json) · [Handoff regression](../../../memora-renaissance-evidence/v6-after/handoff.json) · [Porcelain frame](../../../memora-renaissance-evidence/v6-after/porcelain-fixture-midpoint.png)
- The slow desktop recording includes a pause and a reverse traversal. Edge logged 434 animation-frame intervals during capture, with a 16.7 ms median and 17.2 ms p95. The recordings include normal wheel input, small-delta wheel input and emulated touch. The rendered Impeccable scans and manual review compared the two studies, the portrait crop and the incoming content hierarchy. [Study A](../../../memora-renaissance-evidence/v6-studies/curtain-1440x900-lift.webm) · [Study B](../../../memora-renaissance-evidence/v6-studies/curtain-1440x900-sculptural.webm) · [Slow and reverse](../../../memora-renaissance-evidence/v6-after/curtain-1440x900-slow.webm) · [Fast](../../../memora-renaissance-evidence/v6-after/curtain-1440x900-fast.webm) · [Wheel](../../../memora-renaissance-evidence/v6-after/curtain-1440x900-wheel.webm) · [Small deltas](../../../memora-renaissance-evidence/v6-after/curtain-1440x900-trackpad.webm) · [Phone touch](../../../memora-renaissance-evidence/v6-after/curtain-390x844-touch.webm)
- Three warm local Edge runs per size had median LCPs of 1.25 s at 1440 px and 1.22 s at 390 px. CLS was 0.0010 and 0.0078. Two Home–Collection round trips detached the curtain and restored one scene per return. The post-collection JS heap samples were 21.8, 24.4 and 25.0 MB; this short run leaves long-session memory growth unverified. The no-JavaScript anchor and the blocked-portrait fallback worked. Focused ESLint, TypeScript and the Git whitespace check passed. [Vitals and lifecycle](../../../memora-renaissance-evidence/v6-after/lifecycle-vitals.json) · [Portrait fallback](../../../memora-renaissance-evidence/v6-after/portrait-fallback.png) · [Desktop Impeccable](../../../memora-renaissance-evidence/v6-after/impeccable-desktop.json) · [Phone Impeccable](../../../memora-renaissance-evidence/v6-after/impeccable-mobile.json)

## Renaissance V4 · 2026-12-13

The baseline was captured from the clean `dev` checkout at `d1d9c4794a036bbb3b7965a83b5f0148591b75ed`. The original recording named in the brief was absent from the supplied attachment. A new recording from that revision reproduces the double exposure and the isolated fingerprint. V4 is in the same working tree. [Visual decisions, asset provenance and storyboard](ART_DIRECTION.md)

[V3 reproduction](../../../memora-renaissance-evidence/v4-before/v3-reproduction.webm) · [V4 continuous scroll](../../../memora-renaissance-evidence/v4-after/silk-reveal-scroll.webm) · [Recording verification](../../../memora-renaissance-evidence/v4-after/video-verification.json) · [Campaign studies](../../../memora-renaissance-evidence/v4-after-studies-sheet.png)

[Before desktop](../../../memora-renaissance-evidence/v4-before-desktop-sheet.png) · [Before phone](../../../memora-renaissance-evidence/v4-before-mobile-sheet.png) · [After desktop](../../../memora-renaissance-evidence/v4-after-desktop-sheet.png) · [After phone](../../../memora-renaissance-evidence/v4-after-mobile-sheet.png) · [Other viewport sizes](../../../memora-renaissance-evidence/v4-after-sizes-sheet.png) · [Verified PNGs](../../../memora-renaissance-evidence/v4-after/png-verification.json)

```powershell
node scripts/quality/capture-renaissance.mjs http://localhost:5176 ../memora-renaissance-evidence/v4-after flagship-v4
```

- Browser verification covered 11 viewports and 37 screenshots. Desktop and phone were paused at every 10% increment. In the new desktop sequence, the silver demonstration follows the warm campaign in its own stage while the gold ring leaves in the original photograph. The paused frames show a continuous editorial composition, with the CTA leaving only after the next heading and stage enter. On phones, the independent crop holds the signet lower in the frame and Trace enters beneath the content group. The expanded menu uses a matching campaign still life. [Browser manifest](../../../memora-renaissance-evidence/v4-after/manifest.json) · [Expanded menu](../../../memora-renaissance-evidence/v4-after/1440x900-navbar-expanded.png)
- Computed navbar radii followed 0 → 32 → 24 → 32 → 0 at 1440 and 390 px. The drawer reversed during opening and reopened during closing. A frame-by-frame desktop probe measured a maximum sampled radius change of 1.00 px and verified Escape focus restoration. Signed-in controls and unread notifications were verified with isolated read fixtures. [Runtime checks](../../../memora-renaissance-evidence/v4-after/runtime.json)
- Fast and reverse scroll, mouse wheel, small pixel wheel input that approximates trackpad deltas, an emulated touch gesture, direct anchor reload, Back/Forward and resize passed. Live reduced motion removed the owned trigger and retained the hero height. Two trips to Collection removed the trigger on departure, and each return restored one. Slow and failed media left the CTA and the layout stable. The JavaScript-disabled campaign and native anchor worked. Trace's keyboard range and touch selection remained usable. All six menu links were visible and Escape restored focus at 320 × 760, 844 × 390 and 1440 × 480. [Compact menu and touch checks](../../../memora-renaissance-evidence/v4-after/compact-and-touch.json)
- Axe reported 27 checks passed and zero violations in the flat and expanded presentations at both widths. Image-background contrast required manual review. Moving-frame hero text samples across both widths measured at least 11.33:1. Rendered Impeccable scans and manual critique assessed the two studies and frame sheets. The scans retained the brief's italic accent and uppercase eyebrow, the warm palette and an existing Journey wrap. [Axe and contrast](../../../memora-renaissance-evidence/v4-after/accessibility.json) · [Desktop detector](../../../memora-renaissance-evidence/v4-after/impeccable-1440x900.json) · [Phone detector](../../../memora-renaissance-evidence/v4-after/impeccable-390x844.json)
- Local Edge lab desktop LCP was 1.51 s before and 1.70 s after, with CLS 0.0006 → 0.0007. Mobile LCP was 0.68 s before and 0.79 s after, with CLS about 0.0005 in both runs. The continuous scroll recording also logged browser animation-frame intervals, with a 16.7 ms median and 34.3 ms p95 over 300 samples while recording. This evidence describes the local browser with capture overhead. Production timing, physical trackpad and live authenticated Gateway coverage remain open.
- Scoped lint, TypeScript and 12 navigation and account-client regression tests passed. The change touches the active hero, its motion and CSS, the incoming Trace spacing, homepage navbar styling, campaign WebPs and the existing QA capture profile. The logo artwork and engraving controls use their established code and data. [Regression log](../../../memora-renaissance-evidence/v4-regression.log) · [Webpack build](../../../memora-renaissance-evidence/v4-webpack.log)

## Renaissance V3 · 2026-12-13

Baseline `4aa202674b049c8bab8b5a1d3f77b846f147de3e` was captured from the clean `dev` checkout. V3 remains in the same working tree. [Art direction and adaptive brand](ART_DIRECTION.md) record the two studies, type and spacing, official logo treatments, assets and scroll score.

[Baseline evidence](../../../memora-renaissance-evidence/v3-before/manifest.json) · [V3 browser manifest](../../../memora-renaissance-evidence/v3-after/manifest.json) · [Logo contact sheet](../../../memora-renaissance-evidence/v3-after/logo-contact-sheet.png) · [Composition studies](../../../memora-renaissance-evidence/v3-after-studies-sheet.png)

[Before](../../../memora-renaissance-evidence/v3-before-baseline-sheet.png) · [Desktop](../../../memora-renaissance-evidence/v3-after-desktop-sheet.png) · [Phone](../../../memora-renaissance-evidence/v3-after-phone-sheet.png) · [Other viewports](../../../memora-renaissance-evidence/v3-after-viewports-sheet.png) · [PNG verification](../../../memora-renaissance-evidence/v3-after/png-verification.json)

```powershell
node scripts/quality/capture-renaissance.mjs http://localhost:5176 ../memora-renaissance-evidence/v3-after flagship-v3
```

- The capture covers 11 viewports, initial and settled art, desktop match-cut timing, the short phone cut, compact and expanded navigation, Trace entry and footer branding. Manual inspection moved the mobile macro focal point lower, kept the wordmark at 390 px and saved the symbol-only treatment for the narrowest header. The first desktop anchor reload restored the extended hero's prior scroll coordinate. The rerun resolves the actual chapter with the 84 px offset. The capture harness preserves caret styles during early frames to avoid adding attributes to inputs while React hydrates.
- Browser-only ScrollTrigger instrumentation recorded one instance on Home and zero on Collection across three round trips. Browser Forward/Back, delayed route pending, resize to portrait and landscape, live reduced motion, still-image fallback, failed and delayed macro, JavaScript-disabled navigation and a failed symbol image all ran. Frame intervals in the Edge development probe had a median of about 16.5 ms over 24 scroll steps. The homepage created zero canvases. [Lifecycle and fallback evidence](../../../memora-renaissance-evidence/v3-after/runtime.json)
- The signed-in 320 px browser fixture checked Profile, Cart, unread count, notification dialog and Escape with controlled read responses. The actual local account session returned HTTP 503 with the Gateway unconfigured. [Browser console](../../../memora-renaissance-evidence/v3-after/console.json)
- Narrow and low-height expanded menus kept all six links reachable at 320 × 760, 844 × 390 and 1440 × 480. Escape restored focus, and the browser served the 16, 32 and 48 px favicon frames. [Navbar and favicon checks](../../../memora-renaissance-evidence/v3-after/logo-nav.json)
- Axe reported zero violations on flat and expanded menus at 1440 and 390 px and requested manual color review on image backgrounds. Spot checks across the moving hero measured 13.40:1 or higher for the sampled text and CTA. Porcelain on the lightest navbar stop measured 8.64:1, Flat Gold on Deep Ocean 5.11:1, and Deep Ocean on Glacier 11.37:1. These spot checks supplement the rendered review. [Axe results](../../../memora-renaissance-evidence/v3-after/accessibility.json) · [Contrast samples](../../../memora-renaissance-evidence/v3-after/contrast.json)
- The Impeccable method used manual visual review and rendered detector scans at both main viewports. The detector retained the brief's Newsreader accent, eyebrow and warm palette, and reported a narrow heading in the existing Journey chapter. The art review compared the importance of the ring, face, caption placement and CTA between the two photos. [Desktop detector](../../../memora-renaissance-evidence/v3-after/impeccable-1440x900.json) · [Mobile detector](../../../memora-renaissance-evidence/v3-after/impeccable-390x844.json)
- Scoped ESLint, TypeScript and 12 focused storefront and account-client tests passed. [Regression log](../../../memora-renaissance-evidence/v3-regression.log) · [Webpack build](../../../memora-renaissance-evidence/v3-webpack.log)
- Individual unthrottled Edge development runs measured desktop LCP at 1.21 s before and 2.18 s after, with CLS 0.0010 → 0.0006. Phone LCP was 1.18 s before and 1.24 s after, with CLS 0.0031 → 0.0005. The extra desktop scroll space begins beyond the initial viewport. These runs are local lab samples.

The changed runtime files cover the First Encounter component, its scoped motion and CSS, the shared synthetic Fingerprint paths, the Home presentation of the existing navbar, the reusable logo, favicon, local imagery and the footer signature. The capture profile and design handoff record this revision. The milestone does not require new backend fields. Production performance, field CWV, screen-reader coverage and authenticated service acceptance remain separate checks.

## Renaissance V2 · 2026-12-13

V2 was implemented in the `dev` working tree at baseline `84bfcd4676bccd8668a39d214ef704e4bbba89b3`. The [scene plan](V2_SCENES.md) records the seven scenes and their destinations. [Art direction](ART_DIRECTION.md) records asset provenance and the implementation choices. The [backend handoff](BE_HANDOFF.md) covers the existing routes and data required for a future live preview.

### Browser evidence

Local Microsoft Edge ran against `http://localhost:5176`. The adjacent evidence directory contains [10 baseline PNGs and their manifest](../../../memora-renaissance-evidence/v2-before/manifest.json) and [54 V2 PNGs and their manifest](../../../memora-renaissance-evidence/v2-after/manifest.json). The V2 images include first and settled hero, three desktop scroll positions, trace stages and both modes, all collection selections, Atelier finishes, Journey, Memory Lens, footer and the expanded menu. The [PNG verification index](../../../memora-renaissance-evidence/v2-after/png-verification.json) records the decoded sizes.

[Baseline contact sheet](../../../memora-renaissance-evidence/v2-before-sheet-1.png) · [Desktop scenes](../../../memora-renaissance-evidence/v2-after-sheet-1.png) · [Desktop motion and chapters](../../../memora-renaissance-evidence/v2-after-sheet-2.png) · [Phone scenes](../../../memora-renaissance-evidence/v2-after-sheet-3.png) · [Phone motion and chapters](../../../memora-renaissance-evidence/v2-after-sheet-4.png) · [Viewport and landscape checks](../../../memora-renaissance-evidence/v2-after-sheet-5.png)

```powershell
node scripts/quality/capture-renaissance.mjs http://localhost:5176 ../memora-renaissance-evidence/v2-after flagship-v2
```

- All 11 viewports returned HTTP 200 with zero horizontal overflow, page exceptions or hydration errors. Desktop and phone runs verified the engraving anchor, keyboard and touch reveal, all four collection selections, Atelier finishes, native Memory Lens details, menu focus restoration and Collection Back. [Route checks](../../../memora-renaissance-evidence/v2-after/routes-and-contrast.json) also verified the four collection destinations, Studio entry, My Memories and order-support entry. The local account session endpoint returned HTTP 503 with the Gateway unconfigured.
- Fast and reverse scroll and three Home → Collection → Home cycles passed. Browser instrumentation counted one owned desktop ScrollTrigger on Home and zero on Collection, at tablet width and with reduced motion. Returning home, widening the viewport and restoring motion each recreated one trigger. The homepage created zero canvases. [Runtime probe](../../../memora-renaissance-evidence/v2-after/runtime.json)
- Returning to an anchor, Back/Forward and the static presentation without JavaScript passed. Forced image failures verified the eager hero's photographic fallback and the engraving sequence's readable alternative. An artificially delayed and aborted showroom request preserved the previous collection and recovered on retry. Model-load failure applies to a future 3D Atelier. The current Atelier uses the photographic finish demo.
- Manual review caught copy overlapping the stone near 1024 px, the clipped landscape ring and a cramped short-viewport menu. The revised crop, grid placement and menu spacing were recaptured. The gallery captures wait for the selected plate to finish revealing. Impeccable's rendered review retained the Newsreader italic and warm palette heuristics, both part of Luminous Identity. [Rendered critique](../../../memora-renaissance-evidence/v2-after/impeccable.json)
- Axe reported 27 passes and zero violations at 1440 and 390 px, with image-background contrast marked for manual review. Palette spot checks for hero and Memory text and the primary CTA yielded ratios of 8.85–15.94. The signed-in read fixture verified Profile, unread notification, inbox, Escape and Cart. [Accessibility evidence](../../../memora-renaissance-evidence/v2-after/accessibility.json)

### Build, local performance and open checks

- Scoped ESLint passed. The production build and its TypeScript pass completed with 103 generated routes. Turbopack warned about the existing gated WebAR target's broad file pattern. The existing domain and BFF suite passed 581 tests. [Production build](../../../memora-renaissance-evidence/v2-production-build.log) · [Test log](../../../memora-renaissance-evidence/v2-domain-tests.log)
- In unthrottled Edge development, desktop LCP moved from 3.47 s to 1.34 s and CLS from 0.0033 to 0.0009. Phone LCP moved from 1.18 s to 1.24 s and CLS from 0.0045 to 0.0031. The baseline desktop sample includes cold compilation. These are individual development timings. Hero crops are 142 KB and 81 KB, below-fold media is lazy and the Atelier adds no WebGL work to the homepage.
- The standalone production guard rejected startup because the HTTPS Gateway bases, account origin and session secret are missing in this environment. Production lab measurements, field LCP/INP/CLS, authenticated checkout and write workflows, screen-reader testing and physical-ring WebAR remain open. Local fixtures were isolated to the browser checks. [Startup check](../../../memora-renaissance-evidence/v2-production-start.log)

## Renaissance V1 archive

Scope is the Luminous Identity foundation and flagship homepage on `dev`, based on `13b523a`. The redesign covers Home and its shared-navbar treatment. Collection, Product, Studio and the protected surfaces follow the phase order in [the route inventory](ROUTE_INVENTORY.md). [Art direction and asset provenance](ART_DIRECTION.md) document the selected composition.

## Evidence

Screenshots and browser manifests are stored in the adjacent `memora-renaissance-evidence` folder, outside Git. Baseline was captured from detached commit `13b523a`. The flagship was captured from a QA checkout with the application files from `dev`. Both temporary checkouts were removed during cleanup. The current `dev` server uses port 5176.

[Baseline contact sheet](../../../memora-renaissance-evidence/before-contact-sheet.png) · [Flagship contact sheet](../../../memora-renaissance-evidence/release-candidate-contact-sheet.png) · [PNG verification index](../../../memora-renaissance-evidence/png-verification.json) · [Browser run](../../../memora-renaissance-evidence/release-candidate/manifest.json) · [Typography specimens](../../../memora-renaissance-evidence/release-candidate/type-specimens.png)

The verification index covers 22 baseline and 24 final PNGs. Four intentionally retained startup frames show the old black curtains. The revised frames decoded successfully and showed no blank views.

```powershell
node scripts/quality/capture-renaissance.mjs http://localhost:5176 ../memora-renaissance-evidence/current flagship
```

The old desktop startup captures show the GSAP curtain covering the viewport. A warm retry captured the [settled desktop homepage](../../../memora-renaissance-evidence/before/home-1440-settled.png). The desktop and mobile baselines show widely tracked metadata, a darkened ring and long scroll scenes. Orders and My Memora show their service-unavailable state in the local no-Gateway setup. Desktop baseline captures include public routes, redirect and error shells. The broader mobile baseline timed out on Collection and Cart. Protected record captures remain open.

## Checks

- Existing domain and BFF suite passed 581 tests with Node 22.17 and TypeScript stripping.
- Application TypeScript and focused ESLint passed. The first TypeScript run included unrelated third-party QA sources under the Git-ignored `coverage/` directory. TypeScript and ESLint now exclude that generated directory and the project skill files.
- The final [Webpack production build](../../../memora-renaissance-evidence/webpack-current.log) completed on `dev`, including TypeScript, static generation and postbuild.
- Edge rendered the homepage across nine widths from 320 to 1920 px with zero horizontal overflow and no page exceptions. At 1440 and 390 px it opened the engraving anchor, switched samples, verified keyboard reveal endpoints and returned from Collection with browser Back. At 390 px it also verified touch selection and range input, reduced motion and static rendering without JavaScript. At 320 px Escape closed the keyboard-opened menu and restored focus.
- The [motion and links probe](../../../memora-renaissance-evidence/release-candidate/motion-and-chapters.json) verified Aurelia and Nocturne destinations, fast and reverse scroll, a live reduced-motion change and the 768 px crop after resize. The first compiled media query suppressed desktop motion. The conventional `min-width` query fixed it, and the final browser measured the photo plane transform at 380 px.
- Impeccable 0.1.46 reported zero findings on the scoped source scan. That scan uses regex mode. The rendered desktop axe scan reported 21 passes, zero violations and manual contrast review on image backgrounds. Manual inspection caught a cropped portrait ring on mobile and tablet, a tight desktop headline-to-object gap, and a low-resolution Collection image. The revised layout separates the product from the copy on narrow screens and uses original Collection plates.
- The [Impeccable browser rerun](../../../memora-renaissance-evidence/release-candidate/impeccable-browser.json) confirmed the small-control and single-word line findings cleared after a typography pass. It retained three appearance heuristics for the two deliberate Newsreader accents and the existing warm light ground. The Luminous Identity palette and serif pairing govern this surface.
- Three type pairings were rendered with Vietnamese and `₫`. Edge DevTools identified Manrope SemiBold and Newsreader Medium Italic on the full sample strings, with no fallback family in the two chosen samples.
- Public campaign images and engraving examples are local. The new surface adds no dependency, API contract or live write. Active catalog and protected business paths keep their established boundaries.

## Local performance and self-assessment

The final unthrottled Edge development run measured LCP 2.76 s and CLS 0.036 at 1440 px, compared with LCP 1.08 s and CLS 0.006 at 390 px. Native scroll keeps the photographic layer unpinned. Gallery and chapter images load below the first view. The desktop lab sample exceeds the 2.5 s target. A production trace and field data are needed for performance acceptance.

Provisional flagship rubric gives Design 8.0, Usability 7.8, Creativity 7.5 and Content 7.8. Weighted score is 7.82/10. Image composition and typography drive design. Accessible controls and browser regression support usability, with screen-reader and live Gateway acceptance still open. The engraving reveal carries the creative concept, while the collection route and campaign copy provide a clear next action. This is an internal review.

## Remaining acceptance

- Measure field LCP, INP and CLS with real traffic. Development timings and local lab evidence do not establish p75.
- The local production startup guard reports missing HTTPS Gateway bases, account origin and session secret. An authorized runtime configuration is needed for a production smoke test.
- Verify authenticated checkout, deposits, quotes and order writes against authorized test sessions. Continue with scoped Fingerprint and SoundWave permission, design submission and Manager review, handover QR, claims, Memory media/PIN and physical WebAR acceptance. Published template data and an authorized test Gateway are required.
- Rebuild the collection and product showroom next. Proceed to Studio, then commerce and the protected routes. The current evidence does not establish a system-wide redesign score or Awwwards recognition.

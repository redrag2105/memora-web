# Product Detail D0 · Business and configuration integrity

Reviewed `dev` at `0a031f0` and the in-progress P3-R2, P3-R3 and Studio work. The shared `engraving-controls.tsx` implementation is present in the Git index as an added file and is absent from HEAD. Original, Preset and Product Detail import the shared controls. The sibling `mainflows/LATEST` was unavailable in this checkout.

## Source changes

- Product Detail requires a deliberate published package choice, including No engraving. A published non-engraved configuration can still provide a labeled reference estimate before selection. Existing direct purchase, quote revalidation and Lunar preview remain in place. A late price check or Cart receipt cannot continue the previous selection into Checkout after the configuration or account changes. The existing Cart adapter verifies the expected actor before writing.
- Changing one gemstone no longer clears an unreadable-selection flag. Explicit recovery retains readable slots and their unresolved certificate checks. Invalid Memory input cannot turn an otherwise valid engraving choice into an unresolved package.
- The demo preserves Text, Fingerprint and SoundWave choices independently. An explicitly chosen No engraving clears the active selections. Prepared choices remain available to reselect in the same tab. Public sample preferences and development demo state are separate. An unsupported demo combination stays on the simulated purchase path. Leaving an unsupported demo returns to the existing catalog selection. Preset Studio receives valid catalog fields and the existing same-tab previews where applicable.
- The engraving editor commits a local preview. Cancelling an edit preserves the previous choice. SoundWave can defer even when its sample artwork is unavailable. The existing recorder and waveform pipeline handle uploads, replacement and audio preparation in the current tab. Fingerprint capture remains in-store after the first deposit.
- The finer details shows each active engraving and whether setup is pending, a preview is prepared, or placement needs review. The shared Digital Memory eligibility predicate and Keepsake editor provide optional selection and reflect a scoped device draft only after successful storage or readback.

## Contract limits

- Catalog purchase still accepts one published package. Production Text, combined engravings, early authorized SoundWave transfer and automatic association of a device Memory draft to an ordered ring require additional contracts. A prepared preview and a saved device letter are separate from official source submission and published WebAR.
- The requested Phone OTP and optional-email policy is the D0 target. The current `server/cart/place-order.ts` still binds a verified guest email to the current Cart and recipient. The phone verification route supplied in this checkout only handles an isolated preview. Product Detail no longer promises a particular verification channel. The actual checkout retains the active proof requirements until a live OTP contract is available.
- The Lunar preview prices are marked as previews. Charged totals and any actual discounts still come from the existing Commerce path. No Cart or Checkout quantity or personalization contract was changed.

## Owner checks

1. Open a fresh Product Detail. Verify that selecting a supported material, size, gemstones and an explicit published engraving produces a current estimate and enables direct purchase. Exercise size and material changes, delayed estimates, account changes and the latest-price confirmation using authorized fixtures.
2. Carry an unreadable selection alongside readable gemstone settings. Pick a different stone and confirm the warning remains. Explicitly remove unreadable selections and confirm readable choices and certificate review remain.
3. In the development demo, configure Text, Fingerprint and SoundWave. Try No engraving, reselect an option, cancel a replacement recording, and verify an unsupported combination uses the simulated ticket. Open Preset Studio with current valid choices, then return through the existing route.
4. For both eligible services, select Memory, save or defer a letter, deselect and reselect the service, and check the scoped status. Text and No engraving are ineligible. Verify Cart and Checkout review with authorized fixtures and compare evidence against the active backend contract.

Source review only. Automated tests, typecheck, build verification, browser testing, screenshots and recordings were not performed.

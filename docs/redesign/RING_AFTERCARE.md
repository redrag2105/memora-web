# Product detail aftercare and configured imagery

The Finer Details uses the same model, metal and model-supported gemstones as the product gallery. Both request the same cached 768 px render. If rendering fails, an original catalog photograph remains available with its own caption. Preview geometry does not represent the selected ring size or a commissioned engraving.

The maintenance section and Wear & Care Guide reuse the six approved mobile illustrations. The engraving care note appears only for the selected Fingerprint or SoundWave package. The previous customer-facing rollout notice was removed. The three-column table presents current care-plan benefits and the 12-month technical warranty until the new policy is confirmed. There is no public detailed policy destination in the inspected routes. Account Claims is a protected service workspace, so it is not linked as a policy page.

## Activation dependency

- The current Operations claim policy calculates `warrantyUntil` using `addMonthsHcmc(handover, 12)`. Claim eligibility passes this window to the customer-facing claim flows. New ring coverage requires six months for the approved cohort, with dates derived from handover and the applicable policy version.
- MF04 puts standard cleaning and polishing behind the paid `POLISHING_3Y` plan or paid maintenance. Operations needs a lifetime entitlement for the approved cohort, with standard cleaning and polishing covered and technical repair outside the complimentary window assessed and quoted. The order, quote, maintenance and claim services must agree on eligibility and pricing.
- Publish a version and effective date for the new policy. Preserve all existing warranty windows and `POLISHING_3Y` entitlements unless their migration is explicitly approved. Review Studio’s optional polishing offer and account claim/maintenance labels against the same version. The PDP does not change any of those flows.
- After business and backend confirmation, set the server-only `MEMORA_RING_CARE_POLICY_VERSION` to `lifetime-care-six-months-v1` for the approved deployment. The PDP then displays the requested three benefits and the exact complimentary/paid table. Leave that setting unset for the current backend. Provide the approved public policy destination before adding the detailed link.

## Changed areas

The PDP route passes publication state to `product-detail-page.tsx`. `product-detail-notes.tsx` owns the copy and policy table. `preset-configured-image.tsx` shares render inputs and cache keys with `preset-product-media.tsx`. `public-ring-canvas.tsx` requests a demand-rendered frame when the snapshot becomes ready, including after gemstone setup. `preset-product.module.css` gives the guide and the warranty table one responsive layout system.

Browser verification with the published Bar checked the updated still after changing metal and adding a blue sapphire, the SoundWave care note and the absence of horizontal overflow at 1440 and 320 px. The future-policy copy is gated in the current deployment. [Configured detail](../../coverage/preset-aftercare/1440-configured-details.png) · [Desktop care](../../coverage/preset-aftercare/1440-care.png) · [Mobile care](../../coverage/preset-aftercare/320-care.png)

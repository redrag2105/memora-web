# Product detail aftercare and configured imagery

The Finer Details uses the same model, metal and model-supported gemstones as the product gallery. Both request the same cached 768 px render. If rendering fails, an original catalog photograph remains available with its own caption. Preview geometry does not represent the selected ring size or a commissioned engraving.

The Wear & Care Guide reuses the three approved mobile illustrations for protecting the finish, cleaning gently and avoiding impact and scratches. The engraving care note appears only for the selected Fingerprint or SoundWave package. The semantic three-column table presents current care-plan benefits and the 12-month technical warranty while the updated policy is gated. Account Claims remains a protected service workspace. The storefront has no published detailed policy page.

## Activation dependency

- The current Operations claim policy calculates `warrantyUntil` using `addMonthsHcmc(handover, 12)`. Claim eligibility passes this window to the customer-facing claim flows. New ring coverage requires six months for the approved cohort, with dates derived from handover and the applicable policy version.
- Commerce estimates and issues the optional paid `POLISHING_3Y` plan. Quote metadata also recognizes `LIFETIME_POLISHING_V1` on existing snapshots, with two benefits per 12 months. That metadata does not confirm automatic lifetime coverage on new eligible orders. Operations needs the approved lifetime entitlement, and technical repair outside the complimentary window remains subject to inspection and a paid quote. Order, quote, maintenance and claim services need the same effective policy.
- Publish a version and effective date for the new policy. Preserve all existing warranty windows and `POLISHING_3Y` entitlements unless their migration is explicitly approved. Review Studio’s optional polishing offer and account claim/maintenance labels against the same version. The PDP does not change any of those flows.
- After business and backend confirmation, set the server-only `MEMORA_RING_CARE_POLICY_VERSION` to `lifetime-care-six-months-v1` for the approved deployment. Leave it unset for the current backend. The new display uses the following terms, subject to inspection and applicable conditions.

| Service | Complimentary | Paid |
|---|---|---|
| Standard cleaning & polishing | Lifetime | — |
| Covered technical defects | First 6 months | After 6 months |

## Changed areas

The PDP route passes publication state to `product-detail-page.tsx`. `product-detail-notes.tsx` owns the copy and policy table. `preset-configured-image.tsx` shares render inputs and cache keys with `preset-product-media.tsx`. `public-ring-canvas.tsx` requests a demand-rendered frame when the snapshot becomes ready, including after gemstone setup. `preset-product.module.css` gives the guide and the warranty table one responsive layout system.

Edge checked the current table with public catalog data and the exact new table with the flag enabled in an isolated fixture. [Current desktop policy](../../coverage/preset-final/after-1440-care.png) · [New desktop policy fixture](../../coverage/preset-final/published-1440-care.png) · [New mobile policy fixture](../../coverage/preset-final/published-390-care.png)

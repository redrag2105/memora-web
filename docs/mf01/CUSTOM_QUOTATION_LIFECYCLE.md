# MF01 Custom Design Dossier

**Current target.** Jeweler infeasibility appears as Rejected with a reason in My Designs. A revision opens in Studio with the original blank fixed. All other choices may change on the new version. Keep submitted versions immutable.

See [Shopping workspace](SHOPPING_WORKSPACE.md) for the customer states. Earlier implementation evidence is historical.

The Design Dossier keeps configuration and its selected geometry visible in the existing Pavilion Workbench. The customer can save the draft locally. Request a quotation remains gated until the authorized store can issue an exact request receipt.

## Records and transitions

While a request is pending, My Designs shows **Awaiting quote** with read-only specifications. The assessment states below are internal. Customers cannot edit, submit again or pay for a pending version. Manager issuance moves the priced version into Shopping Bag exactly once. A replacement request takes the previous price out of the checkout selection and returns the new version to My Designs.

| From | Actor and input | Result and persistence |
|---|---|---|
| Draft | Signed-in owner, explicit source classification and valid required choices | Immutable request revision bound to the configuration head, shape revision and asset. Submit is idempotent by actor, head and command. |
| Submitted | Assigned Jeweler, current request, compatible physical geometry and source evidence | Pending, needs information, changes required, feasible, not feasible or superseded. Feasibility determines Existing Stock or New Blank. |
| Needs changes | Owner closes the prior request and starts a new draft before deposit | New configuration and request revision. Prior request, assessment and quote remain read-only. |
| Feasible | Manager, exact assessment, material and commercial evidence | Issued quote with versioned line items, discounts, policy, validity and lead time. |
| Issued quote | Matching customer, quote, assessment and design during validity | Automatically enter Shopping Bag. Review quote shows the breakdown and the Studio route for changes. No separate decision state. Select to buy, leave unselected or remove. |
| Expired quote | Owner requests new terms for unchanged assessed design | New quote revision. An authoritative still-valid assessment can be carried forward. |
| Mixed checkout | Commerce verifies each selected revision and quote, receiving, verified contact and stock or new blank | One checkout for multiple Custom or mixed Preset and Custom lines. Requote edited designs under a higher revision. |
| Payable | Payment authority and exact attempt | Initiated, pending, expired, cancelled, failed, unknown or verified receipt. Display Complete only after matching the confirmed attempt and receipt against the order. |
| Verified deposit | Read-only order snapshot and fulfillment rules | SW was locked on attachment in Studio. No SW action after 50% deposit. Text is locked at submission. Only FP needs in-store capture and submission on the web with optional scale and rotation at the fixed anchor. No post-deposit quote. Manager assigns each eligible ring independently. |

## Identity and pricing

`CREATE_FROM_SCRATCH` binds the selected shape and manual design choices. `FROM_PRESET` additionally binds the exact published template, variant, catalog version, reference artwork and source asset after explicit conversion. Both use the same request, assessment, quotation and checkout entitlement types.

At checkout, follow [MF01 step 13 and MF03](../../../mainflows/LATEST/README.md). Calculate the deposit once per order at 50% of the product total after eligible discounts, rounded up to the next whole đồng if fractional. Exclude delivery and settle the balance after QC. The server owns policy, rounding, payable amount, quote expiry and receipt reconciliation. Earlier runtime commercial terms continue under their existing policies.

The file `lib/catalog/custom-dossier.ts` defines internal adapter schemas. Its vocabulary describes MEMORA business states and awaits mapping to official backend enums. The current typed adapter is disabled. The isolated development fixture uses the same identifiers and state checks and visibly labels simulated transactions.

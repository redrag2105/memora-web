# MF01 Custom Design Dossier

The Design Dossier keeps configuration and its selected geometry visible in the existing Pavilion Workbench. The customer can save the draft locally. Request a quotation remains gated until the authorized store can issue an exact request receipt.

## Records and transitions

| From | Actor and input | Result and persistence |
|---|---|---|
| Draft | Signed-in owner, explicit source classification and valid required choices | Immutable request revision bound to the configuration head, shape revision and asset. Submit is idempotent by actor, head and command. |
| Submitted | Assigned Jeweler, current request, compatible physical geometry and source evidence | Pending, needs information, changes required, feasible, not feasible or superseded. Feasibility determines Existing Stock or New Blank. |
| Needs changes | Owner closes the prior request and starts a new draft before deposit | New configuration and request revision. Prior request, assessment and quote remain read-only. |
| Feasible | Manager, exact assessment, material and commercial evidence | Issued quote with versioned line items, discounts, policy, validity and lead time. |
| Issued quote | Matching customer, quote, assessment and design during validity | Accept or decline. A different design requires a new request. Acceptance can issue a scoped Direct Checkout entitlement. |
| Expired quote | Owner requests new terms for unchanged assessed design | New quote revision. An authoritative still-valid assessment can be carried forward. |
| Eligible Direct Checkout | Commerce verifies accepted quote, receiving, verified contact and stock or new blank | Immutable order snapshot and authoritative payable terms. The regular Preset Cart remains separate. |
| Payable | Payment authority and exact attempt | Initiated, pending, expired, cancelled, failed, unknown or verified receipt. Display Complete only after matching the confirmed attempt and receipt against the order. |
| Verified deposit | Read-only order snapshot and fulfillment rules | SW was locked on attachment in Studio. No SW action after 50% deposit. Text is locked at submission. Only FP needs in-store capture and submission on the web with optional scale and rotation at the fixed anchor. No post-deposit quote. Manager assigns each eligible ring independently. |

## Identity and pricing

`CREATE_FROM_SCRATCH` binds the selected shape and manual design choices. `FROM_PRESET` additionally binds the exact published template, variant, catalog version, reference artwork and source asset after explicit conversion. Both use the same request, assessment, quotation and checkout entitlement types.

After acceptance, follow [MF01 step 13 and MF03](../../../mainflows/LATEST/README.md). Calculate the deposit once per order at 50% of the product total after eligible discounts, rounded up to the next whole đồng if fractional. Exclude delivery and settle the balance after QC. The server owns policy, rounding, payable amount, quote expiry and receipt reconciliation. Earlier runtime commercial terms continue under their existing policies.

The file `lib/catalog/custom-dossier.ts` defines internal adapter schemas. Its vocabulary describes MEMORA business states and awaits mapping to official backend enums. The current typed adapter is disabled. The isolated development fixture uses the same identifiers and state checks and visibly labels simulated transactions.

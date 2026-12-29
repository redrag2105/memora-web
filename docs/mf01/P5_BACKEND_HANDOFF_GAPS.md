# P5 backend handoff gaps

| Contract | Authorized actor | Required response and evidence |
|---|---|---|
| B01/B05 | Catalog and authorized owner | Exact preset artifact, immutable reference artwork, catalog revision, selected variant, owner-scoped durable draft and configuration head. |
| B05/B10 | Signed-in owner and assigned Jeweler | Idempotent publish and authoritative readback, ownership, immutable request snapshots, revision conflict details, assigned decision and timestamp, compatibility evidence and blank-source recommendation. |
| B03/B09 | Authorized technical assignment | Exact artifact access and calibration method, separate source and derived evidence, durable job receipts and derived lineage. |
| B04/B06 | Personalization service under the approved scope | Approved content and artwork refs, purpose, consent, expiry and revocation, immutable Studio SW binding, walk-in FP acquisition after the deposit, FP scale and rotation constraints, and per-ring readiness for assignment. |
| B11 | Manager and Commerce | Versioned assessment-to-quotation binding, issue/reissue, validity, complete line items, expiry, changed terms and idempotent customer decision readback. |
| B12 | Commerce, Payments and authenticated owner | Entitlement-to-order binding, verified receiving and contact info, quote price readback, fee and expiry, versioned 50% policy with rounding, payment attempt and exact deposit receipt, idempotent orders and reconciliation. |
| MF02 | Downstream authorized operation | Immutable paid ring identity, receiving method, source and layout evidence, inventory allocation and separate production authorization. |

Do not use the current post-order Final Quote or Preset Cart order operations to stand in for the Custom pre-order contract. The customer web has no production Jeweler or Manager administration added by P5.

The fixtures have no network effects on orders, payments, source processing, inventory or fulfillment. Production P5 remains gated.

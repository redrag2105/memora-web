# Flow: MF-04 Delivery, Handoff & QR Memory Access

## Objective
Customer finalizes payment, receives the physical product (via in-store pickup or internal delivery), system activates the warranty, and User (Customer/Recipient) unlocks the digital Memory Card via QR code and Secret key.

## Actors & Permissions
* **Customer / Recipient**: Views final product media, pays balance, receives product, scans QR, inputs Secret.
* **Store Staff**: Prepares physical handoff (ring, box, QR card), verifies Customer, marks as received in-store.
* **Delivery Staff**: Handles packaging, sealing, internal waybill creation, tracking updates, and physical delivery.
* **System**: Manages order states, payment verification, warranty activation, QR access gating, and rate limiting.
* **Cloud**: Serves Memory Page assets (voice, text, images, biometric visuals).
* **Manager**: Oversees the fulfillment pipeline.

## Pre-Requisites & Business Rules
1. **QA Gate (BR-30)**: Order state MUST be `QA Passed` and `Ready for Delivery` before this flow can begin.
2. **Payment Gate (BR-31)**: Total balance MUST be fully paid before physical handoff or shipping dispatch.
3. **Security (BR-33, BR-34)**: QR Memory Page is strictly gated by a `Secret`. Failed attempts must trigger a temporary lock.

## Phase 1: Notification & Final Payment
1. System sends notification to Customer (Push/Email):
   * State: `Ready for Delivery`.
   * Payload: Final product photos/videos & remaining balance amount.
2. Customer reviews media and selects `Delivery Method` (In-Store vs. Home Shipping).
3. Customer selects `Payment Method` for the remaining balance.
4. **Transaction**: Customer completes payment -> System updates Order Status to `Paid`.

## Phase 2: Fulfillment & Handoff (Fork)
* **IF Delivery Method == `In-Store Pickup`**:
  1. System sends automated email: "Pickup required within 7 days".
  2. Store Staff prepares physical assets (Ring, Box, QR Card, Warranty Card).
  3. Customer arrives at store.
  4. Store Staff physically hands over product.
  5. Customer confirms receipt via App/System -> Order Status changes to `Completed`.
* **IF Delivery Method == `Home Shipping`**:
  1. Customer confirms delivery address.
  2. Delivery Staff receives fulfillment task -> Packs and seals the product.
  3. Delivery Staff creates internal waybill (NO third-party logistics APIs) -> System updates internal tracking code.
  4. System allows Customer (including walk-ins via Web) to track delivery status.
  5. **Delivery Completion (BR-32)**: Delivery Staff requires physical receipt confirmation for high-value items -> Order Status changes to `Delivered` or `Completed`.

## Phase 3: Post-Delivery & Warranty
1. Trigger: Order Status changes to `Completed` OR `Delivered`.
2. System automatically activates the Product Warranty.

## Phase 4: QR Memory Unlocking
1. **Access Attempt**: Customer or Recipient scans the physical QR card.
2. System loads `Memory Page` UI and strictly prompts for `Secret`.
3. User inputs `Secret`.
4. **Validation Fork**:
   * **IF `Secret` is VALID**:
     * System fetches authorized assets from Cloud.
     * System displays granted permissions: Voice, Message, Story, Anniversary Date, Photo/Video, + (Heartbeat/Fingerprint visuals IF explicitly allowed by creator).
     * System logs access telemetry (IF tracking is enabled).
   * **IF `Secret` is INVALID**:
     * System displays error: "Incorrect Secret".
     * User is allowed to retry.
     * **Rate Limit Check**: IF consecutive failed attempts > `max_allowed_failures` -> System applies TEMPORARY LOCK on QR access.

## Output State
* `payment_status`: Paid in full.
* `order_status`: Completed / Delivered.
* `warranty_status`: Active.
* `qr_access_state`: Unlocked (if valid secret) OR Temporarily Locked (if rate-limited).
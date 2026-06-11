# Flow: MF-05 Post-Sales, QR Management, Data & Warranty

## Objective
Manage the post-delivery product lifecycle. Customer controls digital access (QR lock/unlock, Secret mutation), manages sensitive biometric data retention, and requests physical support (cleaning, resizing, warranty repairs).

## Actors & Permissions
* **Customer (Owner)**: Initiates digital mutations and support tickets. MUST be the verified owner of the order (BR-37).
* **System**: Enforces ownership checks, generates audit logs, handles ticket routing.
* **Cloud**: Mutates encrypted Secrets and permanently purges deleted assets.
* **System Admin**: Reviews and executes sensitive data deletion requests; monitors privacy compliance.
* **Manager**: Triages physical support tickets (warranty coverage vs. paid service).
* **Store Staff**: Handles physical intake and return of the product for service.
* **Production Staff (Jeweler)**: Executes physical repairs/cleaning and updates ticket status.

## Pre-Requisites
1. **Order State**: Must equal `Completed`.
2. **Access Control**: User must be authenticated and validated as the original purchaser/owner of the `order_id`. Staff CANNOT view/download sensitive biometric data without explicit permission (BR-41).

## Phase 1: Post-Sales Dashboard
1. Customer accesses Order Details via Web/App.
2. System loads Dashboard state:
   * Product Info & Order Code
   * Active Warranty Status
   * QR Memory State (Locked/Unlocked)
   * Secret Settings
   * Stored Personal Data (List of active assets)
   * Support Ticket History

## Phase 2: Digital Management (QR & Data)
Customer selects an action. System executes based on selection:

* **Branch A: Mutate Secret**
  1. System verifies ownership (BR-37).
  2. Customer inputs `new_secret`.
  3. System validates password strength.
  4. Cloud encrypts and stores `new_secret` -> Overwrites old secret.
  5. *Note: Physical QR code remains unchanged.*
* **Branch B: Lock/Unlock QR**
  1. System verifies ownership (BR-37).
  2. IF `Lock` -> System updates QR state to `Disabled`. Subsequent scans return "Unavailable".
  3. IF `Unlock` -> System updates QR state to `Active`. Memory Page access restored.
* **Branch C: Update Memory Page**
  1. Customer requests content update (Text/Images).
  2. System enforces policy limits (BR-42) -> Updates Cloud data if allowed.
* **Branch D: Delete Sensitive Data**
  1. Customer requests deletion of Voice, Fingerprint, or Heartbeat.
  2. System triggers `Data Deletion Request`.
  3. System Admin reviews request against privacy policies.
  4. Cloud permanently deletes requested asset(s).
  5. **Audit**: System writes mandatory `audit_log` of the deletion (BR-38).
  6. *Rule Check*: Fingerprint/Heartbeat were ONLY for design/emotion, never identity/medical (BR-39, BR-40).

## Phase 3: Physical Support (Maintenance & Warranty)
1. **Ticket Creation**:
   * Customer selects: Warranty Claim, Cleaning, or Resize.
   * Customer inputs description + uploads media (photos/videos).
   * System generates `Support_Ticket`.
2. **Manager Triage**:
   * Manager reviews ticket vs. Warranty Policy.
   * IF Service requires additional fee -> System prompts Customer for fee approval.
   * IF Service is covered -> Customer proceeds to Handoff.
3. **Product Handoff**:
   * Customer ships product OR brings to store.
   * Store Staff physically inspects item -> Confirms receipt in System -> Routes to Jeweler.
4. **Service Execution**:
   * Jeweler performs repair/cleaning/resize.
   * Jeweler marks ticket as `Service Completed` in System.
5. **Return & Payment**:
   * IF unpaid fees exist -> Customer pays balance.
   * Product is handed back in-store OR shipped back via Logistics flow.
   * System updates `Support_Ticket` status to `Resolved` and notifies Customer.

## Output State
* `qr_state`: Updated (Locked/Unlocked/New Secret).
* `cloud_storage`: Mutated (Deleted assets permanently purged).
* `support_ticket`: Created, Processed, and Resolved.
* `system_logs`: Audit logs updated for all privacy actions.
# Flow: MF-02 Online Design & Approval

> Historical flow. [MF01 and MF02](../../../mainflows/LATEST/README.md) now require final SW in Studio and sample FP during design. Real FP is captured in store after the verified 50% deposit without an appointment. Only scale and rotation can then be adjusted on the web.

## Objective
Customer designs ring online, applying advanced personalization (Voice, Text, Memory Card). System and Manager validate manufacturability. Version control tracks revisions until final Customer approval and payment handoff.

## Actors & Permissions
* **Customer**: Customizes design, uploads voice, reviews final proof, accepts/requests edits.
* **System**: Manages 3D Ring Studio, processes audio waveforms, handles version control and validation limits.
* **AI**: Suggests audio trimming, waveform placement, and UI layouts.
* **Cloud**: Stores temporary audio files and design states.
* **Manager**: Approves/Rejects design based on brand standards and manufacturability (BR-05, BR-6).
* **Production Staff (Jeweler)**: Receives the locked final version for crafting.

## Pre-Requisites & Capability Limits
1. **State**: Customer has selected a Ring Model and completed Base Design (Size, Material, Stone) via App or imported Web `design_code`.
2. **Strict Hardware Locks (BR-01, BR-02, BR-03)**:
   * System disables Fingerprint and Heartbeat tools.
   * IF Customer requests Fingerprint/Heartbeat -> System prompts: "Requires Package 2. Please book a store visit."
3. **Voice Flexibility (BR-04)**: Voice data can be routed to the Memory Card, converted to a Waveform for engraving, or BOTH.

## Phase 1: Ring Studio & Personalization
1. System opens `Ring Studio`.
2. **Audio Processing**:
   * Customer records or uploads voice file -> Cloud stores temp file.
   * System provides playback and trimming tools.
   * System generates `waveform_asset`.
3. **Memory Card Setup**:
   * Customer inputs: Voice file, Text, Anniversary Date, Theme.
4. **Layout & AI Assistance**:
   * AI suggests best voice segment, waveform placement, and layout.
   * Customer positions assets on the 3D ring (Position, Scale, Engrave Style, Inner/Outer placement).

## Phase 2: Validation & Submission
1. **Automated Validation**:
   * System checks: Does asset exceed physical engraving bounds?
   * Customer checks: Is text legible? Is it too close to edges?
   * IF Error -> System throws warning -> AI suggests fix -> Customer adjusts.
2. **Save vs. Submit**:
   * IF Customer clicks `Save Draft` -> System saves `design_state` to Cloud -> END flow (Customer can resume later).
   * IF Customer clicks `Submit for Approval` -> System generates `version_1` -> Order status changes to `Pending Review`.

## Phase 3: Manager Review (Business Rules Enforced)
1. Manager inspects `Pending Review` design via Dashboard:
   * Checks data completeness, waveform engravability, text sizing, placement, and brand standard compliance.
2. **Decision Fork**:
   * IF `Rejected` (BR-6):
     * Manager inputs rejection reason / requested edits.
     * System notifies Customer (or Production Staff).
     * Order status -> `Revision Required`.
     * Any subsequent change creates a NEW version (`version_2`, etc.) (BR-08) -> Loops back to Phase 3 Step 1.
   * IF `Approved`:
     * System generates final proof -> Sent to Customer.
     * Order status -> `Pending Final Confirmation`.

## Phase 4: Finalization & Handoff
1. Customer reviews Manager-approved final proof.
2. **Decision Fork**:
   * IF Customer requests changes -> System creates new revision -> Loops back to Phase 3.
   * IF Customer accepts -> Clicks `Approve Final`.
3. **State Lock & Production**:
   * System LOCKS the design version (Immutable).
   * System sends email/push notification for Payment selection & Delivery method (Triggers MF-04).
   * Task is routed to `Production Staff` (Jeweler).

# Flow: MF-03 Offline Biometrics & IoT Design

> **MF01/MF02 · 30 December 2026** — [Current requirements](../../../mainflows/LATEST/README.md) override the older biometric and engraving scenarios below. For Preset and Custom, Studio warns before adding SoundWave and locks the first successful attachment, including on draft resume. Verify Text and lock its content, font and placement when the Catalog price is confirmed or the Custom request is sent. Only Custom needs Jeweler feasibility review, a Manager quote and customer acceptance before checkout. Every order requires a verified deposit of 50% of the net product total, rounded up once per order to whole đồng and excluding delivery. No second quote, intermediate payment or Manager engraving approval follows it. Only rings with Fingerprint require customer action after deposit. Staff and the customer select the final sample in store with consent. The customer can keep or adjust only scale and rotation at the locked anchor, then submit the real derivative once per ring. Other eligible rings can proceed independently. Manager assigns work and performs Final QC.

## Objective
[cite_start]Customer physically visits the store to design a ring using Package 2 (Fingerprint, Heartbeat, Soundwave) via IoT devices[cite: 295, 320]. 

## Actors & Permissions
* **Customer**: Authenticated via App. [cite_start]Pays deposit, operates IoT, confirms layout[cite: 301, 310, 321].
* **Store Staff**: Authenticated via Web Dashboard. Checks in Customer, operates iPad, guides IoT. [cite_start]CANNOT mutate design without Customer confirmation (BR-12)[cite: 302, 323, 407].
* **IoT Device**: Technical actor (BR-14). [cite_start]Streams biometric data to System[cite: 303, 409].
* [cite_start]**Manager**: Approves final manufacturability (BR-15, BR-16)[cite: 308, 410, 411].

## Pre-Requisites (App/Web State)
1. [cite_start]**Profile**: Customer must be logged into Mobile App[cite: 310]. [cite_start]IF Walk-in Guest -> Store Staff uses Web Dashboard to create quick profile (Name, Phone, Email) -> Generates temporary session[cite: 313, 314, 315, 316].
2. [cite_start]**Sync**: IF Customer designed a base ring on Guest Web -> Input Design Code into App to sync[cite: 311].
3. [cite_start]**Package Selection**: Customer MUST select Package 2 (Biometrics)[cite: 320]. [cite_start]System locks Fingerprint/Heartbeat features to "Store Only" (BR-09, BR-10)[cite: 404, 405].
4. [cite_start]**Deposit**: Customer pays initial deposit via App before store visit[cite: 321].

## In-Store IoT Flow (Strict Sequence)
### Phase 1: Check-in & Hardware Sync
1. Customer arrives. [cite_start]Store Staff clicks `Check-In` on Web Dashboard[cite: 322, 323].
2. System establishes WebSocket/Local connection with IoT Device.
3. [cite_start]IoT Status must equal `Ready` before proceeding[cite: 325, 326].

### Phase 2: Data Acquisition (Biometrics)
* **Fingerprint**:
  * [cite_start]Action: Customer uses IoT scanner[cite: 330].
  * [cite_start]Validation: System checks quality (contrast, clarity, area)[cite: 332, 333, 334, 335].
  * [cite_start]IF Failed -> Trigger Error UI on Staff iPad -> Retry[cite: 337, 338, 339].
  * [cite_start]IF Passed -> Convert to `fingerprint_pattern` asset -> Upload to Cloud[cite: 341, 342, 343].
* **Voice/Soundwave**:
  * [cite_start]Action: Customer records voice via IoT[cite: 345, 346].
  * [cite_start]Validation: Customer previews playback[cite: 347].
  * [cite_start]IF Rejected -> Retry[cite: 348, 349].
  * [cite_start]IF Passed -> Generate `waveform_asset` -> Upload to Cloud[cite: 350, 351, 352].
* **Heartbeat**:
  * [cite_start]Action: Customer uses IoT sensor[cite: 353].
  * [cite_start]Output: Generate `heartbeat_pattern` asset -> Upload to Cloud[cite: 354, 355].

### Phase 3: Ring Studio (Layout & AI)
1. [cite_start]System loads `Ring Studio` interface[cite: 363].
2. [cite_start]AI Agent suggests default vector layouts (e.g., Fingerprint outer, Heartbeat inner)[cite: 370, 371, 372].
3. [cite_start]Customer manipulates assets (Position, Scale)[cite: 364].
4. [cite_start]**Collision Check**: System validates assets against engraving boundaries (no clipping, min-size thresholds)[cite: 376, 377, 378, 379, 380].
5. [cite_start]**Customer Confirmation**: Customer explicitly signs off on which biometric data is used (BR-11)[cite: 384, 385, 406].

### Phase 4: Manager Approval & Production
1. [cite_start]Order state changes to `Pending Manager Review`[cite: 386].
2. [cite_start]Manager inspects via Web Dashboard (Brand standards, Engraving feasibility)[cite: 387, 388, 389, 390].
   * [cite_start]IF Rejected -> State `Revision Required` -> Prompt Customer[cite: 391, 392, 393].
   * [cite_start]IF Approved -> State `Approved for Production`[cite: 396, 399].
3. [cite_start]Store Staff logs final physical deposit (if applicable)[cite: 397, 398].
4. [cite_start]System assigns task ticket to Jeweler (Production Staff)[cite: 399].

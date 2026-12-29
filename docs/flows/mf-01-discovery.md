# Flow: MF-01 Discovery, Selection & Base Design

> **MF01/MF02 · 30 December 2026** — [Current requirements](../../../mainflows/LATEST/README.md) override the older biometric and engraving scenarios below. For Preset and Custom, Studio warns before adding SoundWave and locks the first successful attachment, including on draft resume. Verify Text and lock its content, font and placement when the Catalog price is confirmed or the Custom request is sent. Only Custom needs Jeweler feasibility review, a Manager quote and customer acceptance before checkout. Every order requires a verified deposit of 50% of the net product total, rounded up once per order to whole đồng and excluding delivery. No second quote, intermediate payment or Manager engraving approval follows it. Only rings with Fingerprint require customer action after deposit. Staff and the customer select the final sample in store with consent. The customer can keep or adjust only scale and rotation at the locked anchor, then submit the real derivative once per ring. Other eligible rings can proceed independently. Manager assigns work and performs Final QC.

## Objective
Customer browses product catalog, selects a base ring model, chooses a service package, and completes the base design (stone, material, size). Establishes the O2O bridge via Design Codes.

## Actors & Permissions
* **Customer**: Browses, filters, selects models, interacts with AI, and designs. 
* **System**: Renders UI, manages state (Guest vs. Auth), processes filters, generates `design_code`.
* **Cloud**: Serves product catalog and 3D preview assets.
* **AI**: Suggests products based on contextual parameters.

## Phase 1: Entry & State Initialization
1. Customer accesses platform.
2. **Platform Fork**:
   * IF Platform == `Web`: 
     * Auth State: `Guest` (No login required).
     * Capabilities: View catalog, use base Ring Studio, generate `design_code`.
   * IF Platform == `App`:
     * Auth State: `Authenticated` (Mandatory Login).
     * Capabilities: View catalog, use base Ring Studio (from scratch), OR import `design_code` from Web.

## Phase 2: Discovery & Filtering
1. System displays Landing Page (Concepts: Custom rings, Voice/Fingerprint personalization, Memory Card, O2O workflow).
2. System fetches collections from Cloud (Categories: Personal, Couple, Wedding, Gift, Anniversary).
3. **Filtering**: Customer applies filters (Material, Color, Price Range, Style, Package).
4. **AI Recommendation Engine (Optional)**:
   * Trigger: Customer inputs preferences.
   * AI Parameters: `Purpose`, `Style`, `Occasion`, `Budget`, `Personalization Desires`.
   * Output: AI returns ranked list of matching Ring Models.

## Phase 3: Product Selection
1. Customer selects a specific Ring Model.
2. System queries Cloud for product details and displays:
   * 3D Preview / Images.
   * Available Materials & Sizes.
   * Base Price.
   * Allowable Engraving Zones.
   * Hardware Compatibility (Does it support Fingerprint / Heartbeat / Soundwave?).
3. Customer selects `Package` (e.g., Package 1: Soundwave Online, Package 2: Biometrics Offline).

## Phase 4: Base Design & Handoff
1. Customer inputs base design parameters (Stone type, Stone shape, Material, Size).
2. **Design State Handoff**:
   * IF Platform == `Web`:
     * System saves base design to temporary Cloud state.
     * System generates alphanumeric `design_code`.
     * Customer is prompted to open Mobile App, authenticate, and input `design_code` to proceed to deposit/advanced design.
   * IF Platform == `App`:
     * Customer designs from scratch OR inputs `design_code` to fetch Web design state.
     * System initializes draft order state.

## Output State
* `selected_model_id`: Defined.
* `base_design_parameters`: Saved (Material, Size, Stone Type, Shape).
* `package_selection`: Defined (Package 1 or 2).
* `design_code`: Generated (if on Web) OR Consumed (if imported to App).

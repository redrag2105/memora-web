# MEMORA P4 · Atelier Lens verification

## Customer Lens

`OriginalPreviewSettings` uses the existing toolbar, Popover and shared `StudioRingCanvas`. Design, Original, Clay, Gold, Rose Gold, Silver, the three lighting choices and the camera presets live in viewer state. The canvas and zoom remain mounted across the settings. Reset restores the Design appearance, Studio lighting and default perspective. The existing calibrated 3D/On Hand/On Model selector remains available. The Lens does not write catalog choices, layout, size, review or draft state.

Original and Clay display the ring body without the configured placement overlays. Try-on uses the saved design and its supported settings. Exposure, wireframe, normals, grid, axes, roughness and metalness are confined to the isolated technical fixture.

## Technical boundary

| Contract | Implemented boundary | Required backend capability |
|---|---|---|
| B03 | The development fixture uses the existing model, surface probes, actual face counts and inferred opening/axis in model units. Exact calibration has a revision-bound schema. | Body-role provenance, calibrated measurements, protected zones, clearances, band width/thickness and wall estimates. Verified millimetres require the exact artifact. |
| B09 | Server-only disabled adapter. Operation allowlist, bounded object lists, exact principal/assignment/owner/artifact, expiry, idempotency key, scoped asynchronous jobs, sanitized failure states and immutable derived receipts. An authorized parent can be reopened for inspection with placement revalidation. | Live assignment and permission resolver, quota enforcement, durable job idempotency, cancellation and execution, immutable output assets and measured report evidence. Real before/after display requires a derived receipt and artifacts. |
| B10 | Separate disabled export adapter. Manifest binds scope, assessment, authorization and release purpose. Strict schemas permit approved opaque artwork refs and omit private content. | Authorized package issue/read/revocation, role and purpose checks, reviewed formats and audit. |
| B02/B04/B06 | Gemstone and signature capabilities use local samples and exact layout validation. | Catalog dimensions and eligible settings, engraving zones/fonts and combinations, authorized SoundWave source intake and post-deposit Fingerprint processing. |

The development-only `/qa/geometry/technical` route serves procedural sample geometry. It exposes read-only inspection and presentation controls. It has no path to customer records, real jobs, export or commerce. Production does not expose the fixture. Jeweler assessment, Manager quotation, customer acceptance, Checkout and Deposit are P5 work.

## Reproduction

Run from the MEMORA Web workspace with a development server using `STUDIO_GENERATION_MODE=fixture`.

```powershell
$env:NODE_OPTIONS = '--experimental-strip-types'
npm.cmd test
node node_modules/typescript/bin/tsc --noEmit
node scripts/quality/original-studio-surface.mjs
node scripts/quality/atelier-lens-regression.mjs
```

The browser harness defaults to local Edge at `http://localhost:5176`. It supports `MEMORA_STUDIO_QA_URL` and `MEMORA_STUDIO_QA_BROWSER`. The regression harness can use `MEMORA_STUDIO_QA_CATALOG_GLB` to serve a local copy of the approved Bar model, and `MEMORA_STUDIO_QA_CHAPTER` and `MEMORA_STUDIO_QA_VARIANT` to match an isolated catalog. Writes are blocked or fulfilled by the fixture. The harness captures screenshots, videos and results under `coverage/mnk-p4-hardening`. The browser scripts themselves are tracked, along with `lib/surface-placements.test.mjs` and `lib/studio-technical-workbench.test.mjs`.

Compare the P2.1 `coverage/mnk-p2-1/selection-1440.png` and P3 `coverage/mnk-p3/signature-text-1440.png` baselines with the new pending-edit, placed gemstone, text, review and lens captures. For mobile, compare the P3 `signature-text-390.png` against the new 390px Signature and Lens captures. Baseline captures came from the previous phase and may need regenerating on another checkout.

## Status

The technical fixture exercises presentation on a procedural, single-body mesh. GEM, SETTING and protected engraving layers require a published technical scene adapter and multi-object evidence. Authorized derived execution, real before/after inspection, calibration and export are still gated. Production authorization has no enabled provider.

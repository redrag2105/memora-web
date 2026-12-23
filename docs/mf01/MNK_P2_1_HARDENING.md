# MEMORA P2.1 · Gemstone Cabinet hardening

This work continued from MEMORA `dev` at `c85f696` and used MNK `main` at `7624f6b` as a source reference. MF01 governs the design and purchase boundaries.

| Area | Runtime behavior | Disposition |
|---|---|---|
| Gemstone editor | Existing stone, cut, setting and size controls work on a temporary selection. Place and Apply run the existing surface planner, while Save gemstone preference can keep an unresolved specification. Cancel restores the saved values. | Implemented on the assigned revision |
| Millimetres | `requestedSizeMm` stores intent separately from placement dimensions. A chart-based estimate can change the rendered size and trigger revalidation. The requested amount is unchanged. Visual-only models can keep an mm preference without claiming a fitted preview. | Preview only. B02/B03 govern physical capability |
| Settings | Legacy Rim retains its renderer and existing records. Prong retains the shared geometry. Flush requires the local seat and clearance validator. Unsupported Flush can be saved as a preference. | Capability gated |
| Geometry and gestures | Existing scene, pointer controller, keyboard placement, linked-pair planner and collision checks are reused. The selected editable placement can be dragged with mouse or pen. Touch uses the explicit Move command to keep gestures predictable. | Preview only |
| Review and fitting | One resolved scene validates stored records for 3D and Review and projects supported stone settings into the existing fitting and image compositor. The try-on discloses its Flush and engraving limits. Review groups matching stone specifications and identifies unresolved records. | Implemented with calibration and renderer limits |
| Undo | The same `SurfaceEdit` records gemstone choices, settings, pairs and marks, with owner, revision, artifact and head checks. No geometry moves between revisions. | Implemented |

The shared resolver produces portable compositor input. Original Studio has no separately issued approved-gallery thumbnail. The fitting compositor is the current image-rendering consumer. B03 is still needed for authoritative physical fit, inferred-body confirmation, technical dimensions and settings.

Reproduce the local checks using the commands and browser fixtures in [P4 verification](MNK_P4_VERIFICATION.md).

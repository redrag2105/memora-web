# MEMORA P3 · Signature Atelier hardening

| Area | Runtime behavior | Disposition |
|---|---|---|
| Service and layout | Opening setup leaves selected services intact. An explicit sample placement commits the service and layout together. Fingerprint and SoundWave can save service intent. The recording-later preference shares the same transaction history. | Implemented for local preview |
| Navigation | Ruler and shared workspace navigation can apply a valid pending edit, discard it, or stay. Browser reload uses the native unsaved-change warning. Temporary invalid layout stays in the editor. | Implemented |
| Mark geometry | The planner and rendered surface use the same probes. Optional nearby alignment reuses placement and collision validation. Text supports up to two lines within the existing grapheme budget. Fixture artwork proportions and measured font glyphs determine the footprint. | Preview only. B03/B04 govern physical zones, width and typography |
| Move and Undo | Click a rendered mark or its list record, then use Move or drag the selected mark with mouse/pen. Pointer cancellation and Escape clear the transient preview. Keyboard Undo preserves text-field Undo and never restores removed protected artwork. | Implemented for editable sample marks |
| Private draft migration | Existing text migrates by layout ID into the existing owner-scoped local draft. New surface records and serialized geometry exclude the text. Original 3D and Review read it from the owner draft. Inactive layouts retain their recoverable marks. | Implemented. Device-local |
| Protected media | Fingerprint remains post-deposit, in-store capture. The early SoundWave workflow awaits B04/B06. A saved deferral or illustrative mark does not stand for an uploaded, confirmed or authorized source. | Backend required |

The versioned sample width slider remains 1–5 mm, in 0.1 mm steps. Its millimetres refer to preview scale, not verified fit or manufacturing limits. There are no customer depth controls.

The current sample viewer cannot display protected source artwork without a verified source workflow. Review shows that dependency separately from the sample layout and local concept save. See [browser and contract verification](MNK_P4_VERIFICATION.md).

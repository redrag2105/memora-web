import { sameSignatureLayout, signaturePreviewMatches, type EngravingIntent, type EngravingSelection,
  type EngravingService, type SignatureLayout } from "./mf01-configuration.ts";

type TextCapability = {
  zoneId: string;
  fontId: string;
  maxGraphemes: number;
  allowsGrapheme: (value: string) => boolean;
};

/** The caller supplies approved font coverage and length. The returned result contains no private text. */
export function validateSignatureText(value: string, layout: Pick<SignatureLayout, "zoneId" | "fontId">, capability?: TextCapability) {
  if (!capability || !Number.isSafeInteger(capability.maxGraphemes) || capability.maxGraphemes < 1) return { state: "unknown" as const };
  if (layout.zoneId !== capability.zoneId || layout.fontId !== capability.fontId) return { state: "unsupported" as const };
  if (!value.trim()) return { state: "blank" as const, count: 0 };
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value);
  let count = 0;
  let unsupportedGlyph = false;
  for (const { segment } of segments) {
    if (++count > capability.maxGraphemes) return { state: "too-long" as const, count };
    unsupportedGlyph ||= !capability.allowsGrapheme(segment);
  }
  return { state: unsupportedGlyph ? "invalid-glyph" as const : "valid" as const, count };
}

type SignatureEdit = { kind: "replace"; choice: EngravingIntent } | { kind: "remove"; service: EngravingService } | { kind: "none" };

/** Apply explicit edits only. An editor can close without dispatching an edit. */
export function applySignatureEdit(selection: EngravingSelection, edit: SignatureEdit): EngravingSelection {
  if (edit.kind === "none") return { state: "selected", services: [] };
  if (selection.state !== "selected" && edit.kind === "remove") return selection;
  const service = edit.kind === "replace" ? edit.choice.service : edit.service;
  const services = selection.state === "selected" ? selection.services.filter((choice) => choice.service !== service) : [];
  return { state: "selected", services: edit.kind === "replace" ? [...services, edit.choice] : services };
}

export function keepSignatureEvidence(choice: EngravingIntent, layout: SignatureLayout, dependenciesVerified: boolean): EngravingIntent {
  const { source, layoutAcknowledgement } = choice;
  const layoutValues = { zoneId: layout.zoneId, fontId: layout.fontId, styleId: layout.styleId };
  const acknowledgement = dependenciesVerified && sameSignatureLayout(layoutAcknowledgement, layout) ? layoutAcknowledgement : undefined;
  if (!source) return { ...choice, ...layoutValues, layoutAcknowledgement: acknowledgement };
  const sameOwnerAndRing = source.layout?.ownerScope === layout.ownerScope && source.layout.ringId === layout.ringId &&
    source.layout.policyVersion === layout.policyVersion && source.layout.service === layout.service;
  if (source.state === "REVOKED" || source.consent?.status === "revoked") {
    return { ...choice, ...layoutValues, layoutAcknowledgement: acknowledgement, source: { state: "REVOKED" } };
  }
  if (dependenciesVerified && sameSignatureLayout(source.layout, layout)) return { ...choice, ...layoutValues, layoutAcknowledgement: acknowledgement };
  return { ...choice, ...layoutValues, layoutAcknowledgement: acknowledgement,
    source: sameOwnerAndRing && source.ref && source.version ? { state: "PROCESSING", ref: source.ref, version: source.version, consent: source.consent }
      : { state: "MISSING" } };
}

type Source = NonNullable<EngravingIntent["source"]>;
type PreviewJob = { id: string; layout: SignatureLayout; sourceRef: string; sourceVersion: string };

/** The eventual writer must still validate the server response and persist only authorized references. */
export function acceptSignaturePreview(current: PreviewJob, completed: PreviewJob, source: Source, preview: NonNullable<Source["preview"]>,
  stage: "shopping" | "post-deposit" = "shopping"): Source | undefined {
  if (source.state !== "PROCESSING" || source.consent?.status === "revoked" || source.deferred ||
      (current.layout.service === "FINGERPRINT" && stage !== "post-deposit") ||
      (current.layout.service !== "TEXT" && source.consent?.status !== "granted") ||
      current.id !== completed.id || !sameSignatureLayout(current.layout, completed.layout) ||
      current.sourceRef !== completed.sourceRef || current.sourceVersion !== completed.sourceVersion ||
      current.sourceRef !== source.ref || current.sourceVersion !== source.version ||
      !signaturePreviewMatches(preview, source, current.layout)) return;
  return { ...source, state: "PENDING_CONFIRMATION", preview, confirmation: undefined };
}

export function acceptSignatureConfirmation(source: Source, layout: SignatureLayout,
  receipt: { sourceRef: string; layout: SignatureLayout; confirmation: NonNullable<Source["confirmation"]> },
  stage: "shopping" | "post-deposit" = "shopping"): Source | undefined {
  const { preview } = source;
  const { confirmation } = receipt;
  if (source.state !== "PENDING_CONFIRMATION" || source.consent?.status === "revoked" || !preview ||
      (layout.service === "FINGERPRINT" && stage !== "post-deposit") ||
      !signaturePreviewMatches(preview, source, layout) || !sameSignatureLayout(receipt.layout, layout) ||
      receipt.sourceRef !== source.ref || confirmation.sourceVersion !== source.version ||
      !confirmation.version || confirmation.designRevision !== layout.designRevision || confirmation.previewRef !== preview.ref ||
      confirmation.previewVersion !== preview.version || confirmation.consentVersion !== source.consent?.version ||
      (layout.service !== "TEXT" && source.consent?.status !== "granted")) return;
  return { ...source, state: "CONFIRMED", confirmation };
}

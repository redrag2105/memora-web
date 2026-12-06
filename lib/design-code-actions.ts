import { z } from "zod";
import { designCodeInput } from "./design-code-preview.ts";

export const issueDesignCodeInput = z.strictObject({ draftId: z.uuid() });
export const revokeDesignCodeInput = issueDesignCodeInput.extend({ linkId: z.uuid() });
export const issuedDesignCode = z.object({
  linkId: z.uuid(), code: designCodeInput.shape.code, expiresAt: z.iso.datetime({ offset: true }),
});
export const sharedRingToken = z.string().regex(/^memora-3d-[a-f0-9]{24}$/);
export const issuedPreviewLink = issuedDesignCode.extend({ code: sharedRingToken });
export type DraftSharePurpose = "DESIGN_CODE" | "PREVIEW_LINK";
export const revokedDesignCode = z.object({ success: z.literal(true) });

const issueReceipt = z.object({ statusCode: z.literal(201), data: issuedDesignCode.extend({ status: z.literal("ACTIVE") }) });
const previewReceipt = issueReceipt.extend({ data: issuedPreviewLink.extend({ status: z.literal("ACTIVE") }) });
const revokeReceipt = z.object({ statusCode: z.literal(200), data: revokedDesignCode });

export function sharedRingPreviewPath(token: string) {
  return `/design/shared?code=${sharedRingToken.parse(token)}`;
}

export function readDesignCodeIssue(payload: unknown, purpose: DraftSharePurpose) {
  const { data: { linkId, code, expiresAt } } = (purpose === "PREVIEW_LINK" ? previewReceipt : issueReceipt).parse(payload);
  if (Date.parse(expiresAt) <= Date.now()) throw new Error("This share has expired");
  return { linkId, code, expiresAt };
}

export function readDesignCodeRevoke(payload: unknown) {
  return revokeReceipt.parse(payload).data;
}

import { z } from "zod";

export const consultationClaimHeader = "X-Consultation-Claim";
export const consultationOwnerChanged = "consultation-owner-changed";
export const consultationClaimKey = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.int().nonnegative();
export const consultationClaimPreview = z.object({ count, revision: consultationClaimKey.optional() });
export const consultationClaimResult = z.object({ count });

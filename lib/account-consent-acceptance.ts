import { z } from "zod";

export const acceptanceConsentType = z.literal("FINGERPRINT_PROCESSING");
export const acceptanceProof = z.string().regex(/^[a-f0-9]{64}$/);
export const acceptanceReview = z.discriminatedUnion("state", [
  z.object({ state: z.enum(["unavailable", "complete", "not-applicable"]) }),
  z.object({ state: z.literal("ready"), policyVersion: z.string().min(1), options: z.array(z.object({
    consentType: acceptanceConsentType,
    ringNumbers: z.array(z.int().positive()).min(1),
    content: z.object({ title: z.string().min(1), paragraphs: z.array(z.string().min(1)).min(1) }),
    proof: acceptanceProof,
  })).min(1) }),
]);

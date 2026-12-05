import { z } from "zod";

const version = z.string().trim().min(1).max(50);
const policiesResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    consentPolicyVersion: version,
    privacyNoticeVersion: version,
  }),
});

export async function readCurrentPersonalizationPolicies(
  read: (path: "/personalization/policies/current") => Promise<unknown>,
) {
  const payload = await read("/personalization/policies/current");
  return policiesResponse.parse(payload).data;
}

import assert from "node:assert/strict";
import test from "node:test";
import { readCurrentPersonalizationPolicies } from "./personalization-policies.ts";

test("public personalization policies preserve two distinct published versions", async () => {
  const versions = await readCurrentPersonalizationPolicies(async (path) => {
    assert.equal(path, "/personalization/policies/current");
    return {
      statusCode: 200,
      message: "SUCCESS",
      data: {
        consentPolicyVersion: "consent-v3",
        privacyNoticeVersion: "notice-v4",
        copy: "Content from another version",
      },
    };
  });

  assert.deepEqual(versions, { consentPolicyVersion: "consent-v3", privacyNoticeVersion: "notice-v4" });
});

test("public personalization policies reject an incomplete or unsuccessful response", async () => {
  await assert.rejects(readCurrentPersonalizationPolicies(async () => ({
    statusCode: 200,
    data: { privacyNoticeVersion: "v1" },
  })));
  await assert.rejects(readCurrentPersonalizationPolicies(async () => ({
    statusCode: 503,
    data: { consentPolicyVersion: "v1", privacyNoticeVersion: "v1" },
  })));
});

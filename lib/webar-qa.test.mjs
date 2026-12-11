import assert from "node:assert/strict";
import test from "node:test";
import { isWebArDemoPath, isWebArDemoRequest } from "../server/qa/webar-demo-config.ts";
import { webArQaTargets, webArQaTargetPath } from "./webar-qa-fixtures.ts";

const qa = { MEMORA_DEPLOYMENT_TIER: "qa", MEMORA_WEBAR_DEMO: "1", MEMORA_WEBAR_QA_ORIGIN: "https://qa.example.test" };
const ingress = new Headers({ host: "qa.example.test", "x-forwarded-proto": "https" });

test("WebAR QA is off by default and requires QA tier, enablement and the exact HTTPS origin", () => {
  assert.equal(isWebArDemoRequest(ingress, {}), false);
  assert.equal(isWebArDemoRequest(ingress, { ...qa, MEMORA_DEPLOYMENT_TIER: "production" }), false);
  assert.equal(isWebArDemoRequest(ingress, { ...qa, MEMORA_WEBAR_DEMO: "0" }), false);
  assert.equal(isWebArDemoRequest(ingress, { ...qa, MEMORA_WEBAR_QA_ORIGIN: "http://qa.example.test" }), false);
  assert.equal(isWebArDemoRequest(ingress, qa), true);
  assert.equal(isWebArDemoRequest(new Headers({ host: "qa.example.test", "x-forwarded-proto": "http" }), qa), false);
  assert.equal(isWebArDemoRequest(new Headers({ host: "customer.example.test", "x-forwarded-host": "qa.example.test",
    "x-forwarded-proto": "https" }), qa), false);
});

test("fixture and demo requests live in a namespace separate from the invitation BFF", () => {
  assert.equal(isWebArDemoPath("/demo/webar"), true);
  for (const target of webArQaTargets) assert.equal(isWebArDemoPath(webArQaTargetPath(target)), true);
  for (const path of ["/demo/webar-copy", "/memory/invitation", "/api/memory/invitation", "/demo/other"]) {
    assert.equal(isWebArDemoPath(path), false);
  }
});

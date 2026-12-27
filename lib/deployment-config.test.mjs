import assert from "node:assert/strict";
import test from "node:test";
import { getProductionConfigurationErrors, getPublicApiBaseUrl, readDeploymentUrl } from "./deployment-config.ts";
import { storefrontDestination } from "./storefront-routes.ts";
import { getAccountConfig } from "../server/account/config.ts";

const production = { NODE_ENV: "production", MEMORA_PUBLIC_API_BASE_URL: "https://api.example.test/api/v1" };

test("production requires both public and account service configuration", () => {
  assert.equal(getPublicApiBaseUrl(production), "https://api.example.test/api/v1");
  assert.equal(getProductionConfigurationErrors(production).length, 3);
  assert.equal(getAccountConfig(production), null);
  assert.equal(getPublicApiBaseUrl({ NODE_ENV: "production" }), null);
  assert.equal(getPublicApiBaseUrl({ MEMORA_PUBLIC_API_BASE_URL: "http://127.0.0.1:8000/api/v1/" }), "http://127.0.0.1:8000/api/v1");
});

test("production rejects loopback, ambiguous URLs and credential-bearing endpoints", () => {
  for (const url of [
    "http://api.example.test/api/v1",
    "https://localhost/api/v1",
    "https://example:credential@api.example.test/api/v1",
    "https://api.example.test/api/v1?",
    "https://api.example.test/api/v1#fragment",
    "https://api.example.test/api/v2",
  ]) {
    assert.equal(readDeploymentUrl(url, "v1", true), null);
    assert.equal(getPublicApiBaseUrl({ ...production, MEMORA_PUBLIC_API_BASE_URL: url }), null);
  }
  assert.equal(readDeploymentUrl("https://web.example.test/checkout", "origin", true), null);
  assert.equal(readDeploymentUrl("https://web.example.test/", "origin", true), "https://web.example.test");
});

test("Account and optional features fail closed with incomplete config and error names only", () => {
  const missing = { ...production, MEMORA_ACCOUNT_SESSION_SECRET: "SENSITIVE_FIXTURE" };
  const errors = getProductionConfigurationErrors(missing).join();
  assert.match(errors, /MEMORA_ACCOUNT_API_BASE_URL/);
  assert.match(errors, /MEMORA_ACCOUNT_ORIGIN/);
  assert.match(errors, /MEMORA_ACCOUNT_SESSION_SECRET/);
  assert.doesNotMatch(errors, /SENSITIVE_FIXTURE/);
  assert.equal(getAccountConfig(missing), null);

  const valid = { ...production, MEMORA_ACCOUNT_SESSION_SECRET: "a2".repeat(32),
    MEMORA_ACCOUNT_API_BASE_URL: "https://api.example.test/api/v1/",
    MEMORA_ACCOUNT_ORIGIN: "https://web.example.test" };
  assert.deepEqual(getProductionConfigurationErrors(valid), []);
  assert.equal(getAccountConfig(valid)?.origin, "https://web.example.test");
  assert.match(getProductionConfigurationErrors({ ...valid, MEMORA_ACCOUNT_SOUNDWAVE_STORAGE_ORIGIN: "http://untrusted.example.test" }).join(), /STORAGE_ORIGIN/);
});

test("legacy URLs redirect to the API-backed storefront", () => {
  assert.equal(storefrontDestination("/cart"), null);
  assert.equal(storefrontDestination("/collection/guest-cart"), "/cart");
  assert.equal(storefrontDestination("/orders/demo/personalize"), "/orders");
  const liveStudio = "/orders/e91c21b6-c88c-4938-a043-53a46280829e/personalize";
  assert.equal(storefrontDestination(liveStudio), null);
  for (const path of ["/design/demo", "/collection/demo", "/product/demo", "/demo"]) {
    assert.equal(storefrontDestination(path), "/collection");
  }
  for (const path of ["/collection/catalog", "/account/orders", "/reset-password", "/api/account/orders", "/privacy/biometrics"]) {
    assert.equal(storefrontDestination(path), null);
  }
  for (const slug of ["aurelia", "rose-memory", "nocturne", "lavender"]) {
    assert.equal(storefrontDestination(`/collection/${slug}`), null);
    assert.equal(storefrontDestination(`/collection/${slug}/mock-item`), "/collection");
  }
  const publishedRing = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
  assert.equal(storefrontDestination(`/collection/aurelia/${publishedRing}`), null);
  assert.equal(storefrontDestination(`/design/${publishedRing}`), null);
  assert.equal(storefrontDestination(`/design/edit/${publishedRing}`), null);
  assert.equal(storefrontDestination(`/design/custom/${publishedRing}`), null);
  assert.equal(storefrontDestination("/design/custom/sample-item"), "/collection");
  assert.equal(storefrontDestination("/design/edit/sample-item"), "/collection");
  assert.equal(storefrontDestination(`/collection/unknown/${publishedRing}`), "/collection");
});

test("the storefront keeps its Collection, Orders and Profile entry points in every deployment", () => {
  const order = "e91c21b6-c88c-4938-a043-53a46280829e";
  for (const path of ["/collection", "/orders", "/profile", "/cart"]) {
    assert.equal(storefrontDestination(path), null);
  }
  assert.equal(storefrontDestination("/orders/order-local-01"), "/orders");
  assert.equal(storefrontDestination("/experts"), "/collection");
  assert.equal(storefrontDestination("/collection/catalog"), null);
  assert.equal(storefrontDestination("/orders/" + order.toUpperCase()), "/orders?order=" + order);
  assert.equal(storefrontDestination("/orders/" + order + "/delivery"), null);
});

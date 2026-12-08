import assert from "node:assert/strict";
import test from "node:test";
import { getProductionConfigurationErrors, getPublicApiBaseUrl, readDeploymentUrl } from "./deployment-config.ts";
import { storefrontDestination } from "./storefront-mode.ts";
import { getAccountConfig } from "../server/account/config.ts";

const production = { MEMORA_PRODUCTION: "true", MEMORA_PUBLIC_API_BASE_URL: "https://api.example.test/api/v1" };

test("production uses the explicit public API and supports a catalog-only release", () => {
  assert.equal(getPublicApiBaseUrl(production), "https://api.example.test/api/v1");
  assert.deepEqual(getProductionConfigurationErrors(production), []);
  assert.equal(getAccountConfig(production), null);
  assert.equal(getPublicApiBaseUrl({ MEMORA_PRODUCTION: "true" }), null);
  assert.match(getProductionConfigurationErrors({ MEMORA_PRODUCTION: "TRUE" }).join(), /MEMORA_PRODUCTION/);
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
  const missing = { ...production, MEMORA_ACCOUNT_SESSION_SECRET: "SENSITIVE_FIXTURE", MEMORA_GUEST_CART: "true" };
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
  assert.match(getProductionConfigurationErrors({ ...valid, MEMORA_ACCOUNT_SOUNDWAVE_UPLOAD: "true" }).join(), /STORAGE_ORIGIN/);
  assert.match(getProductionConfigurationErrors({ ...production, MEMORA_PUBLIC_STANDARD_STONE_ESTIMATES: "true" }).join(), /requires MEMORA_PUBLIC_PRICE_ESTIMATES/);
});

test("production redirects only the prototype journeys and exposes enabled equivalents", () => {
  const catalogOnly = { production: true, accountEnabled: false, guestCartEnabled: false };
  const all = { production: true, accountEnabled: true, guestCartEnabled: true };
  assert.equal(storefrontDestination("/cart", catalogOnly), "/collection/catalog");
  assert.equal(storefrontDestination("/cart", all), null);
  assert.equal(storefrontDestination("/cart", { ...all, guestCartEnabled: false }), null);
  assert.equal(storefrontDestination("/collection/guest-cart", catalogOnly), "/collection/catalog");
  assert.equal(storefrontDestination("/collection/guest-cart", all), null);
  assert.equal(storefrontDestination("/orders/demo/personalize", all), "/order-status");
  const liveStudio = "/orders/e91c21b6-c88c-4938-a043-53a46280829e/personalize";
  assert.equal(storefrontDestination(liveStudio, all), "/order-status");
  assert.equal(storefrontDestination(liveStudio, { ...all, placementCheckEnabled: true }), null);
  assert.equal(storefrontDestination("/orders/demo/personalize", { ...all, placementCheckEnabled: true }), "/order-status");
  for (const path of ["/design/demo", "/collection/demo", "/product/demo", "/demo"]) {
    assert.equal(storefrontDestination(path, all), "/collection/catalog");
    assert.equal(storefrontDestination(path, { ...all, production: false }), null);
  }
  for (const path of ["/collection/catalog", "/account/orders", "/reset-password", "/api/account/orders", "/privacy/biometrics"]) {
    assert.equal(storefrontDestination(path, all), null);
  }
  for (const slug of ["aurelia", "rose-memory", "nocturne", "lavender"]) {
    assert.equal(storefrontDestination(`/collection/${slug}`, all), null);
    assert.equal(storefrontDestination(`/collection/${slug}/mock-item`, all), "/collection/catalog");
  }
});

test("the storefront keeps its Collection, Orders and Profile entry points in every deployment", () => {
  const order = "e91c21b6-c88c-4938-a043-53a46280829e";
  for (const production of [false, true]) {
    for (const accountEnabled of [false, true]) {
      const mode = { production, accountEnabled, guestCartEnabled: false };
      assert.equal(storefrontDestination("/collection", mode), null);
      assert.equal(storefrontDestination("/order-status", mode), null);
      assert.equal(storefrontDestination("/profile", mode), null);
      if (accountEnabled) {
        assert.equal(storefrontDestination(`/orders/${order.toUpperCase()}`, mode), `/order-status?order=${order}`);
      }
    }
  }
  assert.equal(storefrontDestination("/orders/order-local-01", { production: false, accountEnabled: true, guestCartEnabled: false }), null);
});

import assert from "node:assert/strict";
import test from "node:test";
import { storefrontNavigation } from "./ui/storefront-navigation.ts";

test("the main navigation follows discovery and customer pages through direct links", () => {
  for (const path of ["/", "/collection", "/about", "/blog"]) assert.equal(storefrontNavigation(path), "overlay");
  for (const path of ["/collection/aurelia", "/collection/aurelia/example", "/design/shared", "/profile",
    "/cart", "/order-status", "/account/claims", "/account/memory", "/consultation", "/privacy/requests"]) {
    assert.equal(storefrontNavigation(path), "reserved", path);
  }
});

test("Studio, checkout and focused credential pages have only contextual navigation", () => {
  for (const path of ["/checkout", "/design/ring-variant", "/design/edit/ring", "/orders/order-id/personalize",
    "/forgot-password", "/account/reset-password", "/auth/error", "/memory/invitation"]) {
    assert.equal(storefrontNavigation(path), "focused", path);
  }
});

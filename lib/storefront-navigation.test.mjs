import assert from "node:assert/strict";
import test from "node:test";
import { storefrontFooterDestination, storefrontNavSection, storefrontPolicy, storefrontScreenKey, usesLuminousNavbar } from "./ui/storefront-navigation.ts";

test("semantic screens distinguish resource and workflow changes while preserving local settings", () => {
  const key = storefrontScreenKey;
  assert.equal(key("/collection/aurelia/ring-a", "size=12&material=GOLD"), key("/collection/aurelia/ring-a", "size=14&material=SILVER"));
  assert.notEqual(key("/collection/aurelia/ring-a", ""), key("/collection/aurelia/ring-b", ""));
  assert.equal(key("/order-status", "view=guest&page=2"), key("/order-status/", "view=guest&page=3"));
  assert.notEqual(key("/order-status", "order=a"), key("/order-status", "order=a&task=quote&quote=b"));
  assert.notEqual(key("/checkout", "ring=a&ring=b"), key("/checkout", "ring=a&ring=c"));
  assert.notEqual(key("/checkout", "ring=a"), key("/checkout", "deposit=a&scope=guest"));
  assert.notEqual(key("/orders/a/personalize", "step=shape"), key("/orders/a/personalize", "step=review"));
});

test("customer routes reserve the navbar space and pass their surface to the frame footer", () => {
  for (const path of [
    "/cart", "/consultation", "/privacy/requests", "/privacy/biometrics",
  ]) assert.deepEqual(storefrontPolicy(path), {
    navbar: "reserved", footer: "frame", footerCurveFill: "var(--color-customer-page)",
  }, path);
});

test("account workspaces share the utility footer with the reserved storefront navbar", () => {
  for (const path of ["/profile/", "/profile/guest-orders", "/order-status", "/account/claims", "/account/memory"]) {
    assert.deepEqual(storefrontPolicy(path), { navbar: "reserved", footer: "utility" }, path);
  }
});

test("marketing footers stay with the editorial pages and the collection selector stays focused on discovery", () => {
  for (const path of ["/", "/about", "/blog", "/sizing", "/collection/aurelia", "/collection/aurelia/example"]) {
    assert.deepEqual(storefrontPolicy(path), { navbar: "overlay", footer: "page" }, path);
  }
  assert.deepEqual(storefrontPolicy("/collection"), { navbar: "overlay", footer: "none" });
  assert.deepEqual(storefrontPolicy("/design/shared"), {
    navbar: "overlay", footer: "frame", footerCurveFill: "var(--color-customer-page)",
  });
});

test("task routes and redirects have no storefront chrome", () => {
  for (const path of [
    "/checkout", "/design/ring-variant", "/design/edit/ring", "/orders/order-id/personalize",
    "/forgot-password", "/account/reset-password", "/auth/error", "/memory/invitation",
    "/account", "/account/orders", "/account/consultation", "/consultation/guest", "/orders/order-id", "/product/example",
    "/collection/catalog", "/collection/guest-cart", "/experts", "/demo", "/auth/callback", "/memory/redeem", "/reset-password",
  ]) assert.deepEqual(storefrontPolicy(path), { navbar: "none", footer: "none" }, path);
});

test("public and account storefront routes share the Luminous navbar", () => {
  for (const path of ["/", "/about", "/collection/aurelia/example", "/cart", "/order-status", "/profile", "/account/claims", "/sizing"]) {
    assert.equal(usesLuminousNavbar(path), true, path);
  }
  for (const path of ["/checkout", "/design/example", "/account/reset-password", "/demo/webar"]) {
    assert.equal(usesLuminousNavbar(path), false, path);
  }
});

test("navigation recognizes account and discovery subsections without changing their destinations", () => {
  assert.equal(storefrontNavSection("/collection/aurelia/example"), "/collection");
  assert.equal(storefrontNavSection("/account/memory"), "/profile");
  assert.equal(storefrontNavSection("/privacy/requests"), "/profile");
  assert.equal(storefrontNavSection("/order-status"), "/order-status");
  assert.equal(storefrontFooterDestination("#journey", true), "#journey");
  assert.equal(storefrontFooterDestination("#journey", false), "/#journey");
  assert.equal(storefrontFooterDestination("#capabilities", false), "/collection");
  assert.equal(storefrontFooterDestination("#atelier", true), "#atelier");
  assert.equal(storefrontFooterDestination("#atelier", false), "/#atelier");
  assert.equal(storefrontFooterDestination("/design", false), "/design");
  assert.equal(storefrontNavSection("/design/new/example"), "/design");
  assert.equal(storefrontFooterDestination("/privacy/biometrics", false), "/privacy/biometrics");
});

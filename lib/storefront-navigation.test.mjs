import assert from "node:assert/strict";
import test from "node:test";
import { isProductDetailPath, storefrontNavSection, storefrontPolicy, storefrontScreenKey } from "./ui/storefront-navigation.ts";
import { clientCareLinks, menuNavigation, privacyLinks, primaryNavigation, storefrontCareLinks, storefrontLinks } from "./ui/storefront-links.ts";
import { cartBadgeLabel } from "./ui/cart-badge.ts";

test("semantic screens distinguish resource and workflow changes while preserving local settings", () => {
  const key = storefrontScreenKey;
  assert.equal(key("/collection/aurelia/ring-a", "size=12&material=GOLD"), key("/collection/aurelia/ring-a", "size=14&material=SILVER"));
  assert.notEqual(key("/collection/aurelia/ring-a", ""), key("/collection/aurelia/ring-b", ""));
  assert.equal(key("/orders", "view=guest&page=2"), key("/orders/", "view=guest&page=3"));
  assert.equal(key("/orders", "order=a"), key("/orders", "order=a&task=quote&quote=b"));
  assert.equal(key("/orders", "order=a"), key("/orders", "order=a&payment=b"));
  assert.equal(key("/orders", "order=a"), key("/orders", "order=a&transaction=b"));
  assert.notEqual(key("/orders", "order=a"), key("/orders", "order=a&ring=b"));
  assert.notEqual(key("/checkout", "ring=a&ring=b"), key("/checkout", "ring=a&ring=c"));
  assert.notEqual(key("/checkout", "ring=a"), key("/checkout", "deposit=a&scope=guest"));
  assert.notEqual(key("/orders/a/personalize", "step=shape"), key("/orders/a/personalize", "step=review"));
});

test("Commerce routes use the stable navbar and frame-owned Essential Footer", () => {
  for (const path of ["/cart", "/privacy/requests", "/privacy/biometrics"]) {
    const policy = storefrontPolicy(path);
    assert.deepEqual(policy.header, { variant: "commerce", owner: "frame", behavior: "sticky" }, path);
    assert.deepEqual(policy.footer, { variant: "essential", owner: "frame", edge: "standard" }, path);
    assert.deepEqual(policy.render, { header: "reserved", footer: "essential", navbar: "commerce" }, path);
    assert.equal(policy.campaign, false, path);
  }
  assert.equal(storefrontPolicy("/sizing").render.header, "reserved");
  assert.equal(storefrontPolicy("/sizing").render.footer, "essential");
  assert.equal(storefrontPolicy("/sizing").render.navbar, "commerce");
});

test("account galleries preserve the shared utility footer and never infer authorization from a query", () => {
  for (const path of ["/orders", "/account/claims", "/account/memory"]) {
    assert.equal(storefrontPolicy(path).header.variant, "commerce");
    assert.equal(storefrontPolicy(path).footer.variant, "essential");
    assert.equal(storefrontPolicy(path).render.footer, "essential", path);
  }
  assert.equal(storefrontPolicy("/orders").render.navbar, "commerce");
  assert.equal(storefrontPolicy("/account/claims").render.navbar, "commerce");
  assert.equal(storefrontPolicy("/account/memory", "memory-list").render.navbar, "commerce");
  const unverified = new URL("https://memora.example/account/memory?mode=edit&card=unknown");
  assert.equal(storefrontPolicy(unverified.pathname).header.variant, "commerce");
  assert.equal(storefrontPolicy(unverified.pathname).render.navbar, "editorial");
  assert.equal(storefrontPolicy("/profile/guest-orders").header.variant, "focused");
  assert.equal(storefrontPolicy("/account/memory", "memory-editor").header.owner, "workspace");
  assert.equal(storefrontPolicy("/account/memory", "memory-editor").render.navbar, "editorial");
  assert.equal(storefrontPolicy("/account/memory", "memory-showcase").render.navbar, "editorial");
  assert.equal(storefrontPolicy("/account/memory", "memory-showcase").footer.variant, "none");
  assert.equal(storefrontPolicy("/account/memory", "memory-editor").render.footer, "none");
  assert.equal(storefrontPolicy("/orders", "memory-editor").header.variant, "commerce");
});

test("editorial motion and page-owned Maison include both Cabinet and the dynamic Salon", () => {
  for (const path of ["/", "/about", "/blog", "/collection", "/collection/aurelia/"]) {
    const policy = storefrontPolicy(path);
    assert.deepEqual(policy.header, { variant: "editorial", owner: "frame", behavior: "morph" }, path);
    assert.equal(policy.footer.variant, "maison", path);
    assert.equal(policy.footer.owner, "page", path);
    assert.deepEqual(policy.render, { header: "overlay", footer: "page", navbar: "editorial" }, path);
  }
  assert.equal(storefrontPolicy("/").footer.edge, "silk");
  const profile = storefrontPolicy("/profile", "account-ready");
  assert.deepEqual(profile.render, { header: "reserved", footer: "page", navbar: "commerce" });
  assert.deepEqual(profile.footer, { variant: "maison", owner: "page", edge: "silk" });
  const product = storefrontPolicy("/collection/aurelia/example/");
  assert.equal(product.header.variant, "commerce");
  assert.deepEqual(product.render, { header: "overlay", footer: "page", navbar: "commerce" });
  assert.deepEqual(product.footer, { variant: "maison", owner: "page", edge: "standard" });
  assert.equal(product.campaign, true);
  assert.equal(isProductDetailPath("/collection/aurelia/example/"), true);
});

test("focused tasks and workspace headers have no frame or campaign chrome", () => {
  for (const path of [
    "/design/ring-variant", "/design/edit/ring", "/orders/order-id/personalize", "/demo/webar",
  ]) {
    const policy = storefrontPolicy(path);
    assert.deepEqual(policy.render, { header: "none", footer: "none", navbar: null }, path);
    assert.equal(policy.campaign, false, path);
  }
  for (const path of ["/checkout", "/memory/invitation"]) {
    assert.deepEqual(storefrontPolicy(path).render, { header: "none", footer: "micro", navbar: null }, path);
    assert.equal(storefrontPolicy(path).footer.owner, "frame", path);
  }
  assert.equal(storefrontPolicy("/design/edit/example").header.owner, "workspace");
  assert.equal(storefrontPolicy("/design/custom/example").header.owner, "workspace");
  assert.equal(storefrontPolicy("/checkout").header.owner, "page");
  assert.equal(storefrontPolicy("/checkout", "checkout-complete").header.owner, null);
  assert.equal(storefrontPolicy("/checkout", "payment-processing").footer.variant, "none");
  assert.equal(storefrontPolicy("/design").immersive, true);
  assert.deepEqual(storefrontPolicy("/design", "gateway-passage").render, { header: "reserved", footer: "none", navbar: "commerce" });
  assert.equal(storefrontPolicy("/design/shared").render.footer, "micro");
  assert.equal(storefrontPolicy("/consultation").render.footer, "none");
  assert.equal(storefrontPolicy("/design/shared").render.navbar, "editorial");
});

test("authentication owns the focused header from session check through recovery", () => {
  for (const path of ["/profile", "/forgot-password", "/account/reset-password", "/auth/error"]) {
    const policy = storefrontPolicy(path);
    assert.equal(policy.header.owner, "page", path);
    assert.deepEqual(policy.render, { header: "none", footer: "none", navbar: null }, path);
  }
  assert.equal(storefrontPolicy("/profile", "authentication").header.owner, "page");
  assert.equal(storefrontPolicy("/profile/guest-orders").render.footer, "micro");
});

test("compatibility redirects never render frame chrome or campaign", () => {
  for (const path of [
    "/account", "/account/orders", "/account/consultation", "/consultation/guest", "/orders/order-id", "/product/example",
    "/collection/catalog", "/collection/guest-cart", "/experts", "/demo", "/auth/callback", "/memory/redeem",
    "/reset-password", "/orders/example/delivery", "/design/new",
  ]) {
    const policy = storefrontPolicy(path + "/");
    assert.equal(policy.header.owner, null, path);
    assert.equal(policy.footer.owner, null, path);
    assert.equal(policy.campaign, false, path);
  }
});

test("shared navigation links retain the intended destinations and distinct labels", () => {
  assert.equal(storefrontNavSection("/collection/aurelia/example"), "/collection");
  assert.equal(storefrontNavSection("/account/memory"), "/profile");
  assert.equal(storefrontNavSection("/privacy/requests"), "/profile");
  assert.equal(storefrontNavSection("/orders"), "/orders");
  assert.equal(storefrontNavSection("/design/new/example"), "/design");
  assert.deepEqual(primaryNavigation.map(({ href }) => href), ["/collection", "/design", "/account/designs", "/orders", "/about"]);
  assert.equal(storefrontNavSection("/account/designs"), storefrontLinks.designs.href);
  assert.deepEqual(menuNavigation.slice(2, 5), [storefrontLinks.studio, storefrontLinks.designs, storefrontLinks.orders]);
  assert.equal(menuNavigation.find(({ href }) => href === "/cart").label, "Shopping bag");
  assert.equal(new Set(menuNavigation.map(({ href }) => href)).size, menuNavigation.length);
  assert.deepEqual(clientCareLinks.map(({ href }) => href), ["/sizing", "/orders"]);
  assert.deepEqual(privacyLinks.map(({ href }) => href), ["/privacy/biometrics", "/privacy/requests"]);
  assert.equal(storefrontLinks.memory.href, "/#memory");
});

test("footer support links distinguish the configured store from AI consultation", () => {
  assert.deepEqual(storefrontCareLinks({ consultation: false }), clientCareLinks);
  assert.deepEqual(storefrontCareLinks({ consultation: true }).at(-1), { href: "/consultation", label: "Ask Memora AI" });
  assert.deepEqual(storefrontCareLinks({ consultation: true }, false), clientCareLinks);
  assert.deepEqual(storefrontCareLinks({ consultation: false, phone: "+84 900 123 456" }).at(-1),
    { href: "tel:+84900123456", label: "Contact Memora" });
  assert.deepEqual(storefrontCareLinks({ consultation: false, email: "sales@example.invalid" }).at(-1),
    { href: "mailto:sales@example.invalid", label: "Contact Memora" });
});

test("shopping bag badge caps the glyphs while leaving the original count available to the navbar", () => {
  for (const [count, label] of [[0, ""], [1, "1"], [6, "6"], [10, "10"], [24, "24"], [99, "99"], [100, "99+"], [145, "99+"]]) {
    assert.equal(cartBadgeLabel(count), label);
  }
});

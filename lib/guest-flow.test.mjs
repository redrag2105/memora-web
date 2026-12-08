import assert from "node:assert/strict";
import test from "node:test";
import {
  guestContactIssue,
  normalizeGuestContact,
} from "./prototype/guest-contact.ts";
import {
  buildCartSyncToken,
  cartSyncQrValue,
  parseCartSyncToken,
} from "./prototype/cart-sync.ts";
import {
  LIFETIME_POLISHING,
  snapshotProvisionalQuote,
  withRingPackage,
  validDesignBenefits,
} from "./prototype/ring-benefit-options.ts";

const contact = {
  name: "  Nguyễn An  ",
  phone: "+84 912 345 678",
  email: "  An@Example.com ",
};

test("guest checkout accepts contact details without an account or password", () => {
  assert.equal(guestContactIssue(contact), null);
  assert.deepEqual(normalizeGuestContact(contact), {
    name: "Nguyễn An",
    phone: "+84 912 345 678",
    email: "an@example.com",
  });
});

test("guest checkout requires usable name, phone, and email", () => {
  for (const input of [
    { ...contact, name: " " },
    { ...contact, phone: "abc123" },
    { ...contact, phone: "123" },
    { ...contact, email: "a@b" },
    { ...contact, email: "a@@example.com" },
  ])
    assert.notEqual(guestContactIssue(input), null);
});

const items = ["aurelia-signature", "nocturne-band", "roseraie-vow"].map(
  (productId, index) => ({
    id: `cart-${index}`,
    selectionId: "selection-test",
    ringItemId: `ring-${index}`,
    productId,
    design: {
      productId,
      metal: "rose-gold",
      gemstone: "diamond",
      size: "7",
      package: index === 1 ? "soundwave" : "fingerprint",
      placement: "outer",
      transform: { orbit: 0.15, scale: 1, rotate: 0 },
    },
    addedAt: "2026-10-18T00:00:00.000Z",
  }),
);

test("one portable QR preserves every selected design, including more than two rings", () => {
  const token = buildCartSyncToken(items);
  assert.deepEqual(parseCartSyncToken(token), items);
  const url = new URL(cartSyncQrValue(token, "https://memora.example"));
  assert.equal(url.pathname, "/cart");
  assert.equal(url.search, "");
  assert.deepEqual(
    parseCartSyncToken(new URLSearchParams(url.hash.slice(1)).get("sync")),
    items,
  );
});

test("QR import rejects incomplete designs and duplicate ring identities", () => {
  assert.throws(() => parseCartSyncToken("broken-qr"), /invalid or incomplete/);
  assert.throws(() =>
    parseCartSyncToken(
      buildCartSyncToken([
        { ...items[0], design: { ...items[0].design, package: null } },
      ]),
    ),
  );
  assert.throws(() =>
    parseCartSyncToken(buildCartSyncToken([items[0], items[0]])),
  );
});

test("an oversized selection gives a useful error instead of crashing the QR renderer", () => {
  assert.throws(() => buildCartSyncToken([]), /Select at least one/);
  assert.throws(
    () => cartSyncQrValue("a".repeat(2300), "https://memora.example"),
    /Select fewer/,
  );
});

test("changing to NONE clears Memory and retains the care plan", () => {
  const design = { ...items[0].design, maintenancePlan: LIFETIME_POLISHING.code, memoryEnabled: true };
  assert.ok(validDesignBenefits(design));
  const changed = withRingPackage(design, "none");
  assert.equal(changed.maintenancePlan, LIFETIME_POLISHING.code);
  assert.equal(changed.memoryEnabled, undefined);
  assert.equal(withRingPackage(changed, "fingerprint").memoryEnabled, undefined);
  assert.equal(validDesignBenefits({ ...changed, memoryEnabled: true }), false);
});

test("QR preserves care and Memory per ring and rejects unsupported combinations", () => {
  const selected = [
    { ...items[0], design: { ...items[0].design, package: "none", maintenancePlan: LIFETIME_POLISHING.code } },
    { ...items[1], design: { ...items[1].design, memoryEnabled: true } },
  ];
  assert.deepEqual(parseCartSyncToken(buildCartSyncToken(selected)), selected);
  for (const selection of [{ memoryEnabled: true }, { maintenancePlan: "UNLISTED" }, { memoryEnabled: "yes" }]) {
    const invalid = { ...selected[0], design: { ...selected[0].design, ...selection } };
    assert.throws(() => parseCartSyncToken(buildCartSyncToken([invalid])), /invalid or incomplete/);
  }
});

test("provisional quote binds the priced care line and included Memory to their own rings", () => {
  const design = { ...items[0].design, package: "none", maintenancePlan: LIFETIME_POLISHING.code };
  const memory = { ...items[1].design, memoryEnabled: true };
  const quote = snapshotProvisionalQuote([
    { id: "ring1", design, total: 1000000 + LIFETIME_POLISHING.price },
    { id: "ring2", design: memory, total: 1500000 },
  ]);
  assert.equal(quote.total, 2500000 + LIFETIME_POLISHING.price);
  assert.equal(quote.benefits.ring1.maintenancePrice, LIFETIME_POLISHING.price);
  assert.equal(quote.benefits.ring1.maintenancePolicy, LIFETIME_POLISHING.policyVersion);
  assert.deepEqual(quote.benefits.ring2, { memoryEnabled: true });
  design.maintenancePlan = undefined;
  assert.equal(quote.benefits.ring1.maintenancePlan, LIFETIME_POLISHING.code);
});

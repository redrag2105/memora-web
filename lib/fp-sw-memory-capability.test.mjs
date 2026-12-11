import assert from "node:assert/strict";
import test from "node:test";
import { accountCartViewSchema } from "./catalog/account-cart.ts";
import { validDesignBenefits } from "./prototype/ring-benefit-options.ts";

test("Digital Memory selection is optional for either engraving and remains unavailable on NONE", () => {
  for (const kind of ["fingerprint", "soundwave"]) for (const memoryEnabled of [true, false]) {
    assert.equal(validDesignBenefits({ package: kind, memoryEnabled }), true);
  }
  assert.equal(validDesignBenefits({ package: "none", memoryEnabled: true }), false);
});

test("two-ring cart preserves independent entitlement for Fingerprint, SoundWave and mixed designs", () => {
  const id = (i) => `12000000-0000-4000-8000-00000000000${i}`;
  for (const packages of [["FINGERPRINT", "FINGERPRINT"], ["SOUNDWAVE", "SOUNDWAVE"], ["FINGERPRINT", "SOUNDWAVE"]]) {
    const items = packages.map((personalizationPackage, i) => ({
      draftId: id(i + 1), templateCode: personalizationPackage === "FINGERPRINT" ? "SIGNET_001_FP" : "BAR_001_SW",
      templateVariantId: id(i + 3), templateName: "Ring", materialName: "Gold", targetSize: 12,
      estimatedPrice: 1000, personalizationPackage, memoryEnabled: i === 0, hasMaintenance: false, gemstoneCount: 0,
    }));
    const { cart } = accountCartViewSchema.parse({ cart: { items, totalEstimatedPrice: 2000 } });
    assert.deepEqual(cart.items.map(({ personalizationPackage, memoryEnabled }) => [personalizationPackage, memoryEnabled]),
      [[packages[0], true], [packages[1], false]]);
  }
});

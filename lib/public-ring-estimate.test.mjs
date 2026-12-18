import assert from "node:assert/strict";
import test from "node:test";
import { readPublicRingSpecifications } from "./catalog/public-catalog.ts";
import { readPublicCertifiedStones } from "./catalog/public-certified-stones.ts";
import { estimatePublicRing } from "./catalog/public-ring-estimate.ts";

const templateId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const materialId = "e17bf764-1428-4cba-942e-4c21a0064737";
const variantId = "08aaa02b-2a9e-4aed-8e4f-5be6a5215f3a";
const otherVariantId = "dc16c1db-8371-4e78-8ee8-6b48ff4fafcb";
const qaMaterialId = "cedd75ce-962f-4c5e-8a59-40415bef4233";
const qaVariantId = "8e8a0134-1909-4d86-bb6d-74f3edffe998";
const requested = { templateCode: "BAR_001_SW", variantId, targetSize: 13, personalizationPackage: "SOUNDWAVE" };
const trustedVariant = { id: variantId, ringTemplateId: templateId, materialId, standardSize: 12, status: "ACTIVE" };
const configuration = {
  templateId,
  availableMaterials: [
    { id: materialId, name: "White Gold 18K", status: "ACTIVE" },
    { id: qaMaterialId, name: "AutoTest silver", status: "ACTIVE" },
  ],
  availableVariants: [trustedVariant, { ...trustedVariant, id: qaVariantId, materialId: qaMaterialId }],
  gemstoneSlots: [{ ringTemplateId: templateId, slotNumber: 1, slotType: "CENTER_STONE", isRequired: false }],
  allowedPersonalizationPackages: ["NONE", "SOUNDWAVE"],
};
const policy = { templateId, templateVariantId: variantId, standardSize: 12, minSize: 10, maxSize: 14 };
const validatePath = "/catalog/configurations/validate";
const estimatePath = "/pricing/estimates";
const validCheck = { isValid: true, templateVariantId: variantId, isResizeAllowed: true };
const validMoney = { currency: "VND", estimatedTotal: 950_100, gemstoneLineItems: [],
  breakdown: { baseBlankPrice: 900_000, gemstonesPrice: 0, personalizationFee: 50_000, resizeFee: 100 } };
const envelope = (data) => ({ statusCode: 200, data });
const goldMaterialId = "571d792e-7bab-459e-b709-8e96190d54d3";
const goldVariantId = "fdc2800e-9cb4-414c-b1c3-632d12487b27";
const stoneId = "695b58e3-b9b0-4684-b2ba-fb9a8f8bfa53";
const groupId = "ac331a1b-0060-4795-b36d-1e48f6b40fd5";
const slotId = "d17436fa-8cc9-42b0-b14a-e90a72b9d222";
const certificateId = "d17436fa-8cc9-42b0-b14a-e90a72b9d218";
const stoneName = "Lab-Grown Diamond Round 0.50ct";
const standardStone = {
  id: stoneId, stoneCode: "DIA_LAB_ROUND_050", name: stoneName,
  stoneType: "LAB_GROWN_DIAMOND", shape: "ROUND", isCertified: false, status: "ACTIVE",
};
const stoneRequest = { ...requested, variantId: goldVariantId, targetSize: 12, personalizationPackage: "NONE", gemstoneOptionId: stoneId, gemstoneSlotNumber: 1 };
const stoneDetails = {
  ...configuration,
  availableMaterials: [{ id: goldMaterialId, name: "White Gold 18K", status: "ACTIVE" }],
  availableVariants: [{ ...trustedVariant, id: goldVariantId, materialId: goldMaterialId }],
  gemstoneSlots: [{ ...configuration.gemstoneSlots[0], id: slotId, gemstoneGroupId: groupId }],
  variantSlotOptions: [{ templateVariantId: goldVariantId, slotId, slotNumber: 1, gemstoneOptionIds: [stoneId] }],
  gemstoneOptions: [standardStone],
};
const certifiedDetails = { ...stoneDetails, gemstoneOptions: [{ ...standardStone, isCertified: true }] };
const stoneMoney = {
  currency: "VND", estimatedTotal: 15_700_000,
  gemstoneLineItems: [{ gemstoneOptionId: stoneId, slotNumber: 1, price: 8_500_000 }],
  breakdown: { baseBlankPrice: 7_200_000, gemstonesPrice: 8_500_000, personalizationFee: 0, resizeFee: 0, maintenancePlanFee: 0 },
};

const publishedTemplate = { id: templateId, templateCode: requested.templateCode, name: "Bar", description: "", status: "ACTIVE" };

function fixture({ details = configuration, policies = [policy], check = validCheck, estimate = validMoney,
  exactTemplate = publishedTemplate,
  validationStatus = 200, stones = [standardStone] } = {}) {
  const reads = [];
  const calls = [];
  return {
    reads, calls,
    read: async (path) => {
      reads.push(path);
      if (path === "/catalog/templates?page=1&limit=100") {
        return envelope([publishedTemplate]);
      }
      if (path === `/catalog/templates/${templateId}`) return envelope(exactTemplate);
      if (path === `/catalog/templates/${templateId}/configuration-options`) return envelope(details);
      if (path === `/catalog/resize-policies?templateId=${templateId}`) return envelope(policies);
      if (path === "/catalog/gemstone-options?isCertified=false&page=1&limit=100") return envelope(stones);
      assert.fail("Unexpected catalog read");
    },
    calculate: async (path, body) => {
      calls.push({ path, body });
      if (path === validatePath) return { statusCode: validationStatus, data: check };
      if (path === estimatePath) return envelope(estimate);
      assert.fail("Unexpected estimate operation");
    },
  };
}

test("listed template IDs validate estimates without scanning the catalog and reject mismatched codes", async () => {
  const { read, calculate, reads } = fixture();
  const estimate = await estimatePublicRing({ ...requested, templateId }, read, calculate);
  assert.equal(estimate.estimatedTotal, validMoney.estimatedTotal);
  assert.deepEqual(reads, [
    `/catalog/templates/${templateId}`,
    `/catalog/templates/${templateId}/configuration-options`,
    `/catalog/resize-policies?templateId=${templateId}`,
  ]);

  const mismatched = fixture({ exactTemplate: { ...publishedTemplate, templateCode: "SIGNET_001_FP" } });
  await assert.rejects(estimatePublicRing({ ...requested, templateId }, mismatched.read, mismatched.calculate), { status: 422 });
  assert.deepEqual(mismatched.reads, [`/catalog/templates/${templateId}`]);
  assert.deepEqual(mismatched.calls, []);
});

test("overlapping blank pricing waits for an exact authoritative validation", async () => {
  const blank = { ...requested, templateId, targetSize: 12, personalizationPackage: "NONE" };
  const quote = { ...validMoney, estimatedTotal: 900_000,
    breakdown: { ...validMoney.breakdown, personalizationFee: 0, resizeFee: 0 } };
  for (const [check, failure] of [[validCheck, undefined], [{ isValid: false }, 422],
    [{ ...validCheck, templateVariantId: otherVariantId }, 502]]) {
    const { read } = fixture();
    let releaseValidation;
    const validation = new Promise((resolve) => { releaseValidation = resolve; });
    let pricingStarted;
    const started = new Promise((resolve) => { pricingStarted = resolve; });
    const pending = estimatePublicRing(blank, read, async (path) => {
      if (path === validatePath) return validation;
      assert.equal(path, estimatePath);
      pricingStarted();
      return envelope(quote);
    }, { overlapReads: true });
    await started;
    releaseValidation(envelope(check));
    if (failure) await assert.rejects(pending, { status: failure });
    else assert.equal((await pending).estimatedTotal, quote.estimatedTotal);
  }
});

test("resized or personalized estimates still validate before pricing", async () => {
  const { read, calls, calculate } = fixture({ check: { isValid: false } });
  await assert.rejects(estimatePublicRing({ ...requested, templateId }, read, calculate, { overlapReads: true }), { status: 422 });
  assert.deepEqual(calls.map(({ path }) => path), [validatePath]);
});

test("catalog exposes independently valid estimate variants only for an optional-stone configuration", async () => {
  const { read } = fixture();
  const specs = await readPublicRingSpecifications(templateId, read);
  assert.deepEqual(specs.estimateVariants, [{ id: variantId, materialName: "White Gold 18K", standardSize: 12, minSize: 10, maxSize: 14 }]);
  const required = fixture({ details: { ...configuration, gemstoneSlots: [{ ...configuration.gemstoneSlots[0], isRequired: true }] } });
  const blocked = await readPublicRingSpecifications(templateId, required.read);
  assert.equal(blocked.slots.length, 1);
  assert.deepEqual(blocked.estimateVariants, []);
});

test("a missing resize-policy response falls back to exact Commerce validation", async () => {
  const resize = `/catalog/resize-policies?templateId=${templateId}`;
  const run = async (check) => {
    const { read, calculate } = fixture({ check });
    return estimatePublicRing({ ...requested, templateId }, async (path) => {
      if (path === resize) throw new DOMException("Timed out", "TimeoutError");
      return read(path);
    }, calculate);
  };
  assert.equal((await run(validCheck)).estimatedTotal, validMoney.estimatedTotal);
  await assert.rejects(run({ ...validCheck, isResizeAllowed: false }), { status: 422 });
  await assert.rejects(run({ ...validCheck, templateVariantId: otherVariantId }), { status: 502 });
  const noPolicy = fixture({ policies: [] });
  await assert.rejects(estimatePublicRing(requested, noPolicy.read, noPolicy.calculate), { status: 422 });
  assert.deepEqual(noPolicy.calls, []);
});

test("standard stone quotes use the exact validated BAR slot, variant and option", async () => {
  const { read, calculate, calls } = fixture({
    details: stoneDetails, check: { ...validCheck, templateVariantId: goldVariantId }, estimate: stoneMoney,
  });
  assert.deepEqual(await estimatePublicRing(stoneRequest, read, calculate), {
    currency: "VND", estimatedTotal: 15_700_000,
    breakdown: { baseBlankPrice: 7_200_000, personalizationFee: 0, resizeFee: 0 },
    gemstone: { optionId: stoneId, name: stoneName, slotNumber: 1, price: 8_500_000 },
  });
  assert.deepEqual(calls, [
    { path: validatePath, body: { templateId, materialId: goldMaterialId, standardSize: 12, targetSize: 12,
      personalizationPackage: "NONE", gemstoneSelections: [{ slotNumber: 1, gemstoneOptionId: stoneId }] } },
    { path: estimatePath, body: { templateVariantId: goldVariantId, targetSize: 12,
      personalizationPackage: "NONE", gemstoneSelections: [{ slotNumber: 1, gemstoneOptionId: stoneId }] } },
  ]);
});

test("published standard stones are matched to the exact material and slot and priced with personalization and resizing", async () => {
  const requestedStone = { ...requested, templateId, gemstoneOptionId: stoneId, gemstoneSlotNumber: 1 };
  const compat = { templateVariantId: variantId, slotId, slotNumber: 1, gemstoneOptionIds: [stoneId] };
  const details = { ...configuration, gemstoneSlots: [{ ...configuration.gemstoneSlots[0], id: slotId }],
    variantSlotOptions: [compat], gemstoneOptions: [standardStone] };
  const estimate = { ...validMoney, estimatedTotal: 1_250_100,
    gemstoneLineItems: [{ gemstoneOptionId: stoneId, slotNumber: 1, price: 300_000 }],
    breakdown: { ...validMoney.breakdown, gemstonesPrice: 300_000 } };
  const { read, calculate, calls } = fixture({ details, estimate });
  const result = await estimatePublicRing(requestedStone, read, calculate);
  assert.equal(result.gemstone?.price, 300_000);
  assert.deepEqual(calls[1].body.gemstoneSelections, [{ slotNumber: 1, gemstoneOptionId: stoneId }]);
  assert.equal(calls[1].body.gemstoneOptionIds, undefined);

  for (const [changed, status] of [
    [{ ...details, variantSlotOptions: [{ ...compat, templateVariantId: otherVariantId }] }, 502],
    [{ ...details, variantSlotOptions: [{ ...compat, slotNumber: 2 }] }, 502],
    [{ ...details, gemstoneOptions: [{ ...standardStone, isCertified: true }] }, 422],
  ]) {
    const rejected = fixture({ details: changed });
    await assert.rejects(estimatePublicRing(requestedStone, rejected.read, rejected.calculate), { status });
    assert.equal(rejected.calls.length, 0);
  }
});

test("unpublished, out-of-stock, malformed and mismatched standard mappings never reach calculation", async () => {
  const { variantSlotOptions, gemstoneOptions } = stoneDetails;
  for (const [details, status] of [
    [{ ...stoneDetails, variantSlotOptions: undefined }, 502],
    [{ ...stoneDetails, gemstoneOptions: undefined }, 502],
    [{ ...stoneDetails, variantSlotOptions: [] }, 422],
    [{ ...stoneDetails, variantSlotOptions: [{ ...variantSlotOptions[0], slotId: otherVariantId }] }, 502],
    [{ ...stoneDetails, variantSlotOptions: [{ ...variantSlotOptions[0], gemstoneOptionIds: [otherVariantId] }] }, 502],
    [{ ...stoneDetails, variantSlotOptions: [{ ...variantSlotOptions[0], gemstoneOptionIds: undefined }] }, 502],
    [{ ...stoneDetails, gemstoneOptions: [{ ...gemstoneOptions[0], status: "ARCHIVED" }] }, 422],
    [{ ...stoneDetails, gemstoneOptions: [{ ...gemstoneOptions[0], isCertified: true }] }, 422],
    [{ ...stoneDetails, gemstoneOptions: [{ ...gemstoneOptions[0], inStock: false }] }, 422],
    [{ ...stoneDetails, gemstoneOptions: [{ ...gemstoneOptions[0], name: "AutoTest diamond" }] }, 422],
  ]) {
    const { read, calculate, calls } = fixture({ details });
    await assert.rejects(estimatePublicRing(stoneRequest, read, calculate), { status });
    assert.deepEqual(calls, []);
  }
});

test("missing and malformed gemstone fields are distinct from a complete empty mapping", async () => {
  for (const [patch, state] of [
    [{ variantSlotOptions: undefined }, "missing"],
    [{ gemstoneOptions: undefined }, "missing"],
    [{ variantSlotOptions: null }, "invalid"],
    [{ variantSlotOptions: [], gemstoneOptions: [] }, "complete"],
  ]) {
    const { read } = fixture({ details: { ...stoneDetails, ...patch } });
    const specifications = await readPublicRingSpecifications(templateId, read);
    assert.equal(specifications.gemstoneCompatibility.state, state);
    assert.deepEqual(specifications.standardStones, state === "complete" ? [] : undefined);
  }
});

test("compatibility preserves each exact variant and slot on the same material", async () => {
  const secondSlot = { ...stoneDetails.gemstoneSlots[0], id: certificateId, slotNumber: 2 };
  const details = {
    ...stoneDetails,
    availableVariants: [...stoneDetails.availableVariants, { ...stoneDetails.availableVariants[0], id: otherVariantId, standardSize: 14 }],
    gemstoneSlots: [...stoneDetails.gemstoneSlots, secondSlot],
    variantSlotOptions: [
      ...stoneDetails.variantSlotOptions,
      { templateVariantId: otherVariantId, slotId: secondSlot.id, slotNumber: 2, gemstoneOptionIds: [stoneId] },
    ],
  };
  const { read } = fixture({ details });
  const view = await readPublicRingSpecifications(templateId, read);
  assert.deepEqual(view.standardStones.map(({ variantId, slotNumber }) => [variantId, slotNumber]),
    [[goldVariantId, 1], [otherVariantId, 2]]);
});

test("certified availability uses the exact active variant and slot and projects only priced certificates", async () => {
  const { read } = fixture({ details: certifiedDetails });
  const availabilityPath = `/inventory/certified-gemstones/availability?templateVariantId=${goldVariantId}&slotNumber=1&limit=20&offset=0`;
  const certificate = { id: certificateId, gemstoneOptionId: stoneId, status: "AVAILABLE", currency: "VND", saleAmount: 800_000,
    certificateProvider: "GIA", certificateNumber: "GIA-123", priceVersionId: otherVariantId, purchaseCost: 12_000 };
  const load = (path) => path === availabilityPath
    ? envelope({ items: [certificate, { ...certificate, id: variantId, saleAmount: undefined }], total: 3 })
    : read(path);
  const input = { templateId, variantId: goldVariantId, slotNumber: 1, offset: 0 };
  assert.deepEqual(await readPublicCertifiedStones(input, load), {
    items: [{ id: certificateId, optionId: stoneId, slotNumber: 1, priceVersionId: otherVariantId,
      certificate: "GIA-123", provider: "GIA", price: 800_000 }], nextOffset: 2, total: 3, unpriced: 1, withheld: 0,
  });
  assert.equal(await readPublicCertifiedStones({ ...input, variantId: otherVariantId }, read), undefined);
  assert.equal(await readPublicCertifiedStones({ ...input, slotNumber: 2 }, read), undefined);
  assert.deepEqual(await readPublicCertifiedStones(input, (path) => path === availabilityPath ? envelope({ items: [], total: 0 }) : read(path)),
    { items: [], nextOffset: null, total: 0, unpriced: 0, withheld: 0 });
  await assert.rejects(readPublicCertifiedStones(input, (path) => path === availabilityPath
    ? envelope({ items: [certificate, certificate], total: 2 }) : read(path)), /Inconsistent/);
  const skipped = await readPublicCertifiedStones(input, (path) => path === availabilityPath
    ? envelope({ items: [{ ...certificate, currency: "USD" },
      { ...certificate, id: variantId, certificateNumber: "" },
      { ...certificate, id: otherVariantId, priceVersionId: "bad" }], total: 4 }) : read(path));
  assert.deepEqual(skipped, { items: [], nextOffset: 3, total: 4, unpriced: 1, withheld: 2 });
});

test("a certified stone is priced by its instance, slot and published price version", async () => {
  const selection = { id: certificateId, optionId: stoneId, slotNumber: 1, priceVersionId: otherVariantId };
  const input = { ...stoneRequest, gemstoneOptionId: undefined, gemstoneSlotNumber: undefined, certifiedStone: selection };
  const certifiedPrice = { ...stoneMoney, gemstoneLineItems: [{ ...stoneMoney.gemstoneLineItems[0],
    certifiedGemstoneId: certificateId, slotNumber: 1, priceVersionId: otherVariantId }] };
  const quote = fixture({ details: certifiedDetails, check: { ...validCheck, templateVariantId: goldVariantId }, estimate: certifiedPrice });
  assert.deepEqual((await estimatePublicRing(input, quote.read, quote.calculate)).gemstone, {
    name: "Certified gemstone", optionId: stoneId, slotNumber: 1, certifiedGemstoneId: certificateId,
    priceVersionId: otherVariantId, price: 8_500_000,
  });
  assert.deepEqual(quote.calls[1].body, { templateVariantId: goldVariantId, targetSize: 12, personalizationPackage: "NONE",
    gemstoneSelections: [{ slotNumber: 1, gemstoneOptionId: stoneId, certifiedGemstoneId: certificateId }] });
  for (const change of [{ priceVersionId: variantId }, { certifiedGemstoneId: variantId }, { slotNumber: 2 }]) {
    const stale = fixture({ details: certifiedDetails, check: { ...validCheck, templateVariantId: goldVariantId }, estimate: {
      ...certifiedPrice, gemstoneLineItems: [{ ...certifiedPrice.gemstoneLineItems[0], ...change }],
    } });
    await assert.rejects(estimatePublicRing(input, stale.read, stale.calculate), { status: 422 });
  }
});

test("one ring quotes, saves and reads back a required standard slot and an optional certified slot", async () => {
  const secondSlot = { ...stoneDetails.gemstoneSlots[0], id: certificateId, slotNumber: 2 };
  const certifiedOption = { ...standardStone, id: otherVariantId, isCertified: true };
  const details = {
    ...stoneDetails,
    gemstoneSlots: [{ ...stoneDetails.gemstoneSlots[0], isRequired: true }, secondSlot],
    variantSlotOptions: [...stoneDetails.variantSlotOptions, {
      templateVariantId: goldVariantId, slotId: secondSlot.id, slotNumber: 2, gemstoneOptionIds: [certifiedOption.id],
    }],
    gemstoneOptions: [standardStone, certifiedOption],
  };
  const gemstones = [
    { optionId: stoneId, slotNumber: 1 },
    { optionId: certifiedOption.id, slotNumber: 2, certifiedGemstoneId: certificateId, priceVersionId: slotId },
  ];
  const estimate = {
    ...stoneMoney, estimatedTotal: 20_700_000,
    breakdown: { ...stoneMoney.breakdown, gemstonesPrice: 13_500_000 },
    gemstoneLineItems: [
      { gemstoneOptionId: certifiedOption.id, slotNumber: 2, price: 5_000_000, certifiedGemstoneId: certificateId, priceVersionId: slotId },
      stoneMoney.gemstoneLineItems[0],
    ],
  };
  const { read, calculate, calls } = fixture({ details, estimate, check: { ...validCheck, templateVariantId: goldVariantId } });
  const { gemstoneOptionId: ignoredOption, gemstoneSlotNumber: ignoredSlot, ...base } = stoneRequest;
  void [ignoredOption, ignoredSlot];
  const input = { ...base, gemstones };
  const quoted = await estimatePublicRing(input, read, calculate);
  assert.deepEqual(quoted.gemstones.map(({ slotNumber, price }) => [slotNumber, price]), [[1, 8_500_000], [2, 5_000_000]]);
  assert.deepEqual(calls[1].body.gemstoneSelections, [
    { slotNumber: 1, gemstoneOptionId: stoneId },
    { slotNumber: 2, gemstoneOptionId: certifiedOption.id, certifiedGemstoneId: certificateId },
  ]);
  const { accountCartAddSchema, matchesAccountCartAdd } = await import("./catalog/account-cart.ts");
  const { quotedRingCartBody } = await import("../server/cart/quoted-ring.ts");
  const purchase = accountCartAddSchema.parse({ ...input, estimatedPrice: quoted.estimatedTotal,
    gemstones: quoted.gemstones.map(({ name, ...stone }) => { void name; return stone; }) });
  const body = await quotedRingCartBody(purchase, read, calculate);
  assert.deepEqual(body.gemstoneSelections, calls[1].body.gemstoneSelections);
  const item = { ...body, templateCode: base.templateCode, estimatedPrice: quoted.estimatedTotal };
  assert.ok(matchesAccountCartAdd(item, purchase));
  assert.equal(matchesAccountCartAdd({ ...item, gemstoneSelections: body.gemstoneSelections.slice(0, 1) }, purchase), false);
  const previousCalls = calls.length;
  await assert.rejects(estimatePublicRing({ ...input, gemstones: [gemstones[1]] }, read, calculate),
    { status: 422, message: "A required gemstone position has no selection" });
  assert.equal(calls.length, previousCalls);
  await assert.rejects(estimatePublicRing({ ...input, gemstones: [gemstones[0], { ...gemstones[1], slotNumber: 1 }] }, read, calculate), { status: 400 });
  await assert.rejects(estimatePublicRing({ ...input, gemstones: [gemstones[1], { ...gemstones[1], slotNumber: 1 }] }, read, calculate), { status: 400 });
});

test("the gemstone line must exactly match the quoted option and sum without unrelated fees", async () => {
  for (const estimate of [
    { ...stoneMoney, gemstoneLineItems: undefined },
    { ...stoneMoney, gemstoneLineItems: [{ gemstoneOptionId: otherVariantId, price: 8_500_000 }] },
    { ...stoneMoney, gemstoneLineItems: [{ gemstoneOptionId: stoneId, price: 7_500_000 }] },
    { ...stoneMoney, gemstoneLineItems: [...stoneMoney.gemstoneLineItems, ...stoneMoney.gemstoneLineItems] },
    { ...stoneMoney, estimatedTotal: 15_700_001 },
    { ...stoneMoney, estimatedTotal: 15_700_001, breakdown: { ...stoneMoney.breakdown, maintenancePlanFee: 1 } },
    { ...stoneMoney, estimatedTotal: 15_700_001, breakdown: { ...stoneMoney.breakdown, resizeFee: 1 } },
    { ...stoneMoney, estimatedTotal: 15_700_001, breakdown: { ...stoneMoney.breakdown, personalizationFee: 1 } },
  ]) {
    const { read, calculate } = fixture({
      details: stoneDetails, check: { ...validCheck, templateVariantId: goldVariantId }, estimate,
    });
    await assert.rejects(estimatePublicRing(stoneRequest, read, calculate), { status: 502 });
  }
});

test("ambiguous material-size matches cannot make it to the configuration validator", async () => {
  const { read, calculate, calls } = fixture({ details: {
    ...configuration, availableVariants: [...configuration.availableVariants, { ...trustedVariant, id: otherVariantId }],
  } });
  await assert.rejects(estimatePublicRing(requested, read, calculate), { status: 422 });
  assert.deepEqual(calls, []);
});

test("the estimator validates the trusted variant first and returns only the scoped VND result", async () => {
  const { read, calculate, calls } = fixture();
  assert.deepEqual(await estimatePublicRing(requested, read, calculate), {
    currency: "VND", estimatedTotal: 950_100, breakdown: { baseBlankPrice: 900_000, personalizationFee: 50_000, resizeFee: 100 },
  });
  assert.deepEqual(calls, [
    { path: validatePath, body: { templateId, materialId, standardSize: 12, targetSize: 13, personalizationPackage: "SOUNDWAVE", gemstoneSelections: [] } },
    { path: estimatePath, body: { templateVariantId: variantId, targetSize: 13, personalizationPackage: "SOUNDWAVE", gemstoneOptionIds: [] } },
  ]);
});

test("the staged 201 validation and pricing without optional gemstone lines are accepted", async () => {
  const { read, calculate } = fixture({ validationStatus: 201, estimate: {
    currency: "VND", estimatedTotal: 2,
    breakdown: { baseBlankPrice: 1, personalizationFee: 1, resizeFee: 0, gemstonesPrice: 0, maintenancePlanFee: 0 },
  } });
  assert.deepEqual(await estimatePublicRing({ ...requested, targetSize: 12 }, read, calculate), {
    currency: "VND", estimatedTotal: 2, breakdown: { baseBlankPrice: 1, personalizationFee: 1, resizeFee: 0 },
  });
});

test("care plan quotes are scoped to POLISHING_3Y and include the exact live fee in the total", async () => {
  const fee = 500_000;
  const selection = { ...requested, maintenancePlan: "POLISHING_3Y" };
  const withCare = { ...validMoney, estimatedTotal: validMoney.estimatedTotal + fee,
    breakdown: { ...validMoney.breakdown, maintenancePlanFee: fee } };
  const { read, calculate, calls } = fixture({ estimate: withCare });
  const result = await estimatePublicRing(selection, read, calculate);
  assert.equal(result.estimatedTotal, withCare.estimatedTotal);
  assert.deepEqual(result.carePlan, { code: "POLISHING_3Y", fee });
  assert.equal(Object.hasOwn(calls[0].body, "maintenancePlan"), false);
  assert.equal(calls[1].body.maintenancePlan, "POLISHING_3Y");

  for (const estimate of [validMoney, { ...withCare, estimatedTotal: validMoney.estimatedTotal }]) {
    const missingCare = fixture({ estimate });
    await assert.rejects(estimatePublicRing(selection, missingCare.read, missingCare.calculate), { status: 502 });
  }
  const legacy = fixture();
  await assert.rejects(estimatePublicRing({ ...selection, maintenancePlan: "LIFETIME_POLISHING" }, legacy.read, legacy.calculate), { status: 400 });
  assert.deepEqual(legacy.calls, []);
});

test("invalid input and unsupported template, size, material, and package never reach calculation", async () => {
  for (const [input, status] of [
    [{ ...requested, targetSize: "12" }, 400], [{ ...requested, targetSize: Infinity }, 400],
    [{ ...requested, gemstoneSelections: [] }, 400],
    [{ ...requested, templateCode: "QA-TEMPLATE" }, 422], [{ ...requested, variantId: qaVariantId }, 422],
    [{ ...requested, targetSize: 15 }, 422], [{ ...requested, personalizationPackage: "FINGERPRINT" }, 422],
  ]) {
    const { read, calculate, calls } = fixture();
    await assert.rejects(estimatePublicRing(input, read, calculate), { status });
    assert.deepEqual(calls, []);
  }
});

test("fractional sizes are preserved and checked with the upstream validator", async () => {
  const { read, calculate, calls } = fixture();
  const targetSize = 12.5;
  await estimatePublicRing({ ...requested, targetSize }, read, calculate);
  assert.equal(calls[0].body.targetSize, targetSize);
  assert.equal(calls[1].body.targetSize, targetSize);
});

test("a mismatch or denied resize prevents even requesting a price", async () => {
  for (const [check, status] of [
    [{ isValid: false }, 422], [{ ...validCheck, templateVariantId: otherVariantId }, 502], [{ ...validCheck, isResizeAllowed: false }, 422],
  ]) {
    const { read, calculate, calls } = fixture({ check });
    await assert.rejects(estimatePublicRing(requested, read, calculate), { status });
    assert.deepEqual(calls.map(({ path }) => path), [validatePath]);
  }
});

test("a standard-size estimate remains available when there is no resize policy", async () => {
  const standardSize = 12.5;
  const { read, calculate } = fixture({ policies: [], details: {
    ...configuration, availableVariants: [{ ...trustedVariant, standardSize }],
  }, check: { ...validCheck, isResizeAllowed: false }, estimate: {
    ...validMoney, estimatedTotal: 900_000, breakdown: { ...validMoney.breakdown, personalizationFee: 0, resizeFee: 0 },
  } });
  assert.equal((await estimatePublicRing({ ...requested, targetSize: standardSize, personalizationPackage: "NONE" }, read, calculate)).estimatedTotal, 900_000);
});

test("invalid or unrelated pricing cannot pass a no-stone, no-plan estimate", async () => {
  for (const estimate of [
    { ...validMoney, currency: "USD" },
    { ...validMoney, estimatedTotal: 0 },
    { ...validMoney, estimatedTotal: 1 },
    { ...validMoney, estimatedTotal: Number.MAX_SAFE_INTEGER + 1 },
    { ...validMoney, estimatedTotal: 950_101, breakdown: { ...validMoney.breakdown, gemstonesPrice: 1 } },
    { ...validMoney, gemstoneLineItems: [{ price: 0 }] },
    { ...validMoney, estimatedTotal: 950_101, breakdown: { ...validMoney.breakdown, maintenancePlanFee: 1 } },
    { ...validMoney, breakdown: { ...validMoney.breakdown, maintenancePlanPrice: 1 } },
    { ...validMoney, estimatedTotal: 50_100, breakdown: { ...validMoney.breakdown, baseBlankPrice: 0 } },
    { ...validMoney, breakdown: { ...validMoney.breakdown, resizeFee: -1 } },
  ]) {
    const { read, calculate } = fixture({ estimate });
    await assert.rejects(estimatePublicRing(requested, read, calculate), { status: 502 });
  }
});

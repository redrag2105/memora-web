import assert from "node:assert/strict";
import test from "node:test";
import {
  filterPublicRingTemplatesByMaterial,
  listPublicCatalogMaterials,
  listPublicRingTemplates,
  publicRingGallery,
  readPublicRingModel,
  readPublicRingModelUrl,
  readPublicRingSpecificationView,
  readPublicRingSpecifications,
  readPublicRingTemplate,
} from "./catalog/public-catalog.ts";
import { readPublishedCollectionPieceMaterial, readPublishedCollectionPieces } from "./catalog/published-collection.ts";

const barId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const signetId = "9898929b-c9aa-4136-aecb-345098ee3d7c";
const template = (id, templateCode, status = "ACTIVE") => ({
  id,
  templateCode,
  name: templateCode,
  description: "Catalog description",
  status,
});

test("published product galleries use ordered and deduplicated Memora CDN images", () => {
  const path = `/templates/${barId}/gallery/`;
  const first = `https://cdn.memora.style${path}first.jpg`;
  const second = `https://cdn.memora.style${path}second.jpg`;
  assert.deepEqual(publicRingGallery(template(barId, "BAR_001_SW")), []);
  assert.deepEqual(publicRingGallery({
    ...template(barId, "BAR_001_SW"),
    galleryImages: [
      { url: second, sortOrder: 2 },
      { url: first, sortOrder: 1 },
      { url: first, sortOrder: 3 },
      { url: `https://example.com${path}wrong.jpg`, sortOrder: 0 },
    ],
  }), [first, second]);
});

test("collection membership lists each shape once across its assigned materials", async () => {
  const yellow = { id: "571d792e-7bab-459e-b709-8e96190d54d3", materialCode: "YG18K", name: "Yellow Gold 18K", status: "ACTIVE" };
  const rose = { id: "582e1467-1861-49f1-aba2-55491cacebce", materialCode: "RG18K", name: "Rose Gold 18K", status: "ACTIVE" };
  const bar = template(barId, "BAR_001_SW");
  const signet = template(signetId, "SIGNET_001_FP");
  const calls = [];
  const variantId = { AURELIA: "dadb13a4-b365-49ce-90f3-3fa07c235614", ROSERAIE: "df7ad2b5-acdf-4eff-b8a5-82c53eeedab0" };
  const membership = { AURELIA: bar, ROSERAIE: signet };
  const fetchCatalog = async (path, mixedMaterials = false) => {
    calls.push(path);
    if (path === "/catalog/collections") return { statusCode: 200, data: [{ code: "AURELIA" }, { code: "ROSERAIE" }] };
    if (path.startsWith("/catalog/collections/")) {
      const code = path.split("/").at(-1);
      const member = membership[code];
      const templates = [{ templateId: member.id, templateCode: member.templateCode, variantIds: [variantId[code]] }];
      if (mixedMaterials && code === "AURELIA") {
        templates[0].variantIds.push(signetId);
        templates.push({ templateId: signet.id, templateCode: signet.templateCode, variantIds: [variantId.ROSERAIE] });
      }
      return { statusCode: 200, data: { code, templates } };
    }
    if (path === "/catalog/materials") return { statusCode: 200, data: [yellow, rose] };
    if (path.startsWith("/catalog/templates?")) {
      return { statusCode: 200, data: [bar, signet, template(barId, "T-TEST")] };
    }
    const [, ringTemplateId] = /templates\/([^/]+)\/variants$/.exec(path);
    const code = ringTemplateId === barId ? "AURELIA" : "ROSERAIE";
    const materialId = code === "AURELIA" ? yellow.id : rose.id;
    return { statusCode: 200, data: [
      { id: variantId[code], ringTemplateId, materialId, status: "ACTIVE" },
      { id: signetId, ringTemplateId, materialId: code === "AURELIA" ? rose.id : yellow.id, status: "ACTIVE" },
    ] };
  };
  assert.deepEqual(await readPublishedCollectionPieces("aurelia", fetchCatalog), {
    state: "ready", material: yellow, matches: [bar], uncheckedCount: 0,
  });
  assert.deepEqual(await readPublishedCollectionPieces("rose-memory", fetchCatalog), {
    state: "ready", material: rose, matches: [signet], uncheckedCount: 0,
  });
  assert.deepEqual(await readPublishedCollectionPieces("aurelia", (path) => fetchCatalog(path, true)), {
    state: "ready", material: yellow, matches: [bar, signet], uncheckedCount: 0,
  });
  assert.equal(calls.filter((path) => path.includes("/variants")).length, 4);
  calls.length = 0;
  assert.deepEqual(await readPublishedCollectionPieceMaterial("aurelia", bar, fetchCatalog), { state: "ready", material: yellow });
  assert.deepEqual(calls, ["/catalog/collections/AURELIA", `/catalog/templates/${barId}/variants`, "/catalog/materials"]);
  calls.length = 0;
  assert.deepEqual(await readPublishedCollectionPieceMaterial("rose-memory", bar, fetchCatalog), { state: "unmapped" });
  assert.deepEqual(calls, ["/catalog/collections/ROSERAIE"]);
  assert.deepEqual(await readPublishedCollectionPieces("nocturne", fetchCatalog), { state: "unmapped" });
  for (const slug of ["lavender", "toString"]) {
    assert.deepEqual(await readPublishedCollectionPieces(slug, () => assert.fail("chapter is not mapped")), { state: "unmapped" });
  }
  assert.deepEqual(await readPublishedCollectionPieceMaterial("aurelia", bar, fetchCatalog,
    { materialCode: "YG18K", variantId: variantId.AURELIA }), { state: "ready", material: yellow });
  assert.deepEqual(await readPublishedCollectionPieceMaterial("aurelia", bar, fetchCatalog,
    { materialCode: "RG18K", variantId: variantId.AURELIA }), { state: "unmapped" });
  assert.deepEqual(await readPublishedCollectionPieceMaterial("aurelia", bar, fetchCatalog,
    { materialCode: "RG18K", variantId: signetId }), { state: "unmapped" });
  assert.deepEqual(await readPublishedCollectionPieces("aurelia", async (path) =>
    path === "/catalog/collections/AURELIA"
      ? { statusCode: 200, data: { code: "AURELIA", templates: [] } }
      : fetchCatalog(path)), { state: "unavailable", reason: "no-published-designs" });
});

test("a missing material or unreadable catalog keeps published collection state unavailable", async () => {
  assert.deepEqual(await readPublishedCollectionPieces("aurelia", () => { throw new Error("fixture outage"); }), { state: "unavailable" });
  assert.deepEqual(await readPublishedCollectionPieces("rose-memory", async (path) => ({
    statusCode: 200, data: path === "/catalog/collections" ? [{ code: "ROSERAIE" }] : [],
  })), { state: "unavailable" });
});

test("catalog lists only curated active templates from all pages in display order", async () => {
  const first = [
    template(signetId, "SIGNET_001_FP"),
    template(barId, "T_TEST_BAND"),
    template(signetId, "SIGNET_002_FP", "DRAFT"),
    { ...template(barId, "BYPASS_001_SW"), id: "invalid/id" },
  ];
  const seen = [];
  const items = await listPublicRingTemplates(async (path) => {
    seen.push(path);
    return {
      statusCode: 200,
      data: seen.length === 1 ? first : [template(barId, "BAR_001_SW")],
      meta: { totalPages: 2 },
    };
  });

  assert.deepEqual(seen, [
    "/catalog/templates?page=1&limit=100",
    "/catalog/templates?page=2&limit=100",
  ]);
  assert.deepEqual(items.map(({ templateCode }) => templateCode), [
    "BAR_001_SW",
    "SIGNET_001_FP",
  ]);
});

test("empty catalog and an invalid response are distinct", async () => {
  assert.deepEqual(await listPublicRingTemplates(async () => ({
    statusCode: 200, data: [], meta: { totalPages: 0 },
  })), []);
  await assert.rejects(listPublicRingTemplates(async () => ({
    statusCode: 200, data: { items: [] },
  })));
});

test("catalog material filters use unique active storefront records and strip internal fields", async () => {
  const whiteGold = { id: "571d792e-7bab-459e-b709-8e96190d54d3", materialCode: "WG18K", name: "White Gold 18K", status: "ACTIVE" };
  const yellowGold = { id: "582e1467-1861-49f1-aba2-55491cacebce", materialCode: "YG18K", name: "Yellow Gold 18K", status: "ACTIVE" };
  const materials = await listPublicCatalogMaterials(async (path) => {
    assert.equal(path, "/catalog/materials");
    return {
      statusCode: 200,
      data: [
        { ...whiteGold, densityGCm3: 15.58, privateKey: "unpublished" },
        yellowGold, yellowGold,
        { ...whiteGold, materialCode: "UNKNOWN" },
        { ...yellowGold, materialCode: "WG14K", name: "White Gold AutoTest" },
        { ...yellowGold, materialCode: "PT950", status: "INACTIVE" },
      ],
    };
  });
  assert.deepEqual(materials, [whiteGold]);
});

test("material filtering binds each active variant to the exact curated ring and material", async () => {
  const materialId = "571d792e-7bab-459e-b709-8e96190d54d3";
  const otherId = "f01c3763-9c45-48ee-9a28-79a95d773c22";
  const bar = template(barId, "BAR_001_SW");
  const signet = template(signetId, "SIGNET_001_FP");
  const bypass = template(otherId, "BYPASS_001_SW");
  const variant = { id: "fdc2800e-9cb4-414c-b1c3-632d12487b27", ringTemplateId: barId, materialId, status: "ACTIVE" };
  const called = [];
  const upstream = async (path) => {
    called.push(path);
    if (path.includes(barId)) return { statusCode: 200, data: [variant] };
    if (path.includes(signetId)) return { statusCode: 200, data: [{ ...variant, ringTemplateId: signetId, status: "ARCHIVED" }] };
    return { statusCode: 200, data: [{ ...variant, ringTemplateId: otherId, materialId: signetId }] };
  };
  assert.deepEqual(await filterPublicRingTemplatesByMaterial([bar, signet, bypass], materialId, upstream), { matches: [bar], uncheckedCount: 1 });
  assert.deepEqual(called, [barId, signetId, otherId].map((id) => `/catalog/templates/${id}/variants?materialId=${materialId}`));
  assert.deepEqual(await filterPublicRingTemplatesByMaterial([bar], materialId, async () => { throw new Error("unavailable"); }),
    { matches: [], uncheckedCount: 1 });
  await assert.rejects(filterPublicRingTemplatesByMaterial([bar], "invalid/id", async () => assert.fail("invalid filter requested")));
});

test("exact template details enforce the storefront allowlist and the requested ID", async () => {
  const published = template(barId, "BAR_001_SW");
  const read = (data) => async (path) => {
    assert.equal(path, `/catalog/templates/${barId}`);
    return { statusCode: 200, data };
  };
  assert.deepEqual(await readPublicRingTemplate(barId, read(published)), published);
  assert.equal(await readPublicRingTemplate(barId, read(template(barId, "T_TEST_BAND"))), undefined);
  assert.equal(await readPublicRingTemplate(barId, read({ ...published, status: "ARCHIVED" })), undefined);
  await assert.rejects(readPublicRingTemplate(barId, read({ ...published, id: signetId })), /different ring template/);
  await assert.rejects(readPublicRingTemplate("invalid/id", async () => {
    assert.fail("invalid IDs should never trigger a remote request");
  }));
});

test("catalog base models belong to the selected active storefront template", async () => {
  const glbUrl = "https://cdn.memora.style/models/BAR_001_SW.glb";
  const bar = template(barId, "BAR_001_SW");
  const read = (data) => async (path) => {
    assert.equal(path, `/catalog/templates/${barId}/3d-assets`);
    return { statusCode: 200, data };
  };

  assert.equal(await readPublicRingModelUrl(bar, read({ templateId: barId, glbUrl })), glbUrl);
  assert.equal(await readPublicRingModelUrl(bar, read({ templateId: signetId, glbUrl })), undefined);
  const anchor = { slotNumber: 1, nodeName: "GEM_SLOT_MAIN_LEFT" };
  const asset = await readPublicRingModel(bar, read({ templateId: barId, glbUrl, mappingVersion: "1.0",
    anchors: [anchor, { nodeName: "Engrave_Inner_Plane", surfaceType: "INNER_FLAT" }] }));
  assert.deepEqual(asset?.gemstoneAnchors, [anchor]);
  assert.deepEqual(asset?.gemstoneAnchorMetadata, { state: "ready", anchors: [anchor], issues: [] });
  assert.equal(asset?.mappingVersion, "1.0");
  assert.equal(asset?.engravingAnchor, undefined);

  const engravingAnchor = { nodeName: "Gallery engraving.01", surfaceType: "UNROLLED_ARC" };
  const readAnchors = (anchors) => read({ templateId: barId, glbUrl, mappingVersion: "1.0", anchors });
  const mapped = await readPublicRingModel({ ...bar, engraveSurfaceType: "PLANE" }, readAnchors([anchor, engravingAnchor]));
  assert.deepEqual(mapped?.engravingAnchor, engravingAnchor);
  assert.deepEqual(mapped?.gemstoneAnchors, [anchor]);
  const none = await readPublicRingModel({ ...bar, engraveSurfaceType: "NONE" }, readAnchors([anchor]));
  assert.equal(none?.engravingAnchor, null);
  assert.equal((await readPublicRingModel({ ...bar, engraveSurfaceType: "PLANE" }, readAnchors([anchor])))?.engravingAnchor, undefined);
  assert.equal((await readPublicRingModel(bar, readAnchors([engravingAnchor, engravingAnchor])))?.engravingAnchor, undefined);

  for (const hidden of [template(barId, "T_TEST_BAND"), { ...bar, status: "ARCHIVED" }]) {
    assert.equal(await readPublicRingModelUrl(hidden, async () => assert.fail("read model for hidden template")), undefined);
  }
});

test("catalog models only load GLB assets from the HTTPS Memora CDN", async () => {
  const bar = template(barId, "BAR_001_SW");
  for (const glbUrl of [
    "http://cdn.memora.style/models/ring.glb",
    "https://cdn.memora.style.evil.invalid/models/ring.glb",
    "https://name@cdn.memora.style/models/ring.glb",
    "https://cdn.memora.style/models/ring.gltf",
    "https://cdn.memora.style/other/ring.glb",
  ]) {
    const read = async () => ({ statusCode: 200, data: { templateId: barId, glbUrl } });
    assert.equal(await readPublicRingModelUrl(bar, read), undefined, glbUrl);
  }
});

test("Manager-published GLBs can load only under the selected template's CDN path", async () => {
  const bar = template(barId, "BAR_001_SW");
  const uploadId = "6e9f11e8-484c-4d24-bc6e-67c535820fe8";
  const keyFor = (id) => `templates/${id}/models/${uploadId}.glb`;
  const modelUrl = (key) => `https://cdn.memora.style/${key}`;
  const read = (key) => async () => ({ statusCode: 200,
    data: { templateId: barId, glbUrl: modelUrl(key), model3dAssetKey: key } });
  assert.equal(await readPublicRingModelUrl(bar, read(keyFor(barId)), keyFor(barId)), modelUrl(keyFor(barId)));
  assert.equal(await readPublicRingModelUrl(bar, read(keyFor(signetId))), undefined);
  assert.equal(await readPublicRingModelUrl(bar, read(`templates/${barId}/models/other.glb`)), undefined);
});

test("specifications join active template variants to the right materials and slots", async () => {
  const variant = (materialId, standardSize, ringTemplateId = barId, status = "ACTIVE") =>
    ({ id: `${materialId}-${standardSize}`, materialId, standardSize, ringTemplateId, status });
  const material = (id, name, status = "ACTIVE") => ({ id, name, status });
  const slot = (slotNumber, ringTemplateId = barId) => ({
    slotNumber, ringTemplateId, slotType: "CENTER_STONE", isRequired: false,
  });
  const specs = await readPublicRingSpecifications(barId, async (path) => {
    if (path === `/catalog/resize-policies?templateId=${barId}`) {
      return {
        statusCode: 200,
        data: [
          { templateId: barId, templateVariantId: "gold-12", standardSize: 12, minSize: 10, maxSize: 14 },
          { templateId: signetId, templateVariantId: "gold-12.5", standardSize: 12.5, minSize: 10, maxSize: 14 },
          { templateId: barId, templateVariantId: "gold-12.5", standardSize: 13, minSize: 9, maxSize: 15 },
          { templateId: barId, templateVariantId: "rose-12", standardSize: 12, minSize: 9, maxSize: 15 },
        ],
      };
    }
    assert.equal(path, `/catalog/templates/${barId}/configuration-options`);
    return {
      statusCode: 200,
      data: {
        templateId: barId,
        availableMaterials: [
          material("unused", "Unused gold"),
          material("silver", "Sterling Silver 925 (Test Payment)"),
          material("gold", "White Gold 18K"),
          material("platinum", "Platinum 950", "ARCHIVED"),
          material("rose", "Rose Gold 18K"),
        ],
        availableVariants: [
          variant("gold", 12), variant("gold", 12.5), variant("gold", 12),
          variant("silver", 12), variant("platinum", 12),
          variant("rose", 12, barId, "INACTIVE"), variant("rose", 14, signetId),
        ],
        gemstoneSlots: [slot(2), slot(1), slot(3, signetId)],
        allowedPersonalizationPackages: ["NONE", "SOUNDWAVE", "TEST", "SOUNDWAVE"],
      },
    };
  });

  assert.deepEqual(specs.materials, [{
    id: "gold", name: "White Gold 18K", standardSizes: [12, 12.5],
    resizeRanges: [{ standardSize: 12, minSize: 10, maxSize: 14 }],
  }]);
  assert.deepEqual(specs.slots.map(({ slotNumber }) => slotNumber), [1, 2]);
  assert.deepEqual(specs.packages, ["NONE", "SOUNDWAVE"]);
});

test("specifications stay available when resize policies are unavailable", async () => {
  const specs = await readPublicRingSpecifications(barId, async (path) => {
    if (path.startsWith("/catalog/resize-policies")) throw new Error("Service unavailable");
    return { statusCode: 200, data: {
      templateId: barId,
      availableMaterials: [{ id: "gold", name: "White Gold 18K", status: "ACTIVE" }],
      availableVariants: [{ id: "variant", ringTemplateId: barId, materialId: "gold", standardSize: 12, status: "ACTIVE" }],
      gemstoneSlots: [],
      allowedPersonalizationPackages: ["NONE"],
    } };
  });
  assert.deepEqual(specs.materials, [{
    id: "gold", name: "White Gold 18K", standardSizes: [12], resizeRanges: [],
  }]);
});

test("details reject an invalid ID and a response referring to another template", async () => {
  await assert.rejects(readPublicRingSpecifications("invalid/id", async () => {
    assert.fail("invalid IDs should never trigger a remote request");
  }), /Invalid ring template/);
  await assert.rejects(readPublicRingSpecifications(barId, async () => ({
    statusCode: 200,
    data: {
      templateId: signetId,
      availableMaterials: [],
      availableVariants: [],
      gemstoneSlots: [],
      allowedPersonalizationPackages: [],
    },
  })), /different ring template/);
});

test("a successful configuration read skips the separate gemstone slots request", async () => {
  const calls = [];
  const view = await readPublicRingSpecificationView(template(barId, "BAR_001_SW"), async (path) => {
    calls.push(path);
    if (path.startsWith("/catalog/resize-policies")) return { statusCode: 200, data: [] };
    assert.equal(path, `/catalog/templates/${barId}/configuration-options`);
    return { statusCode: 200, data: {
      templateId: barId, availableMaterials: [], availableVariants: [], gemstoneSlots: [],
      allowedPersonalizationPackages: ["NONE"],
    } };
  });
  assert.equal(view.state, "complete");
  assert.deepEqual(calls, [
    `/catalog/templates/${barId}/configuration-options`,
    `/catalog/resize-policies?templateId=${barId}`,
  ]);
});

test("an estimate preference binds to one published material on the exact ring", async () => {
  const white = { id: "571d792e-7bab-459e-b709-8e96190d54d3", materialCode: "WG18K", name: "White Gold 18K", status: "ACTIVE" };
  const rose = { id: "582e1467-1861-49f1-aba2-55491cacebce", materialCode: "RG18K", name: "Rose Gold 18K", status: "ACTIVE" };
  const whiteVariant = { id: "fdc2800e-9cb4-414c-b1c3-632d12487b27", materialId: white.id, standardSize: 12, ringTemplateId: barId, status: "ACTIVE" };
  const roseVariant = { ...whiteVariant, id: "fc639602-acf3-4cb9-9abb-6a695e52a148", materialId: rose.id, standardSize: 14 };
  const requests = [];
  const view = (availableMaterials, availableVariants, preference = "RG18K") =>
    readPublicRingSpecificationView(template(barId, "BAR_001_SW"), async (path) => {
      requests.push(path);
      if (path.startsWith("/catalog/resize-policies")) return { statusCode: 200, data: [] };
      return { statusCode: 200, data: { templateId: barId, availableMaterials, availableVariants,
        gemstoneSlots: [], allowedPersonalizationPackages: ["NONE"] } };
    }, preference);
  const selected = await view([white, rose], [whiteVariant, roseVariant]);
  assert.equal(selected.specifications.preferredEstimateVariantId, roseVariant.id);
  assert.deepEqual(selected.specifications.materials.map(({ materialCode }) => materialCode), ["WG18K", "RG18K"]);
  assert.deepEqual(selected.specifications.estimateVariants.map(({ id }) => id), [whiteVariant.id, roseVariant.id]);
  assert.deepEqual(requests, [`/catalog/templates/${barId}/configuration-options`, `/catalog/resize-policies?templateId=${barId}`]);
  for (const [materials, variants, preference] of [
    [[white, rose], [whiteVariant, { ...roseVariant, ringTemplateId: signetId }], "RG18K"],
    [[white, rose, { ...rose, id: barId }], [whiteVariant, roseVariant], "RG18K"],
    [[white, { ...rose, status: "INACTIVE" }], [whiteVariant, roseVariant], "RG18K"],
    [[white, rose], [whiteVariant, roseVariant], "YG18K"],
  ]) {
    const result = await view(materials, variants, preference);
    assert.equal(result.specifications.preferredEstimateVariantId, undefined);
    assert.equal(result.specifications.estimateVariants[0].id, whiteVariant.id);
  }
});

test("the standalone slots fallback validates exact ownership and distinguishes an unavailable response", async () => {
  const bar = template(barId, "BAR_001_SW");
  const first = { ringTemplateId: barId, slotNumber: 1, isRequired: true, anchorNodeName: "PRIVATE_ANCHOR" };
  const second = { ...first, slotNumber: 2, isRequired: false };
  const read = (fallback) => async (path) => {
    if (path.endsWith("/configuration-options")) throw new Error("Configuration unavailable");
    if (path.startsWith("/catalog/resize-policies")) return { statusCode: 200, data: [] };
    assert.equal(path, `/catalog/templates/${barId}/gemstone-slots`);
    return fallback;
  };
  assert.deepEqual(await readPublicRingSpecificationView(bar, read({ statusCode: 200, data: [second, first] })), {
    state: "slots-only",
    slots: [{ slotNumber: 1, isRequired: true }, { slotNumber: 2, isRequired: false }],
  });
  assert.deepEqual(await readPublicRingSpecificationView(bar, read({ statusCode: 200, data: [] })), {
    state: "slots-only", slots: [],
  });
  for (const fallback of [
    { statusCode: 503, data: [] },
    { statusCode: 200 },
    { statusCode: 200, data: { items: [] } },
    { statusCode: 200, data: [first, first] },
    { statusCode: 200, data: [first, { ...second, ringTemplateId: signetId }] },
  ]) {
    assert.deepEqual(await readPublicRingSpecificationView(bar, read(fallback)), { state: "unavailable" });
  }
  assert.deepEqual(await readPublicRingSpecificationView(template(barId, "QA_TEMPLATE"), async () =>
    assert.fail("an unlisted template must not request data")), { state: "unavailable" });
});

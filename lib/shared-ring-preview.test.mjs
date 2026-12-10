import assert from "node:assert/strict";
import test from "node:test";
import { loadSharedRingPreview, resolveSharedRingModel } from "./shared-ring-preview.ts";
import { sharedRingPreviewPath } from "./design-code-actions.ts";
import { storefrontDestination } from "./storefront-routes.ts";

const token = "memora-3d-" + "a".repeat(24);
const draftId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const templateId = "337de330-4d60-44aa-9f91-93611b4dc3e1";
const now = Date.parse("2026-12-10T00:00:00Z");
const key = "models/templates/bar/v1.glb";
const model = `https://cdn.memora.style/${key}`;
const snapshot = { templateCode: "BAR_001_SW", templateName: "Aurelia", materialName: "Yellow gold", ringSize: 10,
  gemstones: [{ slotNumber: 1, gemstoneOptionId: draftId, rawSource: "hidden" }], glbAssetKey: key,
  glbUrl: "https://other.example/asset.glb", engravingPreview: "private", price: 9000 };
const receipt = { statusCode: 200, data: { shareToken: token, status: "ACTIVE", expiresAt: "2026-12-11T00:00:00Z",
  createdAt: "2026-12-09T00:00:00Z", ringDesignDraftId: draftId, sanitizedSnapshot: snapshot } };

test("shared links resolve one active draft snapshot and only display allowed fields", async () => {
  const calls = [];
  const result = await loadSharedRingPreview(token, async (path) => { calls.push(path); return receipt; }, now);
  assert.deepEqual(calls, [`/shares/${token}`]);
  assert.deepEqual(result, { templateCode: "BAR_001_SW", templateName: "Aurelia", materialName: "Yellow gold", ringSize: 10,
    gemstoneCount: 1, modelAssetKey: key });
  assert.equal(sharedRingPreviewPath(token), `/design/shared?code=${token}`);
  assert.equal(storefrontDestination("/design/shared"), null);
});

test("malformed, mismatched, expired and template-only links cannot expose draft details", async () => {
  assert.equal(await loadSharedRingPreview("../other", async () => assert.fail("Invalid token was requested"), now), null);
  for (const data of [{ shareToken: "memora-3d-" + "b".repeat(24) }, { status: "REVOKED" },
    { expiresAt: "2026-12-09T00:00:00Z" }, { ringDesignDraftId: undefined, ringTemplateId: templateId }]) {
    assert.equal(await loadSharedRingPreview(token, async () => ({ ...receipt, data: { ...receipt.data, ...data } }), now), null);
  }
});

test("3D preview requires the exact catalog model key and existing CDN allowlist", async () => {
  const preview = await loadSharedRingPreview(token, async () => receipt, now);
  let metadata = { templateId, model3dAssetKey: key, glbUrl: model };
  const read = async (path) => {
    if (path.startsWith("/catalog/templates?")) {
      return { statusCode: 200, data: [{ id: templateId, templateCode: "BAR_001_SW", name: "Aurelia", description: "", status: "ACTIVE" }] };
    }
    assert.equal(path, `/catalog/templates/${templateId}/3d-assets`);
    return { statusCode: 200, data: metadata };
  };
  assert.equal(await resolveSharedRingModel(preview, read), model);
  metadata = { ...metadata, model3dAssetKey: undefined };
  assert.equal(await resolveSharedRingModel(preview, read), model);
  metadata = { ...metadata, glbUrl: "https://cdn.memora.style/models/templates/bar/new.glb" };
  assert.equal(await resolveSharedRingModel(preview, read), undefined);
  metadata = { ...metadata, glbUrl: model };
  const absoluteKey = await loadSharedRingPreview(token, async () => ({ ...receipt, data: {
    ...receipt.data, sanitizedSnapshot: { ...snapshot, glbAssetKey: model },
  } }), now);
  assert.equal(await resolveSharedRingModel(absoluteKey, read), model);
  metadata = { ...metadata, glbUrl: `${model}?format=glb` };
  assert.equal(await resolveSharedRingModel(preview, read), undefined);
  metadata = { ...metadata, glbUrl: model };
  metadata = { ...metadata, model3dAssetKey: "models/templates/bar/new.glb" };
  assert.equal(await resolveSharedRingModel(preview, read), undefined);
  metadata = { ...metadata, model3dAssetKey: key, glbUrl: "https://attacker.example/models/foo.glb" };
  assert.equal(await resolveSharedRingModel(preview, read), undefined);

  const uploadedKey = `templates/${templateId}/models/6e9f11e8-484c-4d24-bc6e-67c535820fe8.glb`;
  const uploadedModel = `https://cdn.memora.style/${uploadedKey}`;
  const uploadedPreview = await loadSharedRingPreview(token, async () => ({ ...receipt, data: {
    ...receipt.data, sanitizedSnapshot: { ...snapshot, glbAssetKey: uploadedKey },
  } }), now);
  metadata = { templateId, model3dAssetKey: uploadedKey, glbUrl: uploadedModel };
  assert.equal(await resolveSharedRingModel(uploadedPreview, read), uploadedModel);
  assert.equal(await resolveSharedRingModel(preview, read), undefined);
});

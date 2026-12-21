import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fixtureGlb } from "./design-geometry/fixture-models.ts";
import { inspectStudioGlb } from "./design-geometry/inspect-studio-glb.ts";
import { createMeshyProvider } from "../server/studio-generation/meshy.ts";
import { studioGenerationMode, meshyDemoConfig } from "../server/studio-generation/config.ts";
import { findShapeJob, persistShapeAsset, reserveShapeJob, shapeAssetPath, shapeSubmissionBlock, updateShapeJob } from "../server/studio-generation/store.ts";

const id = number => `12425d08-cea6-4abb-8924-${String(number).padStart(12, "0")}`;
const bytes = new Uint8Array(fixtureGlb("band"));
const remoteId = id(12);
const asset = `https://assets.meshy.ai/private/tasks/${remoteId}/output/model.glb?signature=example`;

test("Meshy uses the reviewed text or all images, and uses a token-free same-task asset download", async () => {
  const calls = [];
  const provider = createMeshyProvider("test-only-key", "meshy-7.5", async (request, init) => {
    calls.push({ url: String(request), init });
    if (init.method === "POST") return Response.json({ id: remoteId }, { status: 202, headers: { "retry-after": "4" } });
    if (String(request).startsWith("https://api.meshy.ai")) return Response.json({
      id: remoteId, status: "SUCCEEDED", output: { model_urls: { glb: asset } },
    });
    return new Response(bytes);
  });
  const text = "A tapered band with a sculptural outline.";
  assert.deepEqual(await provider.submit(text, []), { taskId: remoteId, retryAfter: 4 });
  await provider.submit(text, ["data:image/webp;base64,AA=="]);
  await provider.submit(text, ["data:image/webp;base64,AA==", "data:image/webp;base64,AB=="]);
  assert.equal(JSON.parse(calls[0].init.body).prompt, text);
  assert.equal(JSON.parse(calls[0].init.body).should_texture, false);
  assert.equal(new URL(calls[1].url).pathname, "/openapi/v2/image-to-3d");
  assert.equal(JSON.parse(calls[2].init.body).image_urls.length, 2);
  assert.equal((await provider.read(remoteId)).url, asset);
  assert.equal((await provider.download(remoteId, asset)).meshCount, 1);
  assert.equal(calls.at(-1).init.headers, undefined);
  await assert.rejects(provider.download(remoteId, "https://example.invalid/tasks/" + remoteId));
  await assert.rejects(provider.download(id(13), asset));
  assert.equal(calls.length, 5);
});

test("durable reservation is exclusive, owner-bound, and does not replay ambiguous jobs", async () => {
  const root = await mkdtemp(join(tmpdir(), "memora-generation-test-"));
  try {
    assert.equal(await shapeSubmissionBlock(root, "owner", id(1), 4), undefined);
    await assert.rejects(readFile(join(root, "jobs.json")), { code: "ENOENT" });
    const [first, duplicate] = await Promise.all(Array.from({ length: 2 }, () => reserveShapeJob(root, "owner", id(1), id(2), 4)));
    assert.equal([first, duplicate].filter(item => item.job).length, 1);
    assert.equal([first, duplicate].filter(item => item.existing).length, 1);
    const existing = await findShapeJob(root, "owner", id(1), id(2));
    const queued = await updateShapeJob(root, existing, { phase: "queued", taskId: remoteId });
    assert.match(await shapeSubmissionBlock(root, "owner", id(1), 4), /earlier generation/);
    assert.equal(await shapeSubmissionBlock(root, "other", id(1), 4), "Unavailable.");
    assert.equal((await findShapeJob(root, "owner", id(1), id(2))).taskId, remoteId);
    assert.equal(await findShapeJob(root, "other", id(1), id(2)), undefined);
    assert.ok((await reserveShapeJob(root, "other", id(1), id(5), 4)).error);
    await persistShapeAsset(root, id(2), bytes);
    await persistShapeAsset(root, id(2), bytes);
    await assert.rejects(persistShapeAsset(root, id(2), bytes.slice(0, 20)), /different bytes/);
    assert.deepEqual(new Uint8Array(await readFile(shapeAssetPath(root, id(2)))), bytes);
    await updateShapeJob(root, queued, { phase: "failed" });
    const two = await reserveShapeJob(root, "owner", id(1), id(3), 4);
    await updateShapeJob(root, two.job, { phase: "failed" });
    const three = await reserveShapeJob(root, "owner", id(1), id(4), 4);
    await updateShapeJob(root, three.job, { phase: "uncertain" });
    assert.match(await shapeSubmissionBlock(root, "owner", id(1), 4), /all three/);
    assert.ok((await reserveShapeJob(root, "owner", id(1), id(5), 4)).error);
    assert.ok((await reserveShapeJob(root, "owner", id(7), id(6), 4)).error);
    assert.ok((await reserveShapeJob(root, "owner", id(1), id(4), 4)).existing);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("credit preflight uses a read-only provider request and requires enough for the configured model", async () => {
  const calls = [];
  const fetcher = async (request, init) => {
    calls.push({ path: new URL(request).pathname, method: init.method, body: init.body });
    return Response.json({ balance: 7 });
  };
  assert.equal(await createMeshyProvider("fixture", "meshy-7.5", fetcher).hasCredits(), false);
  assert.equal(await createMeshyProvider("fixture", "meshy-6-lite", fetcher).hasCredits(), true);
  assert.deepEqual(calls, Array.from({ length: 2 }, () => ({ path: "/openapi/v2/balance", method: "GET", body: undefined })));
  await assert.rejects(createMeshyProvider("fixture", "meshy-7.5", async () =>
    Response.json({ error: "Unauthorized" }, { status: 401 })).hasCredits(), { status: 401 });
});

test("GLB inspection rejects corrupted vertices and triangle indices", () => {
  const invalid = bytes.slice();
  const view = new DataView(invalid.buffer);
  const jsonLength = view.getUint32(12, true);
  const manifest = JSON.parse(new TextDecoder().decode(invalid.subarray(20, 20 + jsonLength)));
  const primitive = manifest.meshes[0].primitives[0];
  const position = manifest.accessors[primitive.attributes.POSITION];
  const early = 28 + jsonLength + (manifest.bufferViews[position.bufferView].byteOffset ?? 0) + (position.byteOffset ?? 0);
  const old = view.getFloat32(early,true);
  view.setFloat32(early, NaN, true);
  assert.throws(() => inspectStudioGlb(invalid), /vertex coordinates/);
  view.setFloat32(early, old, true);
  const index = manifest.accessors[primitive.indices];
  const offset = 28 + jsonLength + (manifest.bufferViews[index.bufferView].byteOffset ?? 0) + (index.byteOffset ?? 0);
  if(index.componentType===5123)view.setUint16(offset,65535,true);
  else view.setUint32(offset,0xffffffff,true);
  assert.throws(() => inspectStudioGlb(invalid), /triangle index/);
});

test("attempt input fingerprints prevent same-ID conflicts without making old records unreadable", async () => {
  const root = await mkdtemp(join(tmpdir(), "memora-generation-input-test-"));
  try {
    const a = "a".repeat(64);
    assert.ok((await reserveShapeJob(root, "owner", id(1), id(2), 3, false, a)).job);
    assert.ok((await reserveShapeJob(root, "owner", id(1), id(2), 3, false, a)).existing);
    assert.match((await reserveShapeJob(root, "owner", id(1), id(2), 3, false, "b".repeat(64))).error, /different reviewed/);
    assert.equal((await findShapeJob(root, "owner", id(1), id(2))).inputFingerprint, a);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("preview rejects corrupt GLB and production cannot opt into demo generation", () => {
  const corrupt = bytes.slice();
  corrupt[0] = 0;
  assert.throws(() => inspectStudioGlb(corrupt), /header/);
  assert.equal(studioGenerationMode({ NODE_ENV: "production", STUDIO_GENERATION_MODE: "meshy" }), "disabled");
  assert.equal(studioGenerationMode({ NODE_ENV: "development" }), "fixture");
  assert.equal(meshyDemoConfig({ STUDIO_GENERATION_DATA_DIR: "public/qa", STUDIO_MESHY_ACCOUNT_IDS: "fixture", STUDIO_MESHY_JOB_BUDGET: "3" }).canSubmit, false);
});

test("missing receipts can close without allocating a provider job, and quota errors are typed", async () => {
  const root = await mkdtemp(join(tmpdir(), "memora-generation-close-test-"));
  try {
    const closed = await reserveShapeJob(root, "owner", id(1), id(2), 1, true);
    assert.equal(closed.job.phase, "cancelled");
    assert.equal((await reserveShapeJob(root, "owner", id(1), id(2), 1)).existing.phase, "cancelled");
    assert.ok((await reserveShapeJob(root, "owner", id(1), id(3), 1)).job);
    const provider = createMeshyProvider("test-only-key", "meshy-7.5", async () => Response.json({}, { status: 402 }));
    await assert.rejects(provider.submit("A tapered band with a sculptural outline.", []), { status: 402 });
    const timedOut = createMeshyProvider("test-only-key", "meshy-7.5", async () => { throw new DOMException("Timed out", "TimeoutError"); });
    await assert.rejects(timedOut.submit("A tapered band with a sculptural outline.", []), { name: "TimeoutError" });
  } finally { await rm(root, { recursive: true, force: true }); }
});

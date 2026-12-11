import assert from "node:assert/strict";
import test from "node:test";
import { BufferGeometry, DataTexture, Float32BufferAttribute, Group, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, NoColorSpace, Texture } from "three";
import { inspectStudioEngraving } from "../components/3d/studio-engraving.ts";
import { bindStudioRelief, engravingDepthUv, engravingReliefPixels, engravingReliefTexture } from "../components/3d/studio-engraving-relief.ts";
import { createStudioEngravingPreview } from "../components/3d/studio-engraving-preview.ts";
import { parseStudioEngravingStyles, studioEngravingStyle, studioSampleUrl } from "./catalog/studio-engraving.ts";

test("Studio uses the API default and explicitly mapped CDN samples for each package", () => {
  const examples = parseStudioEngravingStyles("soundwave", { defaultCode: "HAIRLINE", options: [
    { code: "CLASSIC", name: "Classic" }, { code: "HAIRLINE", name: "Hairline" }, { code: "UNKNOWN", name: "Unknown style" },
  ] });
  assert.deepEqual(examples.options.map(({ code }) => code), ["CLASSIC", "HAIRLINE"]);
  assert.equal(studioEngravingStyle(examples, "UNKNOWN").code, "HAIRLINE");
  assert.equal(studioEngravingStyle(examples, "CLASSIC").code, "CLASSIC");
  assert.equal(studioSampleUrl("fingerprint", "HEART"), "https://cdn.memora.style/samples/personalization/fingerprint/heart.svg");
  assert.equal(studioSampleUrl("fingerprint", "CLASSIC"), undefined);
  assert.equal(studioSampleUrl("soundwave", "https://example.test/classic.svg"), undefined);
  assert.equal(parseStudioEngravingStyles("fingerprint", { defaultCode: "CIRCLE", options: [{ code: "NATURAL", name: "Natural" }] }), undefined);
});

test("3D engraving placement requires the matching published mesh, UVs and package", () => {
  const root = new Group();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const mesh = new Mesh(geometry, new MeshStandardMaterial());
  const anchor = { nodeName: "Gallery engraving.01", surfaceType: "UNROLLED_ARC" };
  mesh.name = "Gallery_engraving01";
  const spec = {
    template_id: "TEST_RING", units: "mm", engrave_surface: { node: anchor.nodeName,
      uv: { name: "ENGRAVE_UV", gltf_attribute: "TEXCOORD_0", mm_per_uv_unit: 10, uv_origin_mm: [-5, -3] } },
    packages: { SOUNDWAVE: { fixed: { center_uv: [0.5, 0.35], size_mm: [5, 2], rotation_deg: 0 } },
      FINGERPRINT: { default: { center_mm: [0, 1], size_mm: 4, rotation_deg: 0 } } },
  };
  mesh.userData = { name: anchor.nodeName, memora_engrave_json: spec };
  const legacy = mesh.clone();
  legacy.userData = { memora_role: "engrave_surface" };
  root.add(legacy);
  root.add(mesh);
  assert.equal(inspectStudioEngraving(root, "TEST_RING", "soundwave").reason, "MISSING_ENGRAVING_ANCHOR");
  assert.equal(inspectStudioEngraving(root, "TEST_RING", "soundwave", { ...anchor, nodeName: "missing" }).reason, "MISSING_ENGRAVING_SURFACE");
  assert.equal(inspectStudioEngraving(root, "TEST_RING", "soundwave", anchor).reason, "MISSING_UV");
  geometry.setAttribute("uv", new Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
  const wave = inspectStudioEngraving(root, "TEST_RING", "soundwave", anchor).surface;
  assert.equal(wave.mesh, mesh);
  assert.equal(wave.mmPerUvUnit, 10);
  assert.deepEqual(wave.uvOriginMm, [-5, -3]);
  assert.deepEqual(wave.center, [0.5, 0.65]);
  assert.deepEqual(wave.size, [0.5, 0.2]);
  mesh.userData.memora_engrave_json = JSON.stringify(spec);
  const fingerprint = inspectStudioEngraving(root, "TEST_RING", "fingerprint", { ...anchor, surfaceType: "PLANE" }).surface;
  assert.deepEqual(fingerprint.center, [0.5, 0.6]);
  assert.deepEqual(fingerprint.size, [0.4, 0.4]);
  assert.equal(inspectStudioEngraving(root, "OTHER_RING", "fingerprint", anchor).reason, "TEMPLATE_MISMATCH");
  mesh.userData.memora_engrave_json = { ...spec, engrave_surface: { ...spec.engrave_surface, node: "wrong node" } };
  assert.equal(inspectStudioEngraving(root, "TEST_RING", "soundwave", anchor).reason, "INVALID_PLACEMENT_METADATA");
  root.add(mesh.clone());
  assert.equal(inspectStudioEngraving(root, "TEST_RING", "soundwave", anchor).reason, "AMBIGUOUS_SURFACE");
});

test("the official SVG mask produces a recessed profile and follows GLTF UV row order", () => {
  const rgba = new Uint8ClampedArray(7 * 7 * 4).fill(255);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 0;
  rgba[(3 * 7 + 3) * 4 + 3] = 255;
  rgba[(3 * 7 + 4) * 4 + 3] = 128;
  const pixels = engravingReliefPixels(rgba, 7, 7);
  const pixel = (x, y) => Array.from(pixels.subarray((y * 7 + x) * 4, (y * 7 + x) * 4 + 4));
  assert.deepEqual(pixel(0, 0), [128, 128, 0, 255]);
  assert.equal(pixel(3, 3)[2], 255);
  assert.ok(pixel(4, 3)[2] > 0 && pixel(4, 3)[2] < 255);
  assert.ok(pixel(2, 3)[0] < 128 && pixel(4, 3)[0] > 128);
  assert.ok(pixel(3, 2)[1] < 128 && pixel(3, 4)[1] > 128);
  const texture = engravingReliefTexture(rgba, 7, 7);
  assert.equal(texture.colorSpace, NoColorSpace);
  assert.equal(texture.flipY, false);
  assert.equal(texture.generateMipmaps, true);
  assert.equal(texture.minFilter, LinearMipmapLinearFilter);
  assert.equal(engravingDepthUv(10, 4), 0.0035000000000000005);
  assert.ok(engravingDepthUv(10, 0.3) < engravingDepthUv(10, 4));
  texture.dispose();
});

test("engraving isolates one mesh and preserves authored maps, color updates and original material", () => {
  const original = new MeshPhysicalMaterial({ normalMap: new Texture(), roughnessMap: new Texture(), roughness: 0.24 });
  const a = new Mesh(new BufferGeometry(), original);
  const b = new Mesh(a.geometry, original);
  const binding = bindStudioRelief(a);
  const texture = new DataTexture(new Uint8Array(4), 1, 1);
  binding.apply(texture, 0.01);
  assert.notEqual(a.material, original);
  assert.equal(b.material, original);
  assert.equal(a.material.normalMap, original.normalMap);
  assert.equal(a.material.roughnessMap, original.roughnessMap);
  original.color.set("pink");
  assert.equal(a.material.color.getHex(), original.color.getHex());
  let disposed = 0;
  a.material.addEventListener("dispose", () => { disposed++; });
  a.material.onBeforeCompile({ uniforms: {}, vertexShader: "#include <common>\n#include <uv_vertex>",
    fragmentShader: "#include <common>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>" });
  binding.dispose();
  binding.dispose();
  assert.equal(a.material, original);
  assert.equal(disposed, 1);
});

test("style swaps retain the verified surface and release stale textures across ring switches and NONE", async () => {
  const mesh = new Mesh(new BufferGeometry(), new MeshStandardMaterial());
  const original = mesh.material;
  const reports = [];
  let invalidations = 0;
  const preview = createStudioEngravingPreview(mesh, () => { invalidations++; });
  function resource() {
    let disposal = 0;
    return { reason: undefined, texture: new DataTexture(new Uint8Array(4), 1, 1), depthUv: 0.01,
      dispose() { disposal++; this.texture.dispose(); }, disposals: () => disposal };
  }
  const first = resource(), stale = resource(), current = resource(), abandoned = resource();
  const report = (result) => reports.push(result);
  await preview.update(async () => first, report);
  const material = mesh.material;
  let finishStale;
  const superseded = preview.update(() => new Promise((resolve) => { finishStale = resolve; }), report);
  assert.equal(mesh.material, material);
  assert.equal(first.disposals(), 0);
  await preview.update(async () => current, report);
  finishStale(stale);
  await superseded;
  assert.equal(mesh.material, material);
  assert.equal(first.disposals(), 1);
  assert.equal(stale.disposals(), 1);
  assert.equal(current.disposals(), 0);
  await preview.update(async () => ({ reason: "ARTWORK_OUT_OF_BOUNDS" }), report);
  assert.deepEqual(reports.at(-1), { status: "unavailable", reason: "ARTWORK_OUT_OF_BOUNDS", retained: true });
  const pending = preview.update(async () => abandoned, report);
  preview.clear();
  await pending;
  assert.equal(mesh.material, original);
  assert.equal(current.disposals(), 1);
  assert.equal(abandoned.disposals(), 1);
  assert.equal(invalidations, 3);
});

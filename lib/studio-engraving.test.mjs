import assert from "node:assert/strict";
import test from "node:test";
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from "three";
import { bindStudioEngraving } from "../components/3d/studio-engraving.ts";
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
  mesh.name = "ENGRAVE_SURFACE";
  mesh.userData = { memora_role: "engrave_surface", memora_uv_map: "ENGRAVE_UV", memora_engrave_json: JSON.stringify({
    template_id: "TEST_RING", units: "mm", engrave_surface: { node: mesh.name,
      uv: { name: "ENGRAVE_UV", gltf_attribute: "TEXCOORD_0", mm_per_uv_unit: 10, uv_origin_mm: [-5, -3] } },
    packages: { SOUNDWAVE: { fixed: { center_uv: [0.5, 0.35], size_mm: [5, 2], rotation_deg: 0 } },
      FINGERPRINT: { default: { center_mm: [0, 1], size_mm: 4, rotation_deg: 0 } } },
  }) };
  root.add(mesh);
  assert.equal(bindStudioEngraving(root, "TEST_RING", "soundwave"), undefined);
  geometry.setAttribute("uv", new Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
  const wave = bindStudioEngraving(root, "TEST_RING", "soundwave");
  assert.equal(wave.mesh, mesh);
  assert.deepEqual(wave.center, [0.5, 0.65]);
  assert.deepEqual(wave.size, [0.5, 0.2]);
  const fingerprint = bindStudioEngraving(root, "TEST_RING", "fingerprint");
  assert.deepEqual(fingerprint.center, [0.5, 0.6]);
  assert.deepEqual(fingerprint.size, [0.4, 0.4]);
  assert.equal(bindStudioEngraving(root, "OTHER_RING", "fingerprint"), undefined);
  root.add(mesh.clone());
  assert.equal(bindStudioEngraving(root, "TEST_RING", "soundwave"), undefined);
});

import { readFile, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { parseArgs } from "node:util";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fitEngravingFootprint, inspectStudioEngraving } from "../components/3d/studio-engraving.ts";
import { bindStudioGemstoneSlots, showStudioGemstone } from "../components/3d/studio-gemstone-model.ts";

const { values } = parseArgs({ options: { origin: { type: "string", default: "http://localhost:5176" },
  json: { type: "string" }, "glb-dir": { type: "string" }, fixture: { type: "string" } } });
const origin = new URL(values.origin).origin;
const rows = [];
const unsupported = /UNSUPPORTED/;
const missing = /MISSING|EMPTY/;
function record(fields, reason, status = "compatible") {
  rows.push({ ...fields, status: reason ? (unsupported.test(reason) ? "unsupported convention" : missing.test(reason) ? "missing metadata" : "invalid asset") : status, reason });
}
async function read(url) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP_${response.status}`);
  return response;
}
const catalog = (query) => read(`${origin}/api/catalog/studio?${new URLSearchParams(query)}`).then((r) => r.json());

async function audit(ring) {
  const identity = { templateId: ring.templateId, template: ring.templateCode, mappingVersion: ring.mappingVersion };
  if (!ring.modelUrl && !ring.file) return record(identity, "MISSING_MODEL");
  const url = ring.modelUrl ? new URL(ring.modelUrl) : undefined;
  const asset = url?.pathname;
  const local = ring.file ?? (values["glb-dir"] && asset ? resolve(values["glb-dir"], basename(asset)) : undefined);
  let bytes;
  try {
    if (local) bytes = await readFile(local);
    else if (url?.origin === "https://cdn.memora.style" && url.pathname.startsWith("/models/") && !url.username && !url.password) {
      bytes = Buffer.from(await (await read(url)).arrayBuffer());
    } else return record({ ...identity, asset }, "UNSUPPORTED_MODEL_ORIGIN");
  } catch { rows.push({ ...identity, asset, status: "network failure", reason: "MODEL_UNAVAILABLE" }); return; }
  let scene;
  try {
    const meta = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
    if (meta.buffers?.some(({ uri }) => uri) || meta.images?.some(({ uri }) => uri)) return record({ ...identity, asset }, "UNSUPPORTED_EXTERNAL_GLB_RESOURCES");
    ({ scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ""));
  } catch { return record({ ...identity, asset }, "GLB_NOT_PARSED"); }
  const fields = { ...identity, asset };
  const metadata = ring.gemstoneAnchorMetadata;
  if (!metadata || metadata.state === "missing") record(fields, "MISSING_ANCHOR_METADATA");
  if (metadata?.state === "invalid" || metadata?.state === "partial") record({ ...fields, issues: metadata.issues }, "INVALID_ANCHOR_METADATA");
  const bound = bindStudioGemstoneSlots(scene, metadata);
  for (const { slotNumber, nodeName } of metadata?.anchors ?? []) {
    const slot = bound.slots.get(slotNumber);
    const options = [...ring.standardStones ?? [], ...ring.certifiedOptions ?? []].filter((item) => item.slotNumber === slotNumber);
    const parents = [];
    for (let node = slot?.anchor; node; node = node.parent) parents.push({ name: node.name, visible: node.visible });
    const details = { ...fields, slotNumber, nodeName, parents, stone: slot?.stone.name, settings: slot?.settings.map(({ name }) => name),
      material: slot?.stone.material.type, base: slot?.anchor.userData.memora_base_diameter_mm ?? slot?.anchor.userData.memora_gem_diameter_mm,
      allowed: slot?.anchor.userData.memora_allowed_diameters_mm };
    if (!slot || !options.length) record(details, bound.failures.get(slotNumber) ?? "MISSING_APPEARANCE");
    for (const option of options) {
      const result = showStudioGemstone(bound, option, (metadata?.anchors.length ?? 0) > 1);
      record({ ...details, option: option.optionId, shape: option.shape, color: option.color }, result.reason,
        result.status === "scaled" ? "scaled preview" : "compatible");
      result.clear?.();
    }
  }
  for (const code of (ring.packages ?? []).filter((pkg) => pkg === "FINGERPRINT" || pkg === "SOUNDWAVE")) {
    const kind = code.toLowerCase();
    const { surface, reason } = inspectStudioEngraving(scene, ring.templateCode, kind);
    if (!surface) { record({ ...fields, package: code }, reason); continue; }
    try {
      const samples = ring.samples?.[kind] ?? await read(`${origin}/api/engraving-examples/${kind}?view=styles`).then((r) => r.json()).then((list) => Promise.all(list.options.map(async ({ code }) => ({ code,
        ...await read(`${origin}/api/engraving-examples/${kind}?sample=${encodeURIComponent(code)}`).then((r) => r.json()) }))));
      for (const sample of samples) {
        const box = sample.sampleSvg?.match(/viewBox="([^"]+)"/)?.[1].split(/[\s,]+/).map(Number);
        const fit = box && fitEngravingFootprint(surface, box[2] / box[3]);
        record({ ...fields, package: code, sample: sample.code, node: surface.mesh.name, center: surface.center, rotation: surface.rotation,
          size: surface.size, footprint: fit, uvCoverage: "checked by the browser rasterizer" }, fit ? undefined : "ARTWORK_OUT_OF_BOUNDS");
      }
    } catch { rows.push({ ...fields, package: code, status: "network failure", reason: "SAMPLE_UNAVAILABLE" }); }
  }
}

if (values.fixture) {
  for (const ring of JSON.parse(await readFile(values.fixture, "utf8"))) await audit(ring);
} else {
  try {
    const list = await catalog({});
    if (list.partial || !list.collections.length) rows.push({ status: "network failure", reason: "CATALOG_INCOMPLETE" });
    const templates = new Set(list.collections.flatMap(({ pieces }) => pieces.map(({ id }) => id)));
    for (const id of templates) {
      try { await audit(await catalog({ ring: id })); }
      catch { rows.push({ templateId: id, status: "network failure", reason: "TEMPLATE_UNAVAILABLE" }); }
    }
  } catch { rows.push({ status: "network failure", reason: "CATALOG_UNAVAILABLE" }); }
}
const summary = Object.fromEntries([...new Set(rows.map(({ status }) => status))].map((status) => [status, rows.filter((row) => row.status === status).length]));
console.table(summary);
console.table(rows.filter(({ reason }) => reason).slice(0, 24).map(({ template, slotNumber, sample, status, reason }) => ({ template, slotNumber, sample, status, reason })));
if (values.json) await writeFile(values.json, JSON.stringify({ summary, rows }, null, 2));
if (summary["network failure"]) process.exitCode = 2;
else if (summary["invalid asset"]) process.exitCode = 1;

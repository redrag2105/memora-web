import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { readPublishedCollectionPieces, readPublishedCollectionPieceMaterial } from "../../lib/catalog/published-collection.ts";
import { listPublicCatalogMaterials, publicRingGallery, readPublicRingModel, readPublicRingSpecifications,
  readPublicRingVariants } from "../../lib/catalog/public-catalog.ts";
import { showroomCampaign } from "../../lib/catalog/showroom-campaign.ts";

const output = resolve("public/showcase/cabinet");
const evidence = resolve("coverage/renaissance/collection");
await Promise.all([mkdir(output, { recursive: true }), mkdir(evidence, { recursive: true })]);
const requests = new Map();
const gateway = "https://api.memora.style/api/v1";
const origin = "http://memora-cabinet-render.test";
const angles = [[.51, -.46, -.20], [.53, .48, .11], [.70, -.43, .23]];
const finishes = { YG18K: "#edc66f", WG18K: "#d7dde3", RG18K: "#e4a28b" };

function read(path) {
  if (!requests.has(path)) requests.set(path, fetch(gateway + path, {
    signal: AbortSignal.timeout(12_000), redirect: "error",
  }).then(async (response) => {
    assert(response.ok, path + " returned " + response.status);
    return response.json();
  }));
  return requests.get(path);
}

const browser = await chromium.launch({
  channel: process.env.RENAISSANCE_BROWSER || "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const proofs = [];
const images = [];
const gallery = [];
try {
  for (const [index, piece] of showroomCampaign.entries()) {
    const collection = await readPublishedCollectionPieces(piece.chapter, read);
    assert.equal(collection.state, "ready");
    const ring = collection.matches.find(({ id, templateCode }) => id === piece.templateId && templateCode === piece.templateCode);
    assert(ring, piece.name + " membership");
    const [membership, asset, specs] = await Promise.all([
      readPublishedCollectionPieceMaterial(piece.chapter, ring, read, { variantId: piece.variantId, materialCode: piece.material }),
      readPublicRingModel(ring, read, piece.assetKey),
      readPublicRingSpecifications(ring.id, read, piece.material, { includeRequiredGemstones: true }),
    ]);
    assert.equal(membership.state, "ready");
    assert.equal(asset?.mappingVersion, piece.mappingVersion);
    const file = piece.slug + ".webp";
    const { glb, stones, poster } = await makePoster(asset, specs, piece.metal, angles[index], file);
    const thumb = await sharp(poster.data).resize(320, 260, { fit: "contain", background: "#00000000" }).png().toBuffer();
    images.push({ input: thumb, left: 32 + index * 350, top: 24 });
    proofs.push({
      chapter: piece.chapter, collectionCode: piece.name.toUpperCase(), templateCode: ring.templateCode, templateId: ring.id,
      name: ring.name, variantId: piece.variantId, material: membership.material.materialCode, assetKey: piece.assetKey,
      mappingVersion: asset.mappingVersion, glbSha256: createHash("sha256").update(glb).digest("hex"), authoredStones: stones,
      image: file, dimensions: [poster.info.width, poster.info.height], bytes: poster.info.size,
      checkedDesigns: collection.matches.length, uncheckedCount: collection.uncheckedCount,
    });
    console.log(piece.name, ring.templateCode, membership.material.materialCode, poster.info.size);

    const { data } = await read("/catalog/collections/" + piece.name.toUpperCase());
    const materials = await listPublicCatalogMaterials(read);
    for (const candidate of collection.matches) {
      if (candidate.id === ring.id || publicRingGallery(candidate).length || candidate.templateCode === "SIGNET_001_FP") continue;
      const member = data.templates.find(({ templateId }) => templateId === candidate.id);
      assert(member, candidate.templateCode + " membership");
      const variants = await readPublicRingVariants(candidate.id, read);
      const variant = variants.filter(({ id }) => member.variantIds.includes(id)).sort((a, b) => a.id.localeCompare(b.id))[0];
      const material = materials.find(({ id }) => id === variant?.materialId);
      const color = material && finishes[material.materialCode];
      if (!variant || !material || !color) continue;
      const assetKey = `models/${candidate.templateCode}.glb`;
      const [model, candidateSpecs] = await Promise.all([
        readPublicRingModel(candidate, read, assetKey),
        readPublicRingSpecifications(candidate.id, read, material.materialCode, { includeRequiredGemstones: true }),
      ]);
      if (!model?.mappingVersion) continue;
      const image = `${piece.slug}-${candidate.templateCode.toLowerCase()}.webp`;
      try {
        await makePoster(model, candidateSpecs, color, angles[index], image);
        gallery.push({ chapter: piece.chapter, templateId: candidate.id, templateCode: candidate.templateCode,
          variantId: variant.id, material: material.materialCode, assetKey, mappingVersion: model.mappingVersion, image });
      } catch (error) {
        console.log("Poster skipped", piece.chapter, candidate.templateCode, error.message);
      }
    }
  }
} finally {
  await browser.close();
}
const labels = Buffer.from(`<svg width="1104" height="320" xmlns="http://www.w3.org/2000/svg">
  <g fill="#142b40" font-family="Arial" font-size="16" text-anchor="middle">
  ${proofs.map((piece, index) => `<text x="${192 + index * 350}" y="302">${piece.collectionCode} · ${piece.templateCode} · ${piece.material}</text>`).join("")}
  </g></svg>`);
await Promise.all([
  sharp({ create: { width: 1104, height: 320, channels: 3, background: "#f0efeb" } })
    .composite([...images, { input: labels }]).png().toFile(join(evidence, "representatives.png")),
  writeFile(join(evidence, "live-models.json"), JSON.stringify(proofs, null, 2)),
  writeFile(resolve("lib/catalog/cabinet-gallery-renders.json"), JSON.stringify(gallery, null, 2) + "\n"),
]);

async function makePoster(asset, specs, color, angle, file) {
  const response = await fetch(asset.modelUrl, { signal: AbortSignal.timeout(15_000), redirect: "error" });
  assert(response.ok, "Authorized GLB fetch failed");
  const glb = Buffer.from(await response.arrayBuffer());
  const manifest = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
  assert(!manifest.buffers.some(({ uri }) => uri) && !manifest.images?.length, "Expected a self-contained untextured GLB");
  const stones = manifest.meshes.filter(({ name }) => /^GEMSTONE_/.test(name)).length;
  assert.equal(stones, specs.slots.filter(({ slotNumber }) => specs.standardStones
    .some((option) => option.slotNumber === slotNumber && option.name.includes("Diamond Round"))).length,
  "The authored stone layout does not match the catalog preview options");
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  let image;
  try {
    await page.route(origin + "/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/ring.glb") return route.fulfill({ contentType: "model/gltf-binary", body: glb });
      if (path.startsWith("/three/")) return route.fulfill({
        contentType: "application/javascript", path: join(process.cwd(), "node_modules", path.slice(1)),
      });
      if (path !== "/") return route.abort();
      return route.fulfill({ contentType: "text/html", body: `
        <script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>
        <script type="module">
          import * as T from "three";
          import { GLTFLoader } from "/three/examples/jsm/loaders/GLTFLoader.js";
          import { RoomEnvironment } from "/three/examples/jsm/environments/RoomEnvironment.js";
          const { scene } = await new GLTFLoader().loadAsync("/ring.glb");
          window.poster = (${render.toString()})(T, RoomEnvironment, scene, ${JSON.stringify(color)}, ${JSON.stringify(angle)});
        </script>` });
    });
    await page.goto(origin);
    const result = await (await page.waitForFunction(() => window.poster)).jsonValue();
    image = Buffer.from(result.png.split(",")[1], "base64");
  } finally {
    await page.close();
  }
  const poster = await sharp(image).trim({ background: "#00000000", threshold: 5 })
    .extend({ top: 12, right: 12, bottom: 12, left: 12, background: "#00000000" })
    .webp({ quality: 88, effort: 5 }).toBuffer({ resolveWithObject: true });
  await writeFile(join(output, file), poster.data);
  return { poster, glb, stones };
}

function render(T, RoomEnvironment, scene, color, angle) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(800, 800);
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const stage = new T.Scene();
  const panel = (width, height, position, color, intensity) => {
    const reflector = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(intensity), toneMapped: false,
    }));
    reflector.position.set(...position);
    reflector.lookAt(0, 0, 0);
    room.add(reflector);
  };
  panel(5.1, 3.5, [-3.6, 3.4, 4], 0xffe8d0, 3);
  panel(1.25, 4.1, [3.9, 2.1, .4], 0xe5eeff, 2.5);
  panel(3.25, 4.8, [.95, 1.75, 4.8], 0x151721, .16);
  const environment = pmrem.fromScene(room, .04);
  stage.environment = environment.texture;
  stage.environmentIntensity = .8;
  const ring = new T.Group();
  ring.add(scene);
  const source = new T.Box3().setFromObject(scene, true);
  scene.position.sub(source.getCenter(new T.Vector3()));
  const size = source.getSize(new T.Vector3());
  ring.scale.setScalar(2.7 / Math.max(size.x, size.y, size.z));
  ring.rotation.set(...angle);
  scene.traverse((node) => {
    if (!node.isMesh || /gem|stone|diamond/i.test(node.name)) return;
    for (const material of [node.material].flat()) {
      if (!material.isMeshStandardMaterial) continue;
      material.color.set(color);
      material.metalness = .97;
      material.roughness = .20;
      material.side = T.DoubleSide;
    }
  });
  stage.add(ring);
  const key = new T.DirectionalLight(0xfff0e2, 1.65);
  key.position.set(-3.7, 5.8, 3.1);
  stage.add(key);
  const camera = new T.OrthographicCamera(-1.65, 1.65, 1.65, -1.65, .1, 30);
  camera.position.set(2.8, 1.3, 6.9);
  camera.lookAt(new T.Box3().setFromObject(ring, true).getCenter(new T.Vector3()));
  renderer.render(stage, camera);
  const png = renderer.domElement.toDataURL("image/png");
  room.dispose();
  environment.dispose();
  pmrem.dispose();
  renderer.dispose();
  return { png };
}

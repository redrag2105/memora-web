import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { showroomCampaign } from "../../lib/catalog/showroom-campaign.ts";
import { readPublicRingModel, readPublicRingSpecifications } from "../../lib/catalog/public-catalog.ts";
import { readPublishedCollectionPieceMaterial, readPublishedCollectionPieces } from "../../lib/catalog/published-collection.ts";

const output = resolve(process.argv[2] ?? "public/showcase/gallery");
await mkdir(output, { recursive: true });
const pending = new Map();
function read(path) {
  if (!pending.has(path)) {
    pending.set(path, fetch("https://api.memora.style/api/v1" + path, { signal: AbortSignal.timeout(8000) })
      .then((response) => {
        if (!response.ok) throw new Error("Public catalog response " + response.status);
        return response.json();
      }));
  }
  return pending.get(path);
}
const browser = await chromium.launch({
  channel: process.env.RENAISSANCE_BROWSER || "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const report = [];
const studio = "http://showroom-render.test";
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1500 } });
  for (const piece of showroomCampaign) {
    const catalog = await readPublishedCollectionPieces(piece.chapter, read);
    assert.equal(catalog.state, "ready");
    const ring = catalog.matches.find(({ id, templateCode }) => id === piece.templateId && templateCode === piece.templateCode);
    assert(ring, piece.name + " membership");
    const [selection, asset, specifications] = await Promise.all([
      readPublishedCollectionPieceMaterial(piece.chapter, ring, read, { variantId: piece.variantId, materialCode: piece.material }),
      readPublicRingModel(ring, read, piece.assetKey),
      readPublicRingSpecifications(ring.id, read, piece.material, { includeRequiredGemstones: true }),
    ]);
    assert(selection.state === "ready" && asset, piece.name + " variant and GLB");
    assert.equal(asset.mappingVersion, piece.mappingVersion);
    const response = await fetch(asset.modelUrl, { redirect: "error", signal: AbortSignal.timeout(15000) });
    assert(response.ok);
    const bytes = Buffer.from(await response.arrayBuffer());
    const manifest = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
    assert(!manifest.buffers.some(({ uri }) => uri) && !manifest.images?.length, "Self-contained untextured GLB required");
    const stones = manifest.meshes.filter(({ name }) => /^GEMSTONE_/.test(name)).length;
    assert.equal(stones, specifications.slots.filter(({ slotNumber }) => specifications.standardStones
      .some((option) => option.slotNumber === slotNumber && option.name.includes("Diamond Round"))).length);
    await page.unrouteAll();
    await page.route(studio + "/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/") return route.fulfill({ contentType: "text/html", body: `
        <style>html,body{margin:0;overflow:hidden}canvas{display:block}</style>
        <script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>
        <script type="module">
        import * as T from "three";
        import {GLTFLoader} from "/three/examples/jsm/loaders/GLTFLoader.js";
        import {RoomEnvironment} from "/three/examples/jsm/environments/RoomEnvironment.js";
        const { scene } = await new GLTFLoader().loadAsync("/ring.glb");
        const ring = new T.Group();
        ring.add(scene);
        window.renderShowroom = ${render.toString()};
        window.showroomStage = { T, ring, scene, RoomEnvironment, piece: ${JSON.stringify(piece)} };
        </script>` });
      if (path === "/ring.glb") return route.fulfill({ contentType: "model/gltf-binary", body: bytes });
      if (path.startsWith("/three/") && !path.includes("..")) {
        return route.fulfill({ contentType: "application/javascript", path: join(process.cwd(), "node_modules", path.slice(1)) });
      }
      return route.abort();
    });
    await page.goto(studio);
    await page.waitForFunction(() => window.showroomStage);
    const views = [
      { name: "overview", width: piece.slug === "aurelia" ? 1440 : 1320, height: piece.slug === "aurelia" ? 1220 : 750 },
      { name: "mobile", width: 850, height: piece.slug === "aurelia" ? 1120 : 710 },
      { name: "detail", width: 1024, height: piece.slug === "aurelia" ? 960 : 670 },
    ];
    const files = [];
    for (const view of views) {
      const result = await page.evaluate(async (view) => window.renderShowroom(window.showroomStage, view), view);
      const file = piece.slug + "-" + view.name + ".webp";
      const image = await page.locator("canvas").screenshot();
      const info = await sharp(image).webp({ quality: view.name === "detail" ? 82 : 84, effort: 5 }).toFile(join(output, file));
      files.push({ file, width: info.width, height: info.height, bytes: info.size, ...result });
      console.log(file, info.width, info.height, info.size);
    }
    report.push({ ...piece, packages: specifications.packages, authoredRoundStones: stones,
      mappingVersion: asset.mappingVersion, sha256: createHash("sha256").update(bytes).digest("hex"),
      meshNames: manifest.meshes.map(({ name }) => name), files });
  }
} finally {
  await browser.close();
}
if (process.argv[3]) await writeFile(resolve(process.argv[3]), JSON.stringify(report, null, 2));

function render({ T, ring, scene, RoomEnvironment, piece }, view) {
  const looks = {
    aurelia: { wall: 0xe8ddd0, floor: 0xd8c7b1, block: 0xe7dbcb, side: 0xb19b83, key: 0xffedda, angle: [.48, -.48, -.20], camera: [3.15, 2.72, 6.9] },
    nocturne: { wall: 0x182d42, floor: 0x1b3044, block: 0x394f63, side: 0x0e2135, key: 0xcee7ff, angle: [.55, .47, .13], camera: [2.7, 2.18, 6.8] },
    roseraie: { wall: 0xe5cec4, floor: 0xd1afa1, block: 0xe5cfc3, side: 0xb78b7f, key: 0xffe8dd, angle: [.69, -.52, .29], camera: [2.55, 2.5, 6.9] },
  };
  const look = looks[piece.slug];
  const previous = document.querySelector("canvas");
  previous?.remove();
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(view.width, view.height);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  document.body.append(renderer.domElement);
  const stage = new T.Scene();
  stage.background = new T.Color(look.wall);
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .04);
  stage.environment = environment.texture;
  stage.environmentIntensity = .8;
  room.dispose();
  stage.add(ring);
  const bounds = new T.Box3();
  scene.position.set(0, 0, 0);
  ring.position.set(0, 0, 0);
  ring.rotation.set(0, 0, 0);
  ring.scale.setScalar(1);
  scene.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    for (const material of [node.material].flat()) {
      if (!material.isMeshStandardMaterial || /gem|stone|diamond/i.test(node.name)) continue;
      material.color.set(piece.metal);
      material.metalness = .96;
      material.roughness = .19;
      material.side = T.DoubleSide;
    }
  });
  bounds.setFromObject(ring, true);
  scene.position.sub(bounds.getCenter(new T.Vector3()));
  const dim = bounds.getSize(new T.Vector3());
  ring.scale.setScalar(2.65 / Math.max(dim.x, dim.y, dim.z));
  ring.rotation.set(...look.angle);
  bounds.setFromObject(ring, true);
  ring.position.y = .60 - bounds.min.y;
  const ground = (w, h, d, x, y, z, color) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color, roughness: .87, envMapIntensity: .30 }));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    stage.add(mesh);
    return mesh;
  };
  ground(32, .16, 28, 0, -.08, 0, look.floor);
  if (piece.slug === "roseraie") {
    const plinth = new T.Mesh(new T.CylinderGeometry(1.49, 1.57, .6, 64), new T.MeshStandardMaterial({ color: look.block, roughness: .86 }));
    plinth.position.y = .30;
    plinth.receiveShadow = plinth.castShadow = true;
    stage.add(plinth);
    ground(5, 9, .55, -3.25, 3.1, -3, look.side).rotation.y = -.25;
  } else {
    const width = piece.slug === "nocturne" ? 4.45 : 3.22;
    ground(width, .6, 2.75, -.07, .3, -.07, look.block);
  }
  ground(18, 14, .28, -6, 4, -4.4, look.wall);
  const pillar = ground(2.4, 12, 2.55, 3.5, 5.5, -3.9, look.side);
  pillar.rotation.y = -.32;
  const backStep = ground(9, .26, 2.8, -4.8, .13, -3.5, look.side);
  if (piece.slug === "nocturne") backStep.rotation.y = -.34;
  const light = new T.DirectionalLight(look.key, 2.9);
  light.position.set(-3.7, 5.8, 3.1);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.camera.left = light.shadow.camera.bottom = -4;
  light.shadow.camera.right = light.shadow.camera.top = 4;
  light.shadow.normalBias = .025;
  stage.add(light, new T.HemisphereLight(0xdde9fa, 0x998674, .56));
  const rim = new T.DirectionalLight(0xe4edff, 1.8);
  rim.position.set(3, 3, -3);
  stage.add(rim);
  const aspect = view.width / view.height;
  const span = view.name === "detail" ? Math.max(1.92, 2.35 / aspect) : Math.max(3.84, 4.52 / aspect);
  const camera = new T.OrthographicCamera(-span * aspect / 2, span * aspect / 2, span / 2, -span / 2, .1, 70);
  const target = new T.Vector3(view.name === "detail" ? .27 : 0, view.name === "detail" ? 1.92 : 1.48, 0);
  camera.position.set(...look.camera).add(target);
  camera.lookAt(target);
  renderer.render(stage, camera);
  const details = { camera: look.camera, target: target.toArray(), span, modelDimensions: dim.toArray() };
  renderer.getContext().finish();
  // The screenshot can read the preserved pixels after these scene resources are released.
  environment.dispose();
  pmrem.dispose();
  renderer.dispose();
  return details;
}

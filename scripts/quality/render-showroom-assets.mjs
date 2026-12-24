import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { showroomCampaign } from "../../lib/catalog/showroom-campaign.ts";
import { readPublicRingModel, readPublicRingSpecifications } from "../../lib/catalog/public-catalog.ts";
import { readPublishedCollectionPieceMaterial, readPublishedCollectionPieces } from "../../lib/catalog/published-collection.ts";

const output = resolve(process.argv[2] ?? "public/showcase/gallery");
const collectionPodium = process.argv.includes("--collection-podium");
const collectionSalon = process.argv.includes("--collection-salon");
const podiumBytes = collectionPodium || collectionSalon ? await readFile(new URL("./assets/ring-podium.glb", import.meta.url)) : undefined;
await mkdir(output, { recursive: true });
const journeyOnly = process.argv.includes("--journey");
const studies = !podiumBytes && process.argv[4] && process.argv[4] !== "--journey" && resolve(process.argv[4]);
if (studies) await mkdir(studies, { recursive: true });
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
        const loader = new GLTFLoader();
        const [{ scene }, podium] = await Promise.all([
          loader.loadAsync("/ring.glb"),
          ${podiumBytes ? 'loader.loadAsync("/podium.glb").then(({ scene }) => scene)' : 'null'},
        ]);
        const ring = new T.Group();
        ring.add(scene);
        window.renderShowroom = ${render.toString()};
        window.showroomStage = { T, ring, scene, podium, RoomEnvironment, piece: ${JSON.stringify(piece)} };
        </script>` });
      if (path === "/ring.glb") return route.fulfill({ contentType: "model/gltf-binary", body: bytes });
      if (path === "/podium.glb" && podiumBytes) return route.fulfill({ contentType: "model/gltf-binary", body: podiumBytes });
      if (path.startsWith("/three/") && !path.includes("..")) {
        return route.fulfill({ contentType: "application/javascript", path: join(process.cwd(), "node_modules", path.slice(1)) });
      }
      return route.abort();
    });
    await page.goto(studio);
    await page.waitForFunction(() => window.showroomStage);
    const journey = { name: "journey", width: 1440, height: 800 };
    const overview = { name: "overview", width: piece.slug === "aurelia" ? 1440 : 1350, height: piece.slug === "aurelia" ? 1134 : 600 };
    const views = collectionSalon ? [{ name: "salon", width: 1050, height: 840 }]
      : collectionPodium ? [{ name: "cabinet", width: 900, height: 870 }, overview] : journeyOnly ? [journey] : [
      overview,
      { name: "mobile", width: 850, height: piece.slug === "aurelia" ? 1063 : 680 },
      { name: "detail", width: 1024, height: piece.slug === "aurelia" ? 960 : 670 },
      journey,
    ];
    const files = [];
    for (const view of views) {
      const result = await page.evaluate(async (view) => window.renderShowroom(window.showroomStage, view), view);
      const suffix = collectionSalon ? "salon" : collectionPodium
        ? (view.name === "cabinet" ? "podium" : "podium-exhibition")
        : { overview: "exhibition", mobile: "exhibition-mobile", detail: "detail", journey: "view" }[view.name];
      const file = piece.slug + "-" + suffix + ".webp";
      const image = await page.locator("canvas").screenshot({ omitBackground: view.name === "cabinet" || view.name === "salon" });
      const info = await sharp(image).webp({ quality: view.name === "detail" ? 82 : 84, effort: 5 }).toFile(join(output, file));
      files.push({ file, width: info.width, height: info.height, bytes: info.size, ...result });
      console.log(file, info.width, info.height, info.size);
    }
    if (studies) {
      for (const lighting of ["soft", "directional"]) {
        const view = { name: "overview", width: 720, height: piece.slug === "aurelia" ? 566 : 320, lighting };
        await page.evaluate((view) => window.renderShowroom(window.showroomStage, view), view);
        await page.locator("canvas").screenshot({ path: join(studies, piece.slug + "-" + lighting + ".png") });
      }
    }
    report.push({ ...piece, packages: specifications.packages, authoredRoundStones: stones,
      mappingVersion: asset.mappingVersion, sha256: createHash("sha256").update(bytes).digest("hex"),
      meshNames: manifest.meshes.map(({ name }) => name), files });
  }
} finally {
  await browser.close();
}
if (process.argv[3] && !process.argv[3].startsWith("--")) {
  await writeFile(resolve(process.argv[3]), JSON.stringify(report, null, 2));
}

function render({ T, ring, scene, podium, RoomEnvironment, piece }, view) {
  const looks = {
    aurelia: { wall: 0xddd1c0, floor: 0xbda68b, block: 0xd7c4ae, side: 0x947c63, key: 0xffe7ce, metal: 0xe6c58e, roughness: .21, angle: [.51, -.46, -.20], camera: [3.0, 2.56, 6.9], target: [0, 1.52, 0], span: 4.06 },
    nocturne: { wall: 0x122439, floor: 0x15283d, block: 0x30485e, side: 0x102136, key: 0xe3efff, metal: 0xc5d1df, roughness: .16, angle: [.53, .48, .11], camera: [3.2, 2.12, 6.8], target: [0, 1.62, 0], span: 3.64 },
    roseraie: { wall: 0xd8b5a6, floor: 0xb68679, block: 0xdbb8a9, side: 0x98665d, key: 0xffe6d8, metal: 0xe5aa94, roughness: .19, angle: [.70, -.43, .23], camera: [2.74, 2.0, 6.9], target: [0, 1.50, 0], span: 3.18 },
  };
  const look = looks[piece.slug];
  const salonColors = { aurelia: 0xe0ccb2, nocturne: 0x9fb4c3, roseraie: 0xdcb5a7 };
  const salon = view.name === "salon";
  const cutout = view.name === "cabinet" || salon;
  const previous = document.querySelector("canvas");
  previous?.remove();
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: cutout });
  renderer.setSize(view.width, view.height);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.00;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  document.body.append(renderer.domElement);
  const stage = new T.Scene();
  if (!cutout) stage.background = new T.Color(look.wall);
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const soft = view.lighting === "soft";
  const reflection = (width, height, position, color, intensity) => {
    const panel = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(intensity), toneMapped: false,
    }));
    panel.position.set(...position);
    panel.lookAt(0, 1.4, 0);
    room.add(panel);
  };
  // Broad key and slim edge reflections define the polished band through its turn.
  reflection(5.1, 3.5, [-3.6, 3.4, 4], look.key, soft ? 2.25 : 3.4);
  reflection(1.25, 4.1, [3.9, 2.1, .4], 0xe5eeff, soft ? 1.4 : 2.5);
  reflection(3.25, 4.8, [.95, 1.75, 4.8], 0x151721, .14);
  const environment = pmrem.fromScene(room, .04);
  stage.environment = environment.texture;
  stage.environmentIntensity = soft ? .64 : .76;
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
      material.color.set(look.metal);
      material.metalness = .98;
      material.roughness = look.roughness;
      material.side = T.DoubleSide;
    }
  });
  bounds.setFromObject(ring, true);
  scene.position.sub(bounds.getCenter(new T.Vector3()));
  const dim = bounds.getSize(new T.Vector3());
  ring.scale.setScalar(2.65 / Math.max(dim.x, dim.y, dim.z));
  ring.rotation.set(...look.angle);
  const seat = new T.Vector3(0, .6, 0);
  if (podium) {
    podium.scale.setScalar(1);
    const size = new T.Box3().setFromObject(podium, true).getSize(new T.Vector3());
    podium.scale.setScalar(3.32 / Math.max(size.x, size.z));
    podium.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = node.receiveShadow = true;
      if (salon) for (const material of [node.material].flat()) material.color?.set(salonColors[piece.slug]);
    });
    stage.add(podium);
    const anchor = podium.getObjectByName("RingAnchor");
    if (!anchor) throw new Error("The podium is missing RingAnchor");
    anchor.getWorldPosition(seat);
  }
  bounds.setFromObject(ring, true);
  ring.position.y = seat.y - bounds.min.y;
  ring.updateWorldMatrix(true, true);
  const contact = new T.Vector3();
  const vertex = new T.Vector3();
  let contactCount = 0;
  scene.traverse((node) => {
    if (!node.isMesh) return;
    const position = node.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
      if (vertex.y > seat.y + .04) continue;
      contact.add(vertex);
      contactCount++;
    }
  });
  const shadowMap = document.createElement("canvas");
  shadowMap.width = shadowMap.height = 96;
  const paint = shadowMap.getContext("2d");
  const falloff = paint.createRadialGradient(48, 48, 0, 48, 48, 48);
  falloff.addColorStop(0, "rgba(16, 13, 12, .35)");
  falloff.addColorStop(.52, "rgba(16, 13, 12, .14)");
  falloff.addColorStop(1, "rgba(16, 13, 12, 0)");
  paint.fillStyle = falloff;
  paint.fillRect(0, 0, 96, 96);
  const contactTexture = new T.CanvasTexture(shadowMap);
  const softContact = new T.Mesh(new T.PlaneGeometry(.68, .55), new T.MeshBasicMaterial({
    map: contactTexture, transparent: true, depthWrite: false,
  }));
  contact.divideScalar(Math.max(1, contactCount));
  if (podium) {
    ring.position.x += seat.x - contact.x;
    ring.position.z += seat.z - contact.z;
    contact.copy(seat);
  }
  softContact.position.set(contact.x, seat.y + .001, contact.z);
  softContact.rotation.x = -Math.PI / 2;
  stage.add(softContact);
  const ground = (w, h, d, x, y, z, color) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color, roughness: .87, envMapIntensity: .30 }));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    stage.add(mesh);
    return mesh;
  };
  if (cutout) {
    const floor = new T.Mesh(new T.PlaneGeometry(4.3, 3.8), new T.MeshBasicMaterial({
      map: contactTexture, opacity: .85, transparent: true, depthWrite: false,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(.15, -.001, .06);
    stage.add(floor);
  } else {
    ground(32, .16, 28, 0, -.08, 0, look.floor);
    if (!podium && piece.slug === "roseraie") {
      const plinth = new T.Mesh(new T.CylinderGeometry(1.49, 1.57, .6, 64), new T.MeshStandardMaterial({ color: look.block, roughness: .86 }));
      plinth.position.y = .30;
      plinth.receiveShadow = plinth.castShadow = true;
      stage.add(plinth);
    } else if (!podium) {
      const width = piece.slug === "nocturne" ? 4.45 : 3.22;
      ground(width, .6, 2.75, -.07, .3, -.07, look.block);
    }
    if (piece.slug === "roseraie") ground(5, 9, .55, -3.25, 3.1, -3, look.side).rotation.y = -.25;
    ground(18, 14, .28, -6, 4, -4.4, look.wall);
    const pillar = ground(2.4, 12, 2.55, 3.5, 5.5, -3.9, look.side);
    pillar.rotation.y = -.32;
    const backStep = ground(9, .26, 2.8, -4.8, .13, -3.5, look.side);
    if (piece.slug === "nocturne") backStep.rotation.y = -.34;
  }
  const light = new T.DirectionalLight(look.key, soft ? 1.65 : 2.35);
  light.position.set(-3.7, podium ? 7.8 : 5.8, 3.1);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.camera.left = light.shadow.camera.bottom = -4;
  light.shadow.camera.right = light.shadow.camera.top = 4;
  light.shadow.normalBias = .009;
  light.shadow.radius = 2;
  stage.add(light, new T.HemisphereLight(0xdde9fa, 0x8d7565, .52));
  const rim = new T.DirectionalLight(0xe4edff, 1.25);
  rim.position.set(3, 3, -3);
  stage.add(rim);
  const aspect = view.width / view.height;
  const framing = podium ? .24 : view.name === "journey" ? .26 : view.name === "mobile" ? .13 : 0;
  const span = salon ? 4.1 : view.name === "detail" ? Math.max(1.92, 2.35 / aspect)
    : Math.max(look.span + framing, (cutout ? 3.95 : 3.42) / aspect);
  const camera = new T.OrthographicCamera(-span * aspect / 2, span * aspect / 2, span / 2, -span / 2, .1, 70);
  const target = new T.Vector3(...(view.name === "detail" ? [.27, 1.92, 0] : look.target));
  if (cutout) target.set(0, 1.43, 0);
  else if (podium) target.y -= .14;
  if (view.name === "journey") target.y += .16;
  camera.position.set(...look.camera).add(target);
  camera.lookAt(target);
  renderer.render(stage, camera);
  const details = { camera: look.camera, target: target.toArray(), span, modelDimensions: dim.toArray() };
  renderer.getContext().finish();
  // The screenshot can read the preserved pixels after these scene resources are released.
  environment.dispose();
  contactTexture.dispose();
  pmrem.dispose();
  renderer.dispose();
  return details;
}

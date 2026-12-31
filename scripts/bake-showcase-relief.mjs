// Re-run when replacing a fixed homepage example. Validate the source
// exactly as Studio does, including coverage against the real GLB's UV islands.
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { gzipSync } from "node:zlib";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.route("http://localhost/**", async route => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!file) return route.fulfill({ contentType: "text/html", body: `<script type="importmap">
      {"imports":{"three":"/node_modules/three/build/three.module.js","zod":"/node_modules/zod/index.js"}}
      </script>` });
    if (file === "public/showcase/fonts/newsreader-italic-latin.woff2") return route.fulfill({ path: file, contentType: "font/woff2" });
    if (file !== "lib/design-geometry/engraving-artwork.ts" && !/^(node_modules\/(three|zod)\/.*\.js|components\/3d\/studio-engraving(-relief)?\.ts|lib\/catalog\/studio-engraving\.ts|public\/showcase\/assembly\/(soundwave|fingerprint)\.(glb|json))$/.test(file)) return route.abort();
    const source = await readFile(file);
    await route.fulfill({ contentType: file.endsWith(".glb") ? "model/gltf-binary" : "text/javascript",
      body: file.endsWith(".ts") ? stripTypeScriptTypes(source.toString()) : source });
  });
  await page.goto("http://localhost/");
  for (const kind of ["fingerprint", "soundwave", "always"]) {
    const result = await page.evaluate(async example => {
      const kind = example === "always" ? "soundwave" : example;
      const { GLTFLoader } = await import("/node_modules/three/examples/jsm/loaders/GLTFLoader.js");
      const { inspectStudioEngraving, makeStudioEngraving } = await import("/components/3d/studio-engraving.ts");
      const base = "/public/showcase/assembly/" + kind;
      const { ring, sample } = await (await fetch(base + ".json")).json();
      const { scene } = await new GLTFLoader().loadAsync(base + ".glb");
      const check = inspectStudioEngraving(scene, ring.templateCode, kind, ring.engravingAnchor);
      if (!check.surface) throw new Error(check.reason);
      const art = await makeStudioEngraving(sample.sampleSvg, check.surface, new AbortController().signal);
      if (art.reason) throw new Error(art.reason);
      let data = art.texture.image.data;
      if (example === "always") {
        const { measureEngravingArtwork } = await import("/lib/design-geometry/engraving-artwork.ts");
        const { engravingReliefPixels, engravingTextureSize: size } = await import("/components/3d/studio-engraving-relief.ts");
        const face = new FontFace("Memora Newsreader", "url(/public/showcase/fonts/newsreader-italic-latin.woff2)", { style: "italic", weight: "500" });
        document.fonts.add(await face.load());
        const { canvas, context, fontSpec, x, y } = measureEngravingArtwork("Always", undefined, 'italic 500 56px "Memora Newsreader", Georgia, serif');
        context.font = fontSpec;
        context.fillText("Always", x, y);
        const paper = document.createElement("canvas");
        paper.width = paper.height = size;
        const brush = paper.getContext("2d");
        const { center, rotation } = check.surface;
        brush.translate(center[0] * size, center[1] * size);
        brush.rotate(rotation);
        const width = art.footprint.width * size * .72;
        const height = width * canvas.height / canvas.width;
        brush.drawImage(canvas, -width / 2, -height / 2, width, height);
        data = engravingReliefPixels(brush.getImageData(0, 0, size, size).data, size, size);
      }
      let text = "";
      for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
      return { bytes: btoa(text), ...art.footprint, depth: art.depthUv };
    }, kind);
    const header = new Float32Array([result.width, result.height, result.depth]);
    const packed = gzipSync(Buffer.concat([Buffer.from(header.buffer), Buffer.from(result.bytes, "base64")]), { level: 9 });
    await writeFile("public/showcase/assembly/" + kind + ".relief", packed);
    console.log(kind, packed.length);
  }
} finally {
  await browser.close();
}

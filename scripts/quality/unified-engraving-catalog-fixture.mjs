import { createServer } from "node:http";

const ringId = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const variantId = "dadb13a4-b365-49ce-90f3-3fa07c235614";
const material = { id: "571d792e-7bab-459e-b709-8e96190d54d3", materialCode: "YG18K", name: "Yellow Gold 18K", status: "ACTIVE" };
const ring = { id: ringId, name: "Memora Bar Ring · SoundWave Edition", templateCode: "BAR_001_SW",
  description: "A signed band in the Aurelia collection.", status: "ACTIVE",
  galleryImages: [{ url: `https://cdn.memora.style/templates/${ringId}/gallery/front.webp`, sortOrder: 0 }] };
const variant = { id: variantId, ringTemplateId: ringId, materialId: material.id, status: "ACTIVE", standardSize: 12, inStock: true };
const template = `/catalog/templates/${ringId}`;
const data = {
  "/catalog/collections": [{ code: "AURELIA" }],
  "/catalog/collections/AURELIA": { code: "AURELIA", templates: [{ templateId: ringId, templateCode: ring.templateCode, variantIds: [variantId] }] },
  "/catalog/materials": [material],
  "/catalog/templates": [ring],
  [template]: ring,
  [`${template}/variants`]: [variant],
  [`${template}/3d-assets`]: { templateId: ringId, glbUrl: "https://cdn.memora.style/models/BAR_001_SW.glb" },
  [`${template}/configuration-options`]: { templateId: ringId, availableMaterials: [material], availableVariants: [variant],
    allowedPersonalizationPackages: ["NONE", "SOUNDWAVE"], gemstoneSlots: [] },
  [`${template}/gemstone-slots`]: [],
  "/catalog/resize-policies": [{ templateId: ringId, templateVariantId: variantId, standardSize: 12, minSize: 10, maxSize: 15 }],
};

createServer((request, response) => {
  const path = new URL(request.url, "http://127.0.0.1").pathname.replace(/^\/api\/v1/, "");
  const fixture = request.method === "GET" ? data[path] : undefined;
  const statusCode = fixture === undefined ? 404 : 200;
  response.writeHead(statusCode, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ statusCode, data: fixture }));
}).listen(Number(process.argv[2] ?? 5260), "127.0.0.1", () => console.log("Read-only local catalog fixture ready"));

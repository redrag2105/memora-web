import { studioSampleResponse } from "@/lib/catalog/studio-engraving";
import { publicRingAssetKey } from "@/lib/catalog/public-catalog";
import { studioGemstonePositions } from "@/lib/catalog/studio-gemstones";
import { studioRingSchema, type StudioRing } from "@/lib/catalog/studio-retail";

// The five published storefront models. Each entry pins the template, its code, the CDN asset
// and the mapping version; `readAtelierForm` refuses any catalog response that differs.
export const atelierForms = [
  {
    templateId: "d640d39d-c5d3-472c-9a25-b6119c662fd0", templateCode: "SIGNET_002_FP", assetKey: "models/SIGNET_002_FP.glb",
    mappingVersion: "1.0", title: "Classic Signet", slug: "signet", poster: "/showcase/gallery/aurelia-view.webp",
  },
  {
    templateId: "9898929b-c9aa-4136-aecb-345098ee3d7c", templateCode: "SIGNET_001_FP", assetKey: "models/SIGNET_001_FP.glb",
    mappingVersion: "1.0", title: "Gemstone Signet", slug: "signet-gemstone", poster: "/showcase/assembly/fingerprint.webp",
  },
  {
    templateId: "8ce54c55-a35b-4e12-9150-b8281d17c0fb", templateCode: "SIGNET_003_FP", assetKey: "models/SIGNET_003_FP.glb",
    mappingVersion: "1.0", title: "Geometric Signet", slug: "signet-geometric", poster: "/showcase/cabinet/aurelia-signet_003_fp.webp",
  },
  {
    templateId: "044cd74f-3d57-46d6-8d6e-08ab9d674b0e", templateCode: "BAR_001_SW", assetKey: "models/BAR_001_SW.glb",
    mappingVersion: "1.0", title: "Bar", slug: "bar", poster: "/showcase/gallery/nocturne-view.webp",
  },
  {
    templateId: "41274f34-cbce-4ae4-8adc-c1ea0b67bf48", templateCode: "BYPASS_001_SW", assetKey: "models/BYPASS_001_SW.glb",
    mappingVersion: "1.0", title: "Bypass", slug: "bypass", poster: "/showcase/cabinet/nocturne-bypass_001_sw.webp",
  },
] as const;

// `reflectance` is the polished alloy's normal-incidence color (sRGB), from the CIELAB bands
// for 18K gold in ISO 8654: 3N yellow, 5N rose and a rhodium-bright white. `swatch` is the
// softer tone the dock shows. `roughness` is the polished base; brushed areas keep their
// authored offset.
export const atelierFinishes = [
  { key: "yellow", name: "Yellow Gold 18K", short: "Yellow gold", reflectance: "#f4cf94", swatch: "#e2c08a", roughness: .2, reflection: "#fff0da" },
  { key: "white", name: "White Gold 18K", short: "White gold", reflectance: "#dcdad6", swatch: "#d9dbdc", roughness: .18, reflection: "#e6f0ff" },
  { key: "rose", name: "Rose Gold 18K", short: "Rose gold", reflectance: "#efc3a6", swatch: "#e2b39b", roughness: .21, reflection: "#ffe6dc" },
] as const;

export type AtelierStone = NonNullable<StudioRing["standardStones"]>[number];
export type AtelierFinish = typeof atelierFinishes[number] & { variantId: string };
export type AtelierFormSlug = typeof atelierForms[number]["slug"];
export type AtelierForm = typeof atelierForms[number] & { ring: Pick<StudioRing, "standardStones" | "gemstoneAnchorMetadata" | "requiredSlots" | "packages" | "engravingAnchor">;
  illustration?: { sampleSvg: string }; url: string; finishes: AtelierFinish[] };
export const atelierPackages = ["NONE", "FINGERPRINT", "SOUNDWAVE"] as const;
export type AtelierPackage = typeof atelierPackages[number];
export type AtelierSelection = {
  form: AtelierForm;
  finish: AtelierFinish;
  stones: AtelierStone[];
  package: AtelierPackage;
};

export const atelierPackageLabel = { NONE: "None", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" } as const;

export function atelierGemstones(form: AtelierForm, variantId: string) {
  const { standardStones, gemstoneAnchorMetadata, requiredSlots } = form.ring;
  const anchors = new Set(gemstoneAnchorMetadata?.anchors.map(({ slotNumber }) => slotNumber));
  return studioGemstonePositions({ standardStones, requiredSlots, certifiedSlots: [] }, variantId).map((position) => ({
    ...position,
    standard: anchors.has(position.slotNumber)
      ? position.standard.filter(({ inStock }) => inStock === true)
      : [],
  }));
}

export function allowsAtelierPackage(form: AtelierForm, value: AtelierPackage) {
  return form.ring.packages.includes(value) && (value === "NONE" || Boolean(form.ring.engravingAnchor));
}

/** The first metal of this form that offers gemstones, for a one-tap switch from the Gemstone tab. */
export function gemstoneFinish(form: AtelierForm) {
  return form.finishes.find(({ variantId }) => atelierGemstones(form, variantId).some(({ standard }) => standard.length > 0));
}

const finishPosters = new Set<string>(["signet", "bar", "bypass"]);

export function atelierPoster(form: Pick<AtelierForm, "slug" | "poster"> | undefined, finish: AtelierFinish | undefined) {
  if (form && !finishPosters.has(form.slug)) return form.poster;
  return `/showcase/atelier/${finish?.key ?? "yellow"}-${form?.slug ?? "signet"}.webp`;
}

export function publishedAtelierPortrait(templateCode: string | undefined, materialName: string | undefined) {
  const form = atelierForms.find((item) => item.templateCode === templateCode?.toUpperCase());
  // Use the same showroom renders as OrderTurntable. Other shapes keep
  // their catalog-specific fallback rather than borrowing a similar model.
  if (!form || (form.slug !== "bar" && form.slug !== "signet")) return;
  const metal = materialName?.trim();
  const finish = metal === "Platinum 950" ? "platinum" : atelierFinishes.find(item => item.name === metal)?.key;
  if (finish) return `/image/order-rings/showroom/${form.slug}-${finish}.webp`;
}

// The same authored assets that drive RingJourney can run the preview without the
// catalog. Their palette keys must never be sent to Studio as purchasable variants.
export async function illustrationForms(signal: AbortSignal): Promise<AtelierForm[]> {
  const examples = await Promise.allSettled((["fingerprint", "soundwave"] as const).map(async (kind): Promise<AtelierForm> => {
    const base = "/showcase/assembly/" + kind;
    const response = await fetch(base + ".json", { signal, redirect: "error" });
    if (!response.ok) throw new Error("Missing illustration");
    const example = await response.json();
    const ring = studioRingSchema.pick({ templateCode: true, gemstoneAnchorMetadata: true,
      engravingAnchor: true, standardStones: true }).parse(example.ring);
    const form = atelierForms.find(item => item.templateCode === ring.templateCode);
    if (!form) throw new Error("Unknown illustration");
    const finishes = atelierFinishes.map(finish => ({ ...finish, variantId: "preview-" + finish.key }));
    const standardStones = finishes.flatMap(({ variantId }) =>
      ring.standardStones?.map(stone => ({ ...stone, variantId })) ?? []);
    return { ...form, url: base + ".glb", finishes, illustration: studioSampleResponse.parse(example.sample),
      ring: { ...ring, standardStones, packages: ["NONE", kind === "fingerprint" ? "FINGERPRINT" : "SOUNDWAVE"] } };
  }));
  return examples.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
}

export async function readAtelierForm(form: typeof atelierForms[number], signal: AbortSignal): Promise<AtelierForm | undefined> {
  const response = await fetch(`/api/catalog/studio?ring=${form.templateId}`, { signal });
  if (!response.ok) return;
  const ring = studioRingSchema.safeParse(await response.json()).data;
  if (!ring?.modelUrl || ring.templateId !== form.templateId || ring.templateCode !== form.templateCode ||
    ring.mappingVersion !== form.mappingVersion || !ring.packages.includes("NONE")) return;
  const model = new URL(ring.modelUrl);
  if (model.origin !== "https://cdn.memora.style" || model.username || model.password || model.search || model.hash ||
    publicRingAssetKey(model.pathname, form.templateId) !== form.assetKey) return;

  const finishes = atelierFinishes.flatMap((finish) => {
    const variant = ring.variants.find(({ materialName, inStock }) => materialName === finish.name && inStock === true);
    return variant ? [{ ...finish, variantId: variant.id }] : [];
  });
  return finishes.length > 0 ? { ...form, ring, url: model.href, finishes } : undefined;
}

export function reconcileAtelier(current: AtelierSelection, form: AtelierForm, finish: AtelierFinish, value = current.package) {
  const positions = atelierGemstones(form, finish.variantId);
  const stones = current.stones.flatMap((stone) => {
    const position = positions.find(({ slotNumber }) => slotNumber === stone.slotNumber);
    // A different metal lists its own option ids; keep the same stone by name.
    return position?.standard.find(({ optionId, name }) => optionId === stone.optionId || name === stone.name) ?? [];
  });
  return {
    selection: { form, finish, stones, package: allowsAtelierPackage(form, value) ? value : "NONE" } satisfies AtelierSelection,
    lostStones: current.stones.filter((stone) => !stones.some(({ slotNumber, name }) => slotNumber === stone.slotNumber && name === stone.name)),
  };
}

const previewKey = "memora.atelier.preview.v2";

export type AtelierMemory = { concept?: string; selection: AtelierSelection };

export function restoreAtelierSelection(forms: AtelierForm[]): AtelierMemory | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(previewKey) ?? "null");
    const form = forms.find(({ templateId }) => templateId === saved?.templateId);
    const finish = form?.finishes.find(({ variantId }) => variantId === saved?.variantId);
    if (!form || !finish) return;
    const packageChoice = atelierPackages.find((value) => value === saved.package && allowsAtelierPackage(form, value));
    const selections: unknown[] = Array.isArray(saved.stones) ? saved.stones : [];
    const stones = atelierGemstones(form, finish.variantId).flatMap(({ slotNumber, required, standard }) =>
      standard.find(({ optionId }) => selections.includes(`${slotNumber}:${optionId}`)) ?? (required ? standard[0] : undefined) ?? []);
    return {
      concept: typeof saved.concept === "string" ? saved.concept : undefined,
      selection: { form, finish, stones, package: packageChoice ?? "NONE" },
    };
  } catch { return; }
}

export function rememberAtelierSelection({ form, finish, stones, package: choice }: AtelierSelection, concept?: string) {
  try {
    sessionStorage.setItem(previewKey, JSON.stringify({
      concept,
      templateId: form.templateId,
      variantId: finish.variantId,
      stones: stones.map(({ slotNumber, optionId }) => `${slotNumber}:${optionId}`),
      package: choice,
    }));
  } catch { /* The in-page preview remains usable with storage disabled. */ }
}

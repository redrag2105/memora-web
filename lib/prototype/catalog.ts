import type {
  CatalogGemstone,
  CatalogMaterial,
  CatalogProduct,
  ListProductsParams,
} from "@/types/catalog";
import { certifiedGemstones } from "./certified-gemstones";

const materials = {
  gold: {
    id: "6a43e49f-b7a4-4f40-8b17-061327110002",
    name: "18K Yellow Gold",
    purity: "18K",
    color: "#c9a227",
    currentPricePerGram: 1_850_000,
    renderConfig: JSON.stringify({
      colorHex: "#c9a227",
      roughness: 0.2,
      metalness: 1,
    }),
  },
  silver: {
    id: "6a43e49f-b7a4-4f40-8b17-061327110004",
    name: "Sterling Silver",
    purity: "925",
    color: "#d8dde6",
    currentPricePerGram: 420_000,
    renderConfig: JSON.stringify({
      colorHex: "#d8dde6",
      roughness: 0.28,
      metalness: 0.96,
    }),
  },
  rose: {
    id: "6a43e49f-b7a4-4f40-8b17-061327110003",
    name: "18K Rose Gold",
    purity: "18K",
    color: "#b76e79",
    currentPricePerGram: 1_920_000,
    renderConfig: JSON.stringify({
      colorHex: "#b76e79",
      roughness: 0.22,
      metalness: 1,
    }),
  },
  platinum: {
    id: "6a43e49f-b7a4-4f40-8b17-061327110001",
    name: "Platinum",
    purity: "950",
    color: "#a8b0bc",
    currentPricePerGram: 2_300_000,
    renderConfig: JSON.stringify({
      colorHex: "#a8b0bc",
      roughness: 0.18,
      metalness: 1,
    }),
  },
} satisfies Record<string, CatalogMaterial>;

const gemstones: CatalogGemstone[] = [
  {
    id: "2fd8318e-54fd-4e90-a779-4ef2c0801001",
    type: "Lab Diamond",
    carat: 0.08,
    cut: "Round",
    color: "#f4f7ff",
    clarity: "VS",
    certificationCode: "DEMO-DIA-008",
    price: 1_250_000,
    isAvailable: true,
    renderConfig: JSON.stringify({ colorHex: "#f4f7ff" }),
  },
  {
    id: "2fd8318e-54fd-4e90-a779-4ef2c0801002",
    type: "Blue Sapphire",
    carat: 0.1,
    cut: "Round",
    color: "#3d5a8a",
    clarity: "Eye clean",
    certificationCode: "DEMO-SAP-010",
    price: 980_000,
    isAvailable: true,
    renderConfig: JSON.stringify({ colorHex: "#3d5a8a" }),
  },
];

const allMaterials = Object.values(materials);

function product(
  input: Omit<
    CatalogProduct,
    "availableMaterials" | "availableGemstones" | "model3dUrl"
  >,
): CatalogProduct {
  return {
    ...input,
    model3dUrl: "",
    availableMaterials: allMaterials,
    availableGemstones: [...gemstones, ...certifiedGemstones],
  };
}

/** Deterministic catalog used by the prototype; no network is required. */
export const prototypeProducts: CatalogProduct[] = [
  product({
    id: "aurelia-signature",
    name: "Aurelia Signature",
    description:
      "A warm 18K band with a fixed fingerprint preview and a private Memory experience.",
    baseMaterialId: materials.gold.id,
    basePrice: 8_900_000,
    thumbnailUrl: "/image/ring-fingerprint-gold.jpeg",
  }),
  product({
    id: "aurelia-line",
    name: "Aurelia Line",
    description:
      "A slender gold profile designed for a fingerprint or soundwave personalization package.",
    baseMaterialId: materials.gold.id,
    basePrice: 7_600_000,
    thumbnailUrl: "/image/ring-gold-velvet.png",
  }),
  product({
    id: "nocturne-band",
    name: "Nocturne Band",
    description:
      "A cool silver band with a restrained surface and template-defined engraving area.",
    baseMaterialId: materials.silver.id,
    basePrice: 5_800_000,
    thumbnailUrl: "/image/ring-silver-pedestal.png",
  }),
  product({
    id: "nocturne-signet",
    name: "Nocturne Signet",
    description:
      "A sculptural signet prepared for one approved biometric personalization package.",
    baseMaterialId: materials.silver.id,
    basePrice: 6_400_000,
    thumbnailUrl: "/image/ring-engraving.jpg",
  }),
  product({
    id: "roseraie-vow",
    name: "Roseraie Vow",
    description:
      "An 18K rose-gold keepsake for touch or voice, paired with an individual Memory.",
    baseMaterialId: materials.rose.id,
    basePrice: 9_200_000,
    thumbnailUrl: "/image/ring-rose-gold.png",
  }),
  product({
    id: "roseraie-duet",
    name: "Roseraie Duet",
    description:
      "A softly rounded rose-gold ring made to stand alone or become part of a two-ring selection.",
    baseMaterialId: materials.rose.id,
    basePrice: 8_700_000,
    thumbnailUrl: "/image/ring-gold-velvet.png",
  }),
  product({
    id: "lumiere-veil",
    name: "Lumiere Veil",
    description:
      "A pale platinum ring with a fixed MF-01 preview inside its supported engraving surface.",
    baseMaterialId: materials.platinum.id,
    basePrice: 10_800_000,
    thumbnailUrl: "/image/ring-silver-lavender.png",
  }),
  product({
    id: "lumiere-orbit",
    name: "Lumiere Orbit",
    description:
      "A clean platinum band compatible with Fingerprint and Soundwave packages.",
    baseMaterialId: materials.platinum.id,
    basePrice: 11_400_000,
    thumbnailUrl: "/image/ring-silver-slate.png",
  }),
];

export type PrototypeCollection = {
  id: "aurelia" | "nocturne" | "rose-memory" | "lavender";
  name: string;
  description: string;
};

export const prototypeCollections: PrototypeCollection[] = [
  {
    id: "aurelia",
    name: "Aurelia",
    description: "Warm gold silhouettes shaped around intimate marks.",
  },
  {
    id: "nocturne",
    name: "Nocturne",
    description: "Cool silver forms with a restrained, sculptural profile.",
  },
  {
    id: "rose-memory",
    name: "Roseraie",
    description: "Rose-gold keepsakes with a softened romantic character.",
  },
  {
    id: "lavender",
    name: "Lumiere",
    description: "Pale platinum bands with clean, luminous surfaces.",
  },
];

const productCollectionIds: Record<string, PrototypeCollection["id"]> = {
  "aurelia-signature": "aurelia",
  "aurelia-line": "aurelia",
  "nocturne-band": "nocturne",
  "nocturne-signet": "nocturne",
  "roseraie-vow": "rose-memory",
  "roseraie-duet": "rose-memory",
  "lumiere-veil": "lavender",
  "lumiere-orbit": "lavender",
};

export function getPrototypeCollectionId(
  productId: string,
): PrototypeCollection["id"] | null {
  return productCollectionIds[productId] ?? null;
}

export function getPrototypeCollection(
  productId: string,
): PrototypeCollection | null {
  const collectionId = getPrototypeCollectionId(productId);
  return (
    prototypeCollections.find((collection) => collection.id === collectionId) ??
    null
  );
}

export function listPrototypeProductsByCollection(
  collectionId: PrototypeCollection["id"],
): CatalogProduct[] {
  return prototypeProducts.filter(
    (item) => getPrototypeCollectionId(item.id) === collectionId,
  );
}

export function listPrototypeProducts(params: ListProductsParams = {}): {
  products: CatalogProduct[];
  total: number;
  page: number;
  limit: number;
} {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.max(1, params.limit ?? 100);
  const search = params.search?.trim().toLowerCase();

  const filtered = prototypeProducts.filter((item) => {
    if (params.materialId && item.baseMaterialId !== params.materialId) {
      return false;
    }
    if (params.maxPrice != null && item.basePrice > params.maxPrice)
      return false;
    if (
      search &&
      !`${item.name} ${item.description}`.toLowerCase().includes(search)
    ) {
      return false;
    }
    return true;
  });

  const start = (page - 1) * limit;
  return {
    products: filtered.slice(start, start + limit),
    total: filtered.length,
    page,
    limit,
  };
}

export function getPrototypeProduct(id: string): CatalogProduct | null {
  return prototypeProducts.find((item) => item.id === id) ?? null;
}

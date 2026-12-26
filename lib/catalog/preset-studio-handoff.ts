import { decodePresetStones, encodeHandoffStones, compatiblePresetStone } from "./preset-configuration.ts";
import { publicCatalogMaterialCodeSchema, publicRingPackageSchema, publicRingTemplateIdSchema } from "./public-catalog.ts";
import { studioChapterSchema, type StudioChapter, type StudioRing } from "./studio-retail.ts";
import { studioGemstonePositions } from "./studio-gemstones.ts";
import { isStudioSize, studioSizeNumber } from "./studio-size.ts";
import { gemstoneLimit, type GemstoneChoice } from "./gemstone-selection.ts";

const fields = ["collection", "variant", "material", "size", "stones", "package", "memory", "intent", "review"] as const;
type Field = typeof fields[number];
const catalogTools = ["material", "gemstone", "size", "package"] as const;
const intents = ["configure", ...catalogTools, "customize", "custom-size", "text-engraving", "stone-placement"] as const;
export type PresetStudioIntent = typeof intents[number];
export type PresetStudioTool = typeof catalogTools[number];
type Issue = { tool: PresetStudioTool; text: string };
type Query = URLSearchParams | Record<string, string | string[] | undefined>;
type CoverageCheck = (variantId: string, stone: GemstoneChoice) => Promise<"current" | "unavailable" | "unknown">;
export const presetStudioPath = /^\/design\/([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i;
const presetProductPath = /^\/collection\/(aurelia|rose-memory|nocturne)\/([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i;
export const presetStudioUrlLimit = 5600;
export const presetStudioSignInLimit = 512;
export const presetHandoffId = /^[a-f0-9]{64}$/;

export function savedPresetDesignId(value: unknown) {
  if (typeof value !== "string") return;
  return value === "default" || presetHandoffId.test(value) ? value : publicRingTemplateIdSchema.safeParse(value).data?.toLowerCase();
}

export type PresetStudioHandoff = {
  templateId: string;
  collection?: StudioChapter;
  variant?: string;
  material?: StudioRing["variants"][number]["materialCode"];
  size?: string;
  stones: GemstoneChoice[];
  package?: StudioRing["packages"][number];
  memory?: boolean;
  intent?: PresetStudioIntent;
  review?: PresetSelectionReview;
};

export type PresetSelectionReview = { package?: boolean; stones?: boolean; variant?: boolean; size?: boolean; certificates?: number[] };

function readReview(value: string): PresetSelectionReview | undefined {
  const [version, ...tokens] = value.split(".");
  if (version !== "1" || !tokens.length || tokens.length > gemstoneLimit + 4 || new Set(tokens).size !== tokens.length ||
      tokens.some((token) => !/^(?:p|s|v|z|c(?:0|[1-9]\d{0,7}))$/.test(token))) return;
  return { package: tokens.includes("p"), stones: tokens.includes("s"), variant: tokens.includes("v"), size: tokens.includes("z"),
    certificates: tokens.filter((token) => token.startsWith("c")).map((token) => Number(token.slice(1))) };
}

function values(query: Query, key: string) {
  if (query instanceof URLSearchParams) return query.getAll(key);
  const value = query[key];
  return typeof value === "string" ? [value] : value ?? [];
}

export function readPresetStudioHandoff(productId: string, query: Query) {
  const templateId = publicRingTemplateIdSchema.safeParse(productId).data?.toLowerCase();
  if (!templateId) return;
  const invalid: Field[] = [];
  function field<T>(key: Field, parse: (value: string) => T | undefined) {
    const raw = values(query, key);
    if (!raw.length) return;
    const parsed = raw.length === 1 ? parse(raw[0]) : undefined;
    if (parsed === undefined) invalid.push(key);
    return parsed;
  }
  const review = field("review", readReview);
  const source: PresetStudioHandoff = {
    templateId,
    collection: field("collection", (value) => studioChapterSchema.safeParse(value).data),
    variant: field("variant", (value) => publicRingTemplateIdSchema.safeParse(value).data?.toLowerCase()),
    material: field("material", (value) => publicCatalogMaterialCodeSchema.safeParse(value).data),
    size: field("size", (value) => /^\d+(?:\.\d+)?$/.test(value) && value.length <= 12 ? value : undefined),
    stones: field("stones", decodePresetStones) ?? [],
    package: field("package", (value) => publicRingPackageSchema.safeParse(value).data),
    memory: field("memory", (value) => value === "1" ? true : undefined),
    intent: field("intent", (value) => intents.find((item) => item === value)),
    review,
  };
  return { source, invalid };
}

export function requestedPresetSelection({ source, invalid }: NonNullable<ReturnType<typeof readPresetStudioHandoff>>): PresetStudioHandoff {
  const review = source.review;
  return { ...source, review: { package: review?.package || invalid.includes("package") || invalid.includes("memory"),
    stones: review?.stones || invalid.includes("stones") || invalid.includes("review"),
    variant: review?.variant || invalid.includes("variant") || invalid.includes("material"),
    size: review?.size || invalid.includes("size"), certificates: review?.certificates } };
}

export function presetSelectionParams(source: Omit<PresetStudioHandoff, "templateId">) {
  const params = new URLSearchParams();
  if (source.variant) params.set("variant", source.variant);
  if (source.material) params.set("material", source.material);
  if (source.size) params.set("size", source.size);
  if (source.package) params.set("package", source.package);
  if (source.memory) params.set("memory", "1");
  if (source.stones.length) params.set("stones", encodeHandoffStones([...source.stones].sort((a, b) => a.slotNumber - b.slotNumber)));
  const review = source.review;
  const marked = new Set(review?.certificates);
  const tokens = [review?.package && "p", review?.stones && "s", review?.variant && "v", review?.size && "z",
    ...source.stones.filter(({ slotNumber, certifiedGemstoneId }) => certifiedGemstoneId && marked.has(slotNumber))
      .map(({ slotNumber }) => slotNumber).sort((a, b) => a - b).map((slot) => `c${slot}`)].filter(Boolean);
  if (tokens.length) params.set("review", ["1", ...tokens].join("."));
  return params;
}

export function presetStudioHref(source: PresetStudioHandoff) {
  const selection = presetSelectionParams(source);
  const query = new URLSearchParams();
  if (source.collection) query.set("collection", source.collection);
  selection.forEach((value, key) => { if (key !== "stones") query.set(key, value); });
  query.set("preset", "1");
  const stones = selection.get("stones");
  if (stones) query.set("stones", stones);
  if (source.intent) query.set("intent", source.intent);
  return `/design/${source.templateId}?${query}`;
}

export function presetProductHref(source: PresetStudioHandoff) {
  if (!source.collection) return "/collection";
  const query = presetSelectionParams(source);
  return `/collection/${source.collection}/${source.templateId}${query.size > 0 ? `?${query}` : ""}`;
}

export function presetProductReference(params: URLSearchParams) {
  const refs = params.getAll("handoff");
  return refs.length === 1 && params.size === 1 ? publicRingTemplateIdSchema.safeParse(refs[0]).data : undefined;
}

export function safePresetProductDestination(input: string, reference = false) {
  if (input.length > presetStudioUrlLimit || /[^!-~]|[\\#]/.test(input)) return;
  const [path, query = ""] = input.split("?", 2);
  const match = presetProductPath.exec(path);
  if (!match) return;
  const params = new URLSearchParams(query);
  if (params.has("handoff")) {
    const id = reference && presetProductReference(params);
    return id ? `${path}?handoff=${id}` : undefined;
  }
  const handoff = readPresetStudioHandoff(match[2], params);
  const collection = studioChapterSchema.safeParse(match[1]).data;
  if (handoff && collection && handoff.invalid.length === 0 && !params.has("collection") && !params.has("intent") &&
      !params.has("preset") && !params.has("checkoutDraft")) {
    return presetProductHref({ ...handoff.source, collection });
  }
}

export function presetStudioReference(input: Query) {
  const refs = values(input, "handoff");
  const preset = values(input, "preset");
  return refs.length === 1 && preset.length === 1 && preset[0] === "1" &&
    fields.every((key) => values(input, key).length === 0) ? publicRingTemplateIdSchema.safeParse(refs[0]).data : undefined;
}

export function safePresetStudioDestination(input: string, options: { reference?: boolean; resume?: boolean; saved?: boolean } = {}) {
  if (input.length > presetStudioUrlLimit || /[^!-~]|[\\#]/.test(input)) return;
  const split = input.indexOf("?");
  const path = split === -1 ? input : input.slice(0, split);
  const query = split === -1 ? "" : input.slice(split + 1);
  const templateId = presetStudioPath.exec(path)?.[1];
  if (!templateId) return;
  const params = new URLSearchParams(query);
  const origin = params.getAll("preset");
  if (origin.length !== 1 || origin[0] !== "1") return;
  if (params.has("handoff")) {
    const ref = options.reference && presetStudioReference(params);
    return ref ? `/design/${templateId}?preset=1&handoff=${ref}` : undefined;
  }
  const handoff = readPresetStudioHandoff(templateId, params);
  if (!handoff || handoff.invalid.length) return;
  let canonical = presetStudioHref(handoff.source);
  if (options.saved && params.has("design")) {
    const designs = params.getAll("design");
    const design = designs.length === 1 && savedPresetDesignId(designs[0]);
    if (!design) return;
    canonical += `&design=${design}`;
    if (params.has("fresh")) {
      const fresh = params.getAll("fresh");
      if (fresh.length !== 1 || fresh[0] !== "1" || !publicRingTemplateIdSchema.safeParse(design).success) return;
      canonical += "&fresh=1";
    }
  } else if (options.saved && params.has("fresh")) {
    return;
  }
  return options.resume && params.get("resume") === "cart-edit" ? `${canonical}&resume=cart-edit` : canonical;
}

export async function validatePresetStudioHandoff(
  { source, invalid }: NonNullable<ReturnType<typeof readPresetStudioHandoff>>, ring: StudioRing, checkCertificate?: CoverageCheck,
) {
  const issues: Issue[] = [];
  const available = ring.variants.filter(({ inStock }) => inStock !== false);
  const requested = available.find(({ id }) => id === source.variant);
  const material = available.find(({ materialCode }) => source.material === materialCode && Boolean(source.material));
  const defaults = available.find(({ id }) => id === ring.defaultVariantId);
  const variant = source.review?.variant || invalid.includes("variant") || invalid.includes("material") ? undefined
    : source.variant ? requested : source.material ? material : defaults;
  if (!variant || (source.material && source.material !== variant.materialCode)) {
    issues.push({ tool: "material", text: ring.variants.some(({ id, inStock }) => id === source.variant && inStock === false)
      ? "The previous metal is out of stock. Choose another available metal."
      : "Review the selected metal. Its availability could not be verified for this ring." });
  }
  const size = !source.review?.size && source.size && isStudioSize(source.size, variant) ? studioSizeNumber(source.size) : undefined;
  if (source.review?.size || invalid.includes("size") || (source.size && size === undefined)) {
    issues.push({ tool: "size", text: "Review your ring size. The previous size is unavailable in this configuration." });
  }
  const pack = !source.review?.package && source.package && ring.packages.includes(source.package) ? source.package : undefined;
  if (source.review?.package || invalid.includes("package") || (source.package && !pack) || invalid.includes("memory") ||
      (source.memory && (!pack || pack === "NONE"))) {
    issues.push({ tool: "package", text: "Review your personalization or Digital Memory selection." });
  }

  const positions = variant ? studioGemstonePositions(ring, variant.id) : [];
  const stones: GemstoneChoice[] = [];
  const rejected: number[] = [];
  const unresolved: number[] = [];
  for (const stone of source.stones) {
    if (ring.standardStones === undefined || !variant) {
      unresolved.push(stone.slotNumber);
    } else if (!compatiblePresetStone(positions, stone)) {
      rejected.push(stone.slotNumber);
    } else if (stone.certifiedGemstoneId) {
      const result = checkCertificate ? await checkCertificate(variant.id, stone) : "unknown";
      if (result === "unavailable") rejected.push(stone.slotNumber);
      else if (result === "unknown") unresolved.push(stone.slotNumber);
      else stones.push(stone);
    } else stones.push(stone);
  }
  if (source.review?.stones || invalid.includes("stones") || invalid.includes("review")) issues.push({ tool: "gemstone", text: "The gemstone selection could not be read. Review the settings." });
  if (rejected.length) issues.push({ tool: "gemstone", text: `Review unavailable gemstones at settings ${rejected.join(", ")}.` });
  if (unresolved.length) issues.push({ tool: "gemstone", text: `Verify the gemstones at settings ${unresolved.join(", ")} before purchase.` });
  if (positions.some(({ required, slotNumber }) => required && !source.stones.some((stone) => stone.slotNumber === slotNumber))) {
    issues.push({ tool: "gemstone", text: "Choose a gemstone for each required setting." });
  }
  const memory = Boolean(pack && pack !== "NONE" && source.memory);
  const validated = {
    ...source, variant: variant?.id, material: variant?.materialCode, size: size === undefined ? undefined : String(size),
    stones, package: pack, memory,
  };
  const initialTool = catalogTools.find((tool) => tool === source.intent) ?? issues[0]?.tool ?? "material";
  const certificateReviews = source.stones.filter(({ slotNumber, certifiedGemstoneId }) => certifiedGemstoneId &&
    !stones.some((stone) => stone.slotNumber === slotNumber)).map(({ slotNumber }) => slotNumber);
  return { requested: requestedPresetSelection({ source, invalid }), validated, issues, initialTool, size, pack, certificateReviews };
}

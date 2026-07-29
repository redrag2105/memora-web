import type { RingDesign } from "@/components/shop-3d/ring-studio-config";
import { resolveEngravingSource } from "@/components/shop-3d/ring-studio-config";
import type { ApiSuccessResponse } from "@/types/catalog";

const DEFAULT_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000/api";

const FP_PLACEHOLDER =
  "https://cdn.bioring.com/placeholder/fingerprint-default.svg";
const SW_PLACEHOLDER =
  "https://cdn.bioring.com/placeholder/soundwave-default.svg";

export type CreateDesignDraftBody = {
  productId: string;
  ringStyle?: string;
  ringShape?: string;
  ringSize?: string;
  selectedMaterialId?: string;
  selectedGemstoneId?: string;
  customizationConfig?: string;
};

export type DesignDraft = {
  id: string;
  productId: string;
  designCode: string;
  designSource?: string;
  ringStyle?: string;
  ringShape?: string;
  ringSize?: string;
  selectedMaterialId?: string;
  selectedGemstoneId?: string;
  customizationConfig?: string;
  estimatedPrice?: number;
  status?: string;
};

export type CreateDesignDraftResult = {
  draft: DesignDraft;
  designCode: string;
};

function apiUrl(path: string): string {
  const base = DEFAULT_BASE.replace(/\/$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function bioToApiKey(bio: "fingerprint" | "heartbeat" | "soundwave"): string {
  if (bio === "fingerprint") return "fp";
  if (bio === "soundwave") return "sw";
  return "hb";
}

function positionFromDesign(design: RingDesign): {
  x: number;
  y: number;
  rotation: number;
  scale: number;
} {
  const { orbit, scale, rotate } = design.transform;
  // Studio orbit may be a small UV nudge (≈0–2) or degrees (0–360).
  const x =
    Math.abs(orbit) <= 2
      ? Math.min(1, Math.max(0, 0.5 + orbit * 0.2))
      : (((orbit % 360) + 360) % 360) / 360;

  return {
    x,
    y: design.placement === "inner" ? 0.7 : 0.3,
    rotation: rotate,
    scale,
  };
}

/** Build POST /v1/design/drafts body from Ring Studio state. */
export function buildCreateDesignDraftBody(
  design: RingDesign,
): CreateDesignDraftBody {
  const source = resolveEngravingSource(design);
  const engravedType =
    source === "fingerprint" ? "fp" : source === "soundwave" ? "sw" : null;
  const position = positionFromDesign(design);

  const engravingPositions: Record<string, unknown> = {};
  for (const bio of design.package) {
    const key = bioToApiKey(bio);
    const isEngraved = engravedType === key;
    engravingPositions[key] = {
      enabled: true,
      status: "pending",
      imageUrl:
        key === "fp" ? FP_PLACEHOLDER : key === "sw" ? SW_PLACEHOLDER : "",
      position: isEngraved
        ? position
        : { x: 0.5, y: 0.5, rotation: 0, scale: 1 },
    };
  }

  const customizationConfig = {
    engravedType,
    selectedBiometrics: design.package.map(bioToApiKey),
    engravingPlacement: design.placement,
    engravingPositions,
  };

  const body: CreateDesignDraftBody = {
    productId: design.productId,
    ringStyle: "CLASSIC",
    ringShape: "ROUND",
    ringSize: design.size,
    customizationConfig: JSON.stringify(customizationConfig),
  };

  if (isUuid(design.metal)) {
    body.selectedMaterialId = design.metal;
  }
  if (design.gemstone !== "none" && isUuid(design.gemstone)) {
    body.selectedGemstoneId = design.gemstone;
  }

  return body;
}

function unwrapDesignDraftResponse(
  data: unknown,
): CreateDesignDraftResult {
  const root =
    typeof data === "object" &&
    data !== null &&
    "data" in data &&
    (data as { data: unknown }).data != null
      ? (data as ApiSuccessResponse<CreateDesignDraftResult | DesignDraft>).data
      : data;

  if (
    typeof root === "object" &&
    root !== null &&
    "designCode" in root &&
    typeof (root as { designCode: unknown }).designCode === "string"
  ) {
    const result = root as CreateDesignDraftResult & Partial<DesignDraft>;
    if (result.draft) {
      return {
        draft: result.draft,
        designCode: result.designCode || result.draft.designCode,
      };
    }
    // Some gateways return the draft object itself with designCode.
    return {
      draft: root as DesignDraft,
      designCode: (root as DesignDraft).designCode,
    };
  }

  throw new Error("Invalid design draft response");
}

/** POST /api/v1/design/drafts — guest cookie sent via credentials. */
export async function createDesignDraft(
  design: RingDesign,
): Promise<CreateDesignDraftResult> {
  const body = buildCreateDesignDraftBody(design);
  const res = await fetch(apiUrl("/v1/design/drafts"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }

  if (!res.ok) {
    const message =
      typeof json === "object" &&
      json !== null &&
      "message" in json &&
      (json as { message?: unknown }).message
        ? Array.isArray((json as { message: unknown }).message)
          ? ((json as { message: unknown[] }).message).join(", ")
          : String((json as { message: unknown }).message)
        : typeof json === "string" && json
          ? json
          : res.statusText || `HTTP ${res.status}`;
    throw new Error(message);
  }

  return unwrapDesignDraftResponse(json);
}

import { z } from "zod";
import registry from "./memory-kit-v1.json" with { type: "json" };
import { memorySignatureView, memoryTemplate, type MemoryTemplate } from "./memory-templates.ts";
import { memoryMediaViewToken } from "./memory-photo.ts";

type Layer = { box: number[] } & ({ type: "static"; asset: string } |
  { type: "photo"; id: string; maskPng: string; rotation: number });
export type MemoryLayout = Omit<(typeof registry)[number], "layers"> & { layers: Layer[] };
const layouts = new Map<string, MemoryLayout>(registry.map((layout) => [`${layout.id}:${layout.version}`, layout as MemoryLayout]));

export const memoryKitNames: Record<string, string> = {
  "sweet-ribbon": "Sweet Ribbon",
  "sobre-mi": "Sobre mí",
  "pocket-sunshine": "Một chút nắng thương",
  "maison-des-souvenirs": "Maison des Souvenirs",
  "forever-always": "Forever & Always",
  "eternal-vow": "Eternal Vow",
  "letters-of-a-lifetime": "Letters of a Lifetime",
  "to-my-dearest": "To My Dearest",
  "somewhere-with-you": "Những nơi mình từng qua",
  "unsent-letters": "Những lời còn giữ lại",
  "wildflower-wishes": "Wildflower Wishes",
  "in-full-bloom": "In Full Bloom",
  "little-things": "Little Things",
  "silent-moments": "Những điều đáng nhớ",
};

export function memoryKitThumbnail(layout: Pick<MemoryLayout, "id" | "version">) {
  return `/memory-kit/v${layout.version}/${layout.id}/thumbnail.webp`;
}

export function memoryLayout(template: Pick<MemoryTemplate, "kitTemplateId" | "templateVersion"> | null | undefined) {
  return template?.kitTemplateId && template.templateVersion !== undefined
    ? layouts.get(`${template.kitTemplateId}:${template.templateVersion}`) : undefined;
}

export const defaultMemoryCrop = { x: 0, y: 0, scale: 1 };
export const memoryCrop = z.object({ x: z.number().min(-100).max(100), y: z.number().min(-100).max(100), scale: z.number().min(1).max(3) });
export type MemoryCrop = z.infer<typeof memoryCrop>;
export const memoryFieldName = { title: "Title", recipientName: "Recipient name", message: "Message" };

export const memoryPoster = z.object({
  text: z.record(z.string(), z.string()),
  photos: z.record(z.string(), z.object({ id: z.uuid(), crop: memoryCrop })),
});
export const memoryPosterViewHeader = "X-Memory-Poster-View";
export const memoryPosterView = z.discriminatedUnion("state", [
  z.object({ state: z.literal("locked") }),
  z.object({ state: z.literal("ready"), poster: memoryPoster, template: memoryTemplate, revision: z.string(),
    view: memoryMediaViewToken, expiresAt: z.int(), signature: memorySignatureView.optional() }),
]);
export type ReadyMemoryPoster = Extract<z.output<typeof memoryPosterView>, { state: "ready" }>;
export type MemoryPosterData = z.infer<typeof memoryPoster>;

export function memoryTextLength(value: string) {
  return [...value.normalize("NFC")].length;
}

export function photoTransform(width: number, height: number, rotation: number, crop: MemoryCrop) {
  const angle = rotation * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const rotatedWidth = Math.abs(width * cos) + Math.abs(height * sin);
  const rotatedHeight = Math.abs(width * sin) + Math.abs(height * cos);
  const zoom = Math.max(rotatedWidth / width, rotatedHeight / height) * crop.scale;
  const maxX = (zoom * width - rotatedWidth) / 2;
  const maxY = (zoom * height - rotatedHeight) / 2;
  const x = crop.x * width / 100, y = crop.y * height / 100;
  const clamp = (value: number, max: number) => Math.max(-max, Math.min(max, value));
  const localX = clamp(x * cos + y * sin, maxX);
  const localY = clamp(-x * sin + y * cos, maxY);
  return { x: (localX * cos - localY * sin) / width * 100, y: (localX * sin + localY * cos) / height * 100, zoom };
}

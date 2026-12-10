import { z } from "zod";

const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const theme = z.object({
  primaryColor: color, backgroundColor: color, textColor: color,
  frameStyle: z.enum(["NONE", "ROUNDED", "POLAROID", "ORNATE"]).default("NONE"),
});
export const memoryTemplate = z.object({
  id: z.uuid(), name: z.string().trim().min(1).max(100), theme,
});
export const memoryTemplateList = z.array(memoryTemplate);
export type MemoryTemplate = z.infer<typeof memoryTemplate>;
export const memoryArTarget = z.object({
  imageUrl: z.url({ protocol: /^https$/ }), manifestUrl: z.url({ protocol: /^https$/ }), expiresAt: z.iso.datetime({ offset: true }),
});

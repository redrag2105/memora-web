import { z } from "zod";

export const atelierTopics = {
  engraving: "Text engraving",
  shape: "Shape & profile",
  stone: "Stone placement",
  size: "Custom size",
} as const;

export const atelierBriefSchema = z.strictObject({
  prompt: z.string().max(1200),
  topic: z.enum(["engraving", "shape", "stone", "size"]).optional(),
  customSize: z.string().max(32).optional(),
});

export type AtelierBrief = z.infer<typeof atelierBriefSchema>;
export const emptyAtelierBrief: AtelierBrief = { prompt: "" };
export const hasAtelierBrief = ({ prompt, topic, customSize }: AtelierBrief) => Boolean(prompt.trim() || topic || customSize);

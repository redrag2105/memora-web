import { z } from "zod";

export const memoryMediaItemsSchema = z.array(z.object({
  id: z.uuid(), kind: z.enum(["AUDIO", "VIDEO"]), title: z.string().max(400).optional(),
})).max(200);

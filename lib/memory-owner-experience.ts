import { z } from "zod";
import { memoryArScan } from "./memory-recipient.ts";

export const memoryOwnerExperience = z.discriminatedUnion("state", [
  z.object({ state: z.literal("locked") }),
  z.object({ state: z.literal("ready"), audio: z.boolean(), view: memoryArScan, scan: memoryArScan.optional() }),
]);

import { z } from "zod";
import { memoryArScan, memoryArScanWithModel } from "./memory-recipient.ts";

export const memoryOwnerExperience = z.discriminatedUnion("state", [
  z.object({ state: z.literal("locked") }),
  z.object({ state: z.literal("ready"), audio: z.boolean(), view: memoryArScan, scan: memoryArScanWithModel.optional(),
    scanUnavailable: z.enum(["missing", "pending", "unavailable"]).optional() }),
]);

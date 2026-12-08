import { z } from "zod";

export const retailCarePlanCode = "POLISHING_3Y";
export const retailCarePlanLabel = "3-year polishing plan";
export const retailCarePlanQuote = z.strictObject({ code: z.literal(retailCarePlanCode), fee: z.int().positive() });

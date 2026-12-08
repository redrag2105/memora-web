import { z } from "zod";

export const dataRightsTypes = {
  EXPORT_DATA: "Export my personal data",
  DELETE_PERSONALIZATION_DATA: "Delete my personalization data",
  DELETE_DIGITAL_MEMORY: "Delete my Digital Memory",
  REVOKE_SHARED_ACCESS: "Revoke shared access",
} as const;
export const dataRightsRequest = z.strictObject({
  requestId: z.uuidv4(), requestType: z.enum(Object.keys(dataRightsTypes) as (keyof typeof dataRightsTypes)[]),
});

export const dataRightsReceipt = z.object({
  caseId: z.uuid(), requestNo: z.string().min(1).max(100), requestType: dataRightsRequest.shape.requestType,
});

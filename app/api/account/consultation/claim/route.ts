import { claimGuestConsultations, readConsultationClaimAccount } from "../../../../../server/consultation-claim.ts";

export const maxDuration = 36;
export const GET = readConsultationClaimAccount;
export const POST = claimGuestConsultations;

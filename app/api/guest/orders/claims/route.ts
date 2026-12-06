import { readClaimWorkspace, updateClaimWorkspace } from "../../../../../server/account/claim-workspace.ts";

export const maxDuration = 60;
export const GET = (request: Request) => readClaimWorkspace(request, "guest");
export const POST = (request: Request) => updateClaimWorkspace(request, "guest");

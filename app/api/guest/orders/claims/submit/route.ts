import { submitOrderClaim } from "../../../../../../server/account/claim-submission.ts";

export const maxDuration = 35;
export const POST = (request: Request) => submitOrderClaim(request, "guest");

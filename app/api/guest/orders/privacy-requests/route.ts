import { submitDataRightsRequest } from "../../../../../server/account/data-rights.ts";

export const POST = (request: Request) => submitDataRightsRequest(request, "guest");

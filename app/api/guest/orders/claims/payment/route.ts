import { claimPaymentRoute } from "../../../../../../server/account/claim-payment.ts";

export const GET = (request: Request) => claimPaymentRoute(request, "guest");
export const POST = GET;

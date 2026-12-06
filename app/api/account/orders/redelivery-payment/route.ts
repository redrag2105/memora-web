import { redeliveryPaymentRoute } from "../../../../../server/account/redelivery-payment.ts";

export function GET(request: Request) { return redeliveryPaymentRoute(request, "account"); }
export const POST = GET;

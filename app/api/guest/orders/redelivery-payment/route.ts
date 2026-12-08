import { redeliveryPaymentRoute } from "../../../../../server/account/redelivery-payment.ts";

export function GET(request: Request) { return redeliveryPaymentRoute(request, "guest"); }
export const POST = GET;

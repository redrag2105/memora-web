import { orderPaymentRoute } from "../../../../../server/account/order-payment.ts";

export function GET(request: Request) { return orderPaymentRoute(request, "account"); }
export function POST(request: Request) { return orderPaymentRoute(request, "account"); }

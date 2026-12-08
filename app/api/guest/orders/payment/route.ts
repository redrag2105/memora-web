import { orderPaymentRoute } from "../../../../../server/account/order-payment.ts";

export function GET(request: Request) { return orderPaymentRoute(request, "guest"); }
export function POST(request: Request) { return orderPaymentRoute(request, "guest"); }

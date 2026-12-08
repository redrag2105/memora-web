import { pickupOrderQrRoute } from "../../../../../server/account/pickup-order-qr.ts";

export function POST(request: Request) { return pickupOrderQrRoute(request, "account"); }

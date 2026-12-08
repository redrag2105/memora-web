import { deliveryQrRoute } from "../../../../../server/account/delivery-qr.ts";

export function POST(request: Request) { return deliveryQrRoute(request, "account"); }

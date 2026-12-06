import { deliveryRecipientChangeRoute } from "../../../../../server/account/delivery-recipient-change.ts";

export function GET(request: Request) { return deliveryRecipientChangeRoute(request, "account"); }
export const POST = GET;

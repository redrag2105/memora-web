import { placeCartOrder } from "../../../../../server/cart/place-order.ts";

export function POST(request: Request) {
  return placeCartOrder(request, "account");
}

import { deliveryAddressLookup } from "../../../../../server/account/delivery-address-lookup.ts";

export function POST(request: Request) {
  return deliveryAddressLookup(request, "guest-cart");
}

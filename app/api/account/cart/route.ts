import { readAccountCart, reviewAccountCart } from "../../../../server/cart-claim.ts";

export const GET = readAccountCart;
export function POST(request: Request) {
  return reviewAccountCart(request);
}

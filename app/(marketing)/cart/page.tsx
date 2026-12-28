import { CartPage } from "@/components/cart/cart-page";
import { multiRingCheckoutEnabled } from "@/server/cart/multi-ring-capability";

export default function Page() {
  return <CartPage multiRingEnabled={multiRingCheckoutEnabled()} />;
}

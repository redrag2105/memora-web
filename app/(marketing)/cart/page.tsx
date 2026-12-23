import { CartPage } from "@/components/cart/cart-page";
import { checkoutPhonePreviewEnabled } from "@/server/cart/checkout-phone-preview";
import { multiRingCheckoutEnabled } from "@/server/cart/multi-ring-capability";

export default function Page() {
  return <CartPage phonePreview={checkoutPhonePreviewEnabled()} multiRingEnabled={multiRingCheckoutEnabled()} />;
}

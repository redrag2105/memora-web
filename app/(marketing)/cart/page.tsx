import { CartPage } from "@/components/cart/cart-page";
import { checkoutPhonePreviewEnabled } from "@/server/cart/checkout-phone-preview";

export default function Page() {
  return <CartPage phonePreview={checkoutPhonePreviewEnabled()} />;
}

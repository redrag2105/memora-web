import { CartWorkspace } from "@/components/cart/cart-workspace";
import { checkoutPhonePreviewEnabled } from "@/server/cart/checkout-phone-preview";
import { multiRingCheckoutEnabled } from "@/server/cart/multi-ring-capability";
import { isGuestOrdersEnabled } from "@/server/guest/config";

export default function Page() {
  return <CartWorkspace phonePreview={checkoutPhonePreviewEnabled()} multiRingEnabled={multiRingCheckoutEnabled()}
    guestOrdersEnabled={isGuestOrdersEnabled()} />;
}

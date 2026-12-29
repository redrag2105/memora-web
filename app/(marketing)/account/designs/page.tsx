import type { Metadata } from "next";
import { CartWorkspace } from "@/components/cart/cart-workspace";
import { checkoutPhonePreviewEnabled } from "@/server/cart/checkout-phone-preview";
import { multiRingCheckoutEnabled } from "@/server/cart/multi-ring-capability";
import { isGuestOrdersEnabled } from "@/server/guest/config";

export const metadata: Metadata = { title: "My Designs | Memora", robots: { index: false, follow: false } };

export default function MyDesignsPage() {
  return <CartWorkspace entry="designs" phonePreview={checkoutPhonePreviewEnabled()} multiRingEnabled={multiRingCheckoutEnabled()}
    guestOrdersEnabled={isGuestOrdersEnabled()} />;
}

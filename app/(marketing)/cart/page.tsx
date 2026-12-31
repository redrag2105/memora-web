import { redirect } from "next/navigation";
import { CartPage } from "@/components/cart/cart-page";
import { checkoutPhonePreviewEnabled } from "@/server/cart/checkout-phone-preview";
import { multiRingCheckoutEnabled } from "@/server/cart/multi-ring-capability";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { tab, checkout, view, design, resume } = await searchParams;
  if (tab === "deposit") {
    const query = new URLSearchParams();
    if (view === "guest") query.set("view", "guest");
    if (typeof checkout === "string" && checkout) query.set("order", checkout);
    redirect(query.size ? `/orders?${query}` : "/orders");
  }
  if (tab === "designs") {
    const query = new URLSearchParams();
    if (typeof design === "string") query.set("design", design);
    if (resume === "1") query.set("resume", resume);
    redirect(query.size ? `/account/designs?${query}` : "/account/designs");
  }
  return <CartPage phonePreview={checkoutPhonePreviewEnabled()} multiRingEnabled={multiRingCheckoutEnabled()} />;
}

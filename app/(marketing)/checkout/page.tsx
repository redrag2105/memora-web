import { CheckoutPage } from "@/components/cart/checkout-page";
import { exactCheckoutDraftIds } from "@/lib/catalog/studio-retail";
import { redirect } from "next/navigation";
import { publicRingTemplateIdSchema } from "@/lib/catalog/public-catalog";
import { CheckoutDeposit } from "@/components/cart/checkout-deposit";
import { checkoutPhonePreviewEnabled } from "@/server/cart/checkout-phone-preview";

export const metadata = { title: "Checkout | Memora" };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ ring?: string | string[]; purchase?: string | string[]; resume?: string | string[]; from?: string | string[];
    deposit?: string | string[]; scope?: string | string[] }>;
}) {
  const query = await searchParams;
  if (query.deposit !== undefined) {
    const orderId = publicRingTemplateIdSchema.safeParse(query.deposit).data;
    if (!orderId || query.ring || query.purchase) redirect("/orders?view=guest");
    const scope = query.scope === "account" ? "account" : "guest";
    return <CheckoutDeposit key={`${scope}:${orderId}`} orderId={orderId} scope={scope} />;
  }
  const ids = Array.isArray(query.ring) ? query.ring : query.ring ? [query.ring] : [];
  const ringIds = exactCheckoutDraftIds(ids);
  if (ids.length && ringIds.length !== ids.length) redirect("/cart");
  const purchase = typeof query.purchase === "string" ? query.purchase : undefined;
  if (query.purchase !== undefined && (!purchase || ringIds.length)) redirect("/cart");
  if ((query.from === "designs" || query.from === "studio") && !purchase && ringIds.length !== 1) redirect("/cart");
  return <CheckoutPage key={purchase ? `studio:${purchase}` : ringIds.join(":")} ringIds={ringIds} purchase={purchase}
    phonePreview={checkoutPhonePreviewEnabled()}
    pickupStore={{
      address: process.env.OPERATIONS_DELIVERY_STORE_ADDRESS?.trim() || process.env.MEMORA_STORE_ADDRESS?.trim(),
      phone: process.env.OPERATIONS_DELIVERY_STORE_PHONE?.trim() || process.env.MEMORA_STORE_PHONE?.trim(),
    }}
    resumeGuest={!purchase && ringIds.length > 0 && query.resume === "guest"}
    origin={purchase || query.from === "studio" ? "studio" : query.from === "designs" ? "designs" : undefined} />;
}

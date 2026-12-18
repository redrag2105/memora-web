import { CheckoutPage } from "@/components/cart/checkout-page";
import { exactCheckoutDraftIds } from "@/lib/catalog/studio-retail";
import { redirect } from "next/navigation";
import { publicRingTemplateIdSchema } from "@/lib/catalog/public-catalog";
import { CheckoutDeposit } from "@/components/cart/checkout-deposit";

export const metadata = { title: "Checkout | Memora" };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ ring?: string | string[]; purchase?: string | string[]; resume?: string | string[]; from?: string | string[]; deposit?: string | string[] }>;
}) {
  const query = await searchParams;
  if (query.deposit !== undefined) {
    const orderId = publicRingTemplateIdSchema.safeParse(query.deposit).data;
    if (!orderId || query.ring || query.purchase) redirect("/order-status?view=guest");
    return <CheckoutDeposit key={orderId} orderId={orderId} />;
  }
  const ids = Array.isArray(query.ring) ? query.ring : query.ring ? [query.ring] : [];
  const ringIds = exactCheckoutDraftIds(ids);
  if (ids.length && ringIds.length !== ids.length) redirect("/cart");
  const purchase = typeof query.purchase === "string" ? query.purchase : undefined;
  return <CheckoutPage key={purchase ? `studio:${purchase}` : ringIds.join(":")} ringIds={ringIds} purchase={purchase}
    resumeGuest={!purchase && ringIds.length > 0 && query.resume === "guest"}
    origin={purchase || query.from === "studio" ? "studio" : undefined} />;
}

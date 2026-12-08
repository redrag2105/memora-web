import { CheckoutPage } from "@/components/cart/checkout-page";
import { studioCartDraftIds } from "@/lib/catalog/studio-retail";

export const metadata = { title: "Checkout | Memora" };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ ring?: string | string[]; purchase?: string | string[]; resume?: string | string[]; from?: string | string[] }>;
}) {
  const query = await searchParams;
  const ids = Array.isArray(query.ring) ? query.ring : query.ring ? [query.ring] : [];
  const normalized = studioCartDraftIds(ids);
  const ringIds = normalized.length === ids.length ? normalized : [];
  const purchase = typeof query.purchase === "string" ? query.purchase : undefined;
  return <CheckoutPage key={purchase ? `studio:${purchase}` : ringIds.join(":")} ringIds={ringIds} purchase={purchase}
    resumeGuest={!purchase && ringIds.length > 0 && query.resume === "guest"}
    origin={purchase || query.from === "studio" ? "studio" : undefined} />;
}

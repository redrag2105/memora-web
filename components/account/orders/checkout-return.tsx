import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { depositCartHref } from "@/lib/orders/mainflow";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { OrderMessage } from "./order-access";

export function CheckoutReturn({ guest, checkout, pending }: { guest: boolean; checkout: string; pending: boolean }) {
  const router = useRouter();
  const href = depositCartHref(guest, checkout);
  useEffect(() => {
    if (pending) router.replace(href);
  }, [href, pending, router]);
  return <OrderMessage guest={guest} scene="empty" title={pending ? <>Awaiting <em>deposit</em></> : <>Order <em>unavailable</em></>}
    description="Only purchases with a confirmed deposit appear in Orders.">
    <StorefrontLink href={href}>View pending deposits</StorefrontLink>
  </OrderMessage>;
}

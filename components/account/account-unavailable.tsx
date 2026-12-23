import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CustomerRecovery } from "@/components/ui/customer-page";
import { Button } from "@/components/ui/button";

export function AccountUnavailable({ title }: { title: string }) {
  return <CustomerRecovery title={title} description="This service is temporarily unavailable. You can still browse the collection and return later.">
    <Button asChild variant="customer-primary" size="customer"><Link href="/collection">Browse collections</Link></Button>
  </CustomerRecovery>;
}

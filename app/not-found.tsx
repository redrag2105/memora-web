import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { CustomerRecovery } from "@/components/ui/customer-page";

export default function NotFound() {
  return <CustomerRecovery title="Page not found" description="This page may have moved or the link may be out of date.">
    <Button asChild variant="customer-primary" size="customer"><Link href="/collection">Explore collection</Link></Button>
    <Button asChild variant="customer-tertiary" size="customer"><Link href="/">Return home</Link></Button>
  </CustomerRecovery>;
}

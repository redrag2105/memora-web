import { myDesignsPath } from "@/lib/my-designs-location";
import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./studio-gate.module.css";

export function GatewayDrafts({ disabled }: { disabled: boolean }) {
  if (disabled) return <Button type="button" variant="customer-secondary" size="customer" disabled className={styles.draftTrigger}>
    <Bookmark size={16} aria-hidden /> My Designs
  </Button>;

  return <Button asChild variant="customer-secondary" size="customer" className={styles.draftTrigger}>
    <StorefrontLink href={myDesignsPath}><Bookmark size={16} aria-hidden /> My Designs</StorefrontLink>
  </Button>;
}

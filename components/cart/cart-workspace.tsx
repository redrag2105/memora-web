"use client";

import { useSearchParams } from "next/navigation";
import { MyDesigns } from "@/components/account/my-designs";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Plus } from "lucide-react";
import { CartPage } from "./cart-page";
import { CartLayout } from "./cart-layout";
import { CartWorkspaceContext, type BagTab } from "./cart-workspace-navigation";
import { AwaitingDeposit } from "./awaiting-deposit";
import styles from "./cart-workspace.module.css";

export function CartWorkspace({ phonePreview, multiRingEnabled, guestOrdersEnabled, entry = "bag" }: {
  phonePreview: boolean; multiRingEnabled: boolean; guestOrdersEnabled: boolean; entry?: BagTab;
}) {
  const search = useSearchParams();
  const requested = search.get("tab");
  const tab = entry === "designs" ? "designs" : requested === "deposit" || requested === "designs" ? requested : "bag";
  const panel = tab === "deposit" ? <AwaitingDeposit guestEnabled={guestOrdersEnabled} /> : tab === "designs" ? <>
    <div className={styles.panelHeading}>
      <div><h2>My Designs</h2><p>Find your saved designs and continue where you left off.</p></div>
      <Button asChild variant="customer-primary" size="customer">
        <StorefrontLink href="/design">Start a design <Plus aria-hidden /></StorefrontLink>
      </Button>
    </div>
    <MyDesigns />
  </> : null;

  return <CartWorkspaceContext.Provider value={tab}>
    <CartPage phonePreview={phonePreview} multiRingEnabled={multiRingEnabled} />
    {panel && <CartLayout items={null} workspaceContent={panel} />}
  </CartWorkspaceContext.Provider>;
}

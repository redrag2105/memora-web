"use client";

import { useSearchParams } from "next/navigation";
import { MyDesigns } from "./my-designs";
import { MyDesignsSkeleton } from "./my-designs-loading";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Plus } from "lucide-react";
import { CartPage } from "./cart-page";
import { CartLayout, CartSkeleton } from "./cart-layout";
import { CartWorkspaceContext, type BagTab } from "./cart-workspace-navigation";
import { AwaitingDeposit, DepositHeading, DepositLoading } from "./awaiting-deposit";
import styles from "./cart-workspace.module.css";

function workspaceTab(requested?: string | null): BagTab {
  return requested === "designs" || requested === "deposit" ? requested : "bag";
}

function SavedDesignsHeading() {
  return <div className={styles.panelHeading}>
    <div><h2>My Designs</h2><p>Find your saved designs and continue where you left off.</p></div>
    <Button asChild variant="customer-primary" size="customer">
      <StorefrontLink href="/design">Start a design <Plus aria-hidden /></StorefrontLink>
    </Button>
  </div>;
}

export function CartWorkspaceLoading({ tab, studioReturn }: { tab?: string | null; studioReturn?: string | null }) {
  const active = workspaceTab(tab);
  return <CartWorkspaceContext.Provider value={active}>
    {active === "bag" ? <CartSkeleton studioReturn={studioReturn} /> : <CartLayout loading items={null} workspaceContent={
      active === "deposit" ? <><DepositHeading /><DepositLoading /></> : <><SavedDesignsHeading /><MyDesignsSkeleton /></>
    } />}
  </CartWorkspaceContext.Provider>;
}

export function CartWorkspace({ phonePreview, multiRingEnabled, guestOrdersEnabled }: {
  phonePreview: boolean; multiRingEnabled: boolean; guestOrdersEnabled: boolean;
}) {
  const search = useSearchParams();
  const tab = workspaceTab(search.get("tab"));
  const panel = tab === "deposit" ? <AwaitingDeposit guestEnabled={guestOrdersEnabled} /> : tab === "designs" ? <>
    <SavedDesignsHeading />
    <MyDesigns />
  </> : null;

  return <CartWorkspaceContext.Provider value={tab}>
    <CartPage phonePreview={phonePreview} multiRingEnabled={multiRingEnabled} />
    {panel && <CartLayout items={null} workspaceContent={panel} />}
  </CartWorkspaceContext.Provider>;
}

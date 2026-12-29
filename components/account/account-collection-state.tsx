import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { CustomerState } from "@/components/ui/customer-feedback";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { accountSignInHref } from "@/lib/account-destination";
import { guestOrderSyncHref } from "@/lib/guest-order-sync";
import type { CollectionIssue } from "@/lib/customer-collection";

export function AccountCollectionState({ collection, issue, returnTo, titleRef, retrying, onRetry }: {
  collection: "orders" | "Memory cards";
  issue: CollectionIssue;
  returnTo: string;
  titleRef?: Ref<HTMLHeadingElement>;
  retrying: boolean;
  onRetry: () => void;
}) {
  if (issue === "guest-sync") return (
    <CustomerState titleRef={titleRef} appearance="story" artwork={collection === "Memory cards" ? "memory" : "ring"} title="Bring your orders together."
      description="Review and link your previous guest purchases to your Memora account.">
      <Button asChild variant="editorial-ivory" size="customer">
        <StorefrontLink href={guestOrderSyncHref(returnTo)}>Review guest orders</StorefrontLink>
      </Button>
    </CustomerState>
  );
  if (issue === "signed-out") return (
    <CustomerState titleRef={titleRef} appearance="story" artwork={collection === "Memory cards" ? "memory" : "ring"}
      title={collection === "Memory cards" ? "Your memories" : `Sign in to view your ${collection}.`}
      description={collection === "Memory cards" ? "Sign in to open the photos, messages and recordings saved with your rings." : "Sign in to your Memora account to continue."}>
      <Button asChild variant="editorial-midnight" size="customer">
        <StorefrontLink href={accountSignInHref(returnTo)}>Sign in</StorefrontLink>
      </Button>
    </CustomerState>
  );
  const identity = issue === "identity";
  const forbidden = issue === "forbidden";
  return (
    <CustomerState titleRef={titleRef} appearance="story" artwork={collection === "Memory cards" ? "memory" : "ring"} error={!identity}
      title={identity ? "We couldn't find your customer record." : forbidden ? `This account can't view these ${collection}.` : `We couldn't load your ${collection}.`}
      description={identity ? "Sign out from your account page and sign in again. Contact us if your customer record is still missing."
        : forbidden ? "If you think you should have access, contact us for help."
          : issue === "network" ? "Check your connection and try again." : "Please try again in a moment."}>
      {!forbidden && <Button type="button" variant="customer-secondary" size="customer" pending={retrying}
        pendingLabel="Checking…" onClick={onRetry}>{identity ? "Check access again" : "Try again"}</Button>}
      {identity && <Button asChild variant="customer-tertiary" size="customer"><StorefrontLink href="/profile">Open my account</StorefrontLink></Button>}
    </CustomerState>
  );
}

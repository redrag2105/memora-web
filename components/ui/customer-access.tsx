import type { ComponentProps, ReactNode } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { buttonVariants } from "./button";
import { CustomerState } from "./customer-feedback";

export function CustomerAccess({ artwork, title, description, href, onNavigate, titleRef, children, actionLabel = "Sign in" }: {
  artwork?: "memory" | "ring";
  title: string;
  description: string;
  href: string;
  actionLabel?: string;
  onNavigate?: () => void;
  titleRef?: ComponentProps<"h2">["ref"];
  children?: ReactNode;
}) {
  return <CustomerState appearance="story" artwork={artwork} title={title} titleRef={titleRef} description={description}>
    <Link href={href} onNavigate={onNavigate}
      className={buttonVariants({ variant: "customer-primary", size: "customer", className: "px-5" })}>
      {actionLabel}
    </Link>
    {children}
  </CustomerState>;
}

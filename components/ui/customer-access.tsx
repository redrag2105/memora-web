import type { ComponentProps, ReactNode } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "./button";
import { CustomerState } from "./customer-feedback";

export function CustomerAccess({ title, description, href, onNavigate, titleRef, children, actionLabel = "Sign in" }: {
  title: string;
  description: string;
  href: string;
  actionLabel?: string;
  onNavigate?: () => void;
  titleRef?: ComponentProps<"h2">["ref"];
  children?: ReactNode;
}) {
  return <CustomerState title={title} titleRef={titleRef} description={description}>
    <Link href={href} onNavigate={onNavigate}
      className={buttonVariants({ variant: "customer-primary", size: "customer", className: "px-5" })}>
      {actionLabel} <ArrowRight aria-hidden />
    </Link>
    {children}
  </CustomerState>;
}

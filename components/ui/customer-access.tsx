import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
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
      className={buttonVariants({ variant: "customer-primary", size: "customer", className: "rounded-full px-5" })}>
      {actionLabel} <ArrowRight aria-hidden />
    </Link>
    {children}
  </CustomerState>;
}

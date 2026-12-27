import Image from "next/image";
import { ArrowUpRight, PackageSearch } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { OrderTide } from "./order-tide";
import s from "./order-access.module.css";

export function OrderAccessScene({ children }: { children: ReactNode }) {
  return <section className={s.scene}>
    <OrderTide orderId="access" className={s.tide} />
    <div className={s.art} aria-hidden="true">
      <Image className={s.signet} src="/showcase/atelier/yellow-signet.webp" width={549} height={585} alt="" unoptimized loading="eager" />
      <span className={s.silk} />
      <Image className={s.bypass} src="/showcase/atelier/rose-bypass.webp" width={551} height={585} alt="" unoptimized />
    </div>
    <div className={s.content}>{children}</div>
  </section>;
}

export function OrderAccessHeading({ heading, children, description }: {
  heading?: Ref<HTMLHeadingElement>; children: ReactNode; description: string;
}) {
  return <header>
    <h1 ref={heading} tabIndex={-1} className={s.title}>{children}</h1>
    <p className={s.intro}>{description}</p>
  </header>;
}

export function OrdersSignIn({ heading, signInHref, guestHref, detail }: {
  heading: Ref<HTMLHeadingElement>; signInHref: string; guestHref?: string; detail: boolean;
}) {
  return <OrderAccessScene>
    <OrderAccessHeading heading={heading} description={detail
      ? "Sign in to see the details, payments and delivery updates for this order."
      : "Sign in to follow your rings from the first payment to delivery."}>
      {detail ? <>Your <em>order</em></> : <>My <em>orders</em></>}
    </OrderAccessHeading>
    <div className={s.actions}>
      <StorefrontLink className={s.primary} href={signInHref}>
        Sign in <span><ArrowUpRight aria-hidden size={20} /></span>
      </StorefrontLink>
      {guestHref && <StorefrontLink className={s.secondary} href={guestHref} prefetch={false}>
        <PackageSearch aria-hidden size={19} /> Track a guest order
      </StorefrontLink>}
    </div>
  </OrderAccessScene>;
}

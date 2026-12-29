import Image from "next/image";
import { ArrowUpRight, PackageSearch, RefreshCw } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { OrderTide } from "./order-tide";
import s from "./order-access.module.css";

type Scene = "empty" | "access" | "interrupted" | "linked";

export function OrderAccessScene({ children, scene }: { children: ReactNode; scene?: Scene }) {
  const metal = scene === "interrupted" ? "white" : scene === "linked" ? "rose" : "yellow";
  return <section className={s.scene} data-order-scene={scene}>
    <OrderTide orderId="access" className={s.tide} />
    <div className={s.art} aria-hidden="true">
      <Image className={s.signet} src={`/image/order-rings/showroom/signet-${metal}.webp`} width={548} height={548} alt="" unoptimized loading="eager" />
      <span className={s.silk} />
      {scene !== "interrupted" && <Image className={s.band} src={scene === "linked" ? "/image/order-rings/showroom/bar-yellow.webp" : "/image/order-rings/showroom/bar-rose.webp"} width={567} height={567} alt="" unoptimized />}
    </div>
    <div className={s.content}>{children}</div>
  </section>;
}

export function OrderMessage({ scene, guest, detail, heading, title, description, children, footer }: {
  scene: Scene; guest?: boolean; detail?: boolean; heading?: Ref<HTMLHeadingElement>;
  title: ReactNode; description: string; children: ReactNode; footer?: ReactNode;
}) {
  return <OrderAccessScene scene={scene}>
    <p className={s.context}>{guest ? "Guest orders" : detail ? "Order details" : "My orders"}</p>
    <h1 ref={heading} tabIndex={-1} className={s.title}>{title}</h1>
    <p className={s.intro} role={scene === "interrupted" ? "alert" : "status"}>{description}</p>
    <div className={s.choices}>{children}</div>
    {footer && <div className={s.footer}>{footer}</div>}
  </OrderAccessScene>;
}

export function OrderRetry({ onClick, pending, children = "Try again" }: {
  onClick: () => void; pending?: boolean; children?: ReactNode;
}) {
  return <button type="button" onClick={onClick} disabled={pending} aria-busy={pending}>
    {pending ? "Checking…" : children}<span><RefreshCw size={18} aria-hidden /></span>
  </button>;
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

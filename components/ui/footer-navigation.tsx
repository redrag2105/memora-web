import { StorefrontLink } from "./storefront-link";

export type FooterLink = { href: string; label: string };
export const footerCopyright = "© 2026 Memora";

export function FooterLinkGroup({ title, links, className, target }: {
  title: string; links: readonly FooterLink[]; className?: string; target?: "_blank";
}) {
  return <nav aria-label={title} className={className}>
    <p>{title}</p>
    <ul>
      {links.map(({ href, label }) => <li key={href}>
        <StorefrontLink href={href} target={target} rel={target ? "noopener" : undefined}
          aria-label={target ? `${label} (opens in a new tab)` : undefined}>{label}</StorefrontLink>
      </li>)}
    </ul>
  </nav>;
}

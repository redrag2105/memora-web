"use client";

import { ChevronDown, ChevronRight, Headphones, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { companionHelp } from "@/lib/ui/concierge-context";
import { cn } from "@/lib/utils";
import styles from "./consultation-chat.module.css";

const supportAction = "min-h-13 w-full min-w-0 justify-start gap-2.5 rounded-xl px-3 text-left font-semibold";
const supportIcon = "grid size-7 shrink-0 place-items-center rounded-lg";

export function CompanionHelp({ path, step, aiEnabled, tips, onTips, onChat, onTeam, onNavigate }: {
  path: string; step?: string; aiEnabled: boolean; tips: boolean;
  onTips: (enabled: boolean) => void; onChat: () => void; onTeam: () => void; onNavigate: () => void;
}) {
  const row = "flex min-h-12 w-full items-center justify-between gap-3 border-b border-ring-accent/30 px-2 py-2 text-left text-sm font-semibold text-ring-primary hover:bg-ring-background-warm";
  return <>
    <div className={`${styles.scrollArea} min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5`}>
      <h3 className="font-serif text-xl leading-tight font-semibold">Quick guides</h3>
      <ul className="mt-2">
        {companionHelp(path, step).map((action) => <li key={action.label}>
          {"href" in action ? <StorefrontLink href={action.href} prefetch={false} onNavigate={onNavigate} className={row}>
            {action.label}<ChevronRight size={16} className="shrink-0 text-customer-warning" aria-hidden />
          </StorefrontLink> : <details className={styles.disclosure}>
            <summary className={`${row} cursor-pointer list-none`}>
              {action.label}<ChevronDown size={16} className="shrink-0 text-customer-warning" aria-hidden />
            </summary>
            <p className="px-2 py-3 text-sm leading-relaxed text-customer-muted">{action.explanation}</p>
          </details>}
        </li>)}
      </ul>
      <div className={cn("mt-5 grid gap-2.5", aiEnabled && "grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))]")}>
        {aiEnabled ? <Button type="button" variant="customer-primary" size="customer" className={supportAction} onClick={onChat}>
          <span className={cn(supportIcon, "bg-white/12")}><MessageCircle aria-hidden /></span>
          <span className="min-w-0 flex-1">Chat with AI</span>
          <ChevronRight className="size-3.5 opacity-75" aria-hidden />
        </Button> : <p className="text-sm text-customer-muted">AI chat is currently unavailable.</p>}
        <Button type="button" variant="customer-secondary" size="customer"
          className={cn(supportAction, "border-ring-accent/45 bg-transparent hover:bg-ring-background-warm")} onClick={onTeam}>
          <span className={cn(supportIcon, "bg-ring-accent/12 text-customer-warning")}><Headphones aria-hidden /></span>
          <span className="min-w-0 flex-1">Contact staff</span>
          <ChevronRight className="size-3.5 text-customer-warning" aria-hidden />
        </Button>
      </div>
    </div>
    <label className={`${styles.conciergeFooter} flex min-h-12 shrink-0 cursor-pointer items-center gap-2 border-t px-4 text-sm sm:px-5`}>
      <input type="checkbox" className="size-4 accent-ring-primary" checked={tips} onChange={(event) => onTips(event.target.checked)} />
      Show contextual tips
    </label>
  </>;
}

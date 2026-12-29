"use client";

import { ChevronLeft, Gem, Headphones, Mail, Phone, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Component, lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStorefrontSupport } from "@/components/ui/storefront-support";
import { companionReturn, conciergeContext, conciergeRoute } from "@/lib/ui/concierge-context";
import { storeContactLink } from "@/lib/ui/storefront-links";
import { ConciergeEntry } from "./concierge-entry";
import { ConciergeMascot } from "./concierge-mascot";
import { CompanionHelp } from "./companion-help";
import { useCompanionGreeting } from "./use-companion-greeting";
import styles from "./consultation-chat.module.css";

const ConsultationWorkspace = lazy(() => import("./consultation-workspace").then(({ ConsultationWorkspace }) => ({ default: ConsultationWorkspace })));
const contactAction = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-full justify-start whitespace-normal text-left wrap-anywhere" });
const supportTitle = { help: "How can we help?", ai: "MEMORA AI chat", team: "Contact our team" } as const;

export function ConsultationLauncher({ accountEnabled, guestEnabled, children }: {
  accountEnabled: boolean; guestEnabled: boolean; children: ReactNode;
}) {
  const pathname = usePathname();
  const route = conciergeRoute(pathname);
  const contact = useStorefrontSupport();
  const aiEnabled = accountEnabled || guestEnabled;
  const available = Boolean(route);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [mode, setMode] = useState<"help" | "ai" | "team">("help");
  const [teamReturn, setTeamReturn] = useState<"help" | "ai">("help");
  const [aiStarted, setAiStarted] = useState(false);
  const [returnGreetingPath, setReturnGreetingPath] = useState<string>();
  const [mutedPath, setMutedPath] = useState<string>();
  const [screen, setScreen] = useState<{ path: string; product?: { id: string; name: string }; step?: string }>();
  const opener = useRef<HTMLElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const page = screen?.path === pathname ? screen : undefined;
  const product = page?.product;
  const context = conciergeContext(pathname, product?.id.toLowerCase() === pathname.split("/").filter(Boolean).at(-1)?.toLowerCase() ? product : undefined, page?.step);
  const contextActive = mutedPath !== pathname;
  const visible = available && open;
  const hint = useCompanionGreeting(pathname, available && !visible && returnGreetingPath !== pathname);

  if (returnGreetingPath !== undefined && returnGreetingPath !== pathname) {
    setReturnGreetingPath(undefined);
  }

  useEffect(() => {
    if (!available || (route !== "product" && route !== "studio" && pathname !== "/checkout")) return;
    const surface = document.getElementById("storefront-content") ?? document.body;
    let frame = 0;
    function readContext() {
      frame = 0;
      const productNode = route === "product" ? surface.querySelector<HTMLElement>("[data-concierge-product]") : null;
      const name = productNode?.dataset.conciergeProduct;
      const id = productNode?.dataset.conciergeTemplate;
      const product = name && id ? { id, name } : undefined;
      const step = route === "studio" ? surface.querySelector<HTMLElement>(
        "[data-luminous-atelier][data-design-step], [data-pavilion-stage][data-design-step]")?.dataset.designStep ??
        (surface.querySelector("[data-creation-state]") ? "shape" : undefined)
        : surface.querySelector<HTMLElement>("[data-checkout-stage]")?.dataset.checkoutStage;
      setScreen((previous) => previous?.path === pathname && previous?.step === step &&
        previous?.product?.id === product?.id && previous?.product?.name === product?.name
        ? previous : { path: pathname, product, step });
    }
    readContext();
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(readContext);
    });
    observer.observe(surface, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["data-design-step", "data-creation-state", "data-concierge-product", "data-concierge-template", "data-checkout-stage"] });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [available, pathname, route]);

  useEffect(() => {
    if (!visible) return;
    const viewport = window.visualViewport;
    const surface = panel.current;
    if (!viewport || !surface) return;
    function fit() {
      if (!viewport || !surface) return;
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      surface.toggleAttribute("data-concierge-keyboard", inset > 100 && viewport.scale === 1);
    }
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      surface.removeAttribute("data-concierge-keyboard");
    };
  }, [visible]);

  function dismissGreeting() {
    hint.dismiss();
    setReturnGreetingPath(undefined);
  }

  function show(trigger: HTMLElement, target: "help" | "ai" = "help") {
    if (!available) return;
    opener.current = trigger;
    dismissGreeting();
    changeMode(target === "ai" && aiEnabled ? "ai" : "help");
    setStarted(true);
    setOpen(true);
    requestAnimationFrame(() => {
      if (panel.current && !panel.current.inert) panel.current.focus({ preventScroll: true });
    });
  }

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) {
      if (mode === "ai" && hint.tips && (route === "discovery" || route === "product" || route === "gate")) setReturnGreetingPath(pathname);
      requestAnimationFrame(() => {
        const trigger = opener.current;
        (trigger?.isConnected && trigger.getClientRects().length ? trigger : launcher.current)?.focus({ preventScroll: true });
      });
    }
  }

  function changeMode(next: "help" | "ai" | "team") {
    if (next === "ai") setAiStarted(true);
    if (next === "team") setTeamReturn(mode === "ai" ? "ai" : "help");
    setMode(next);
    panel.current?.focus({ preventScroll: true });
  }

  const invitation = hint.message?.mode === "invitation" ? hint.message : undefined;
  const greeting = hint.tips && returnGreetingPath === pathname ? companionReturn : hint.message?.text;
  return <ConciergeEntry.Provider value={{ id, open: visible, show }}>
    {children}
    {available && <div className={styles.launcherGroup} data-concierge-surface="" data-context={route} hidden={visible}>
      {greeting && <div key={pathname} className={styles.greeting} data-invitation={Boolean(invitation) || undefined}>
        {invitation ? <div className="min-w-0 py-3 pl-3.5">
          <p className="text-sm font-semibold">{invitation.title}</p>
          <p className="mt-0.5 text-sm text-customer-muted">{invitation.text}</p>
          <StorefrontLink href={invitation.action.href} onNavigate={dismissGreeting} prefetch={false}
            className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">{invitation.action.label}</StorefrontLink>
        </div> : <button type="button" className="min-h-11 rounded-lg px-3 py-2 text-left text-sm leading-snug font-medium hover:bg-ring-background-warm"
          onClick={(event) => show(event.currentTarget)}>{greeting}</button>}
        <Button type="button" variant="customer-icon" size="customer-icon" aria-label="Dismiss greeting" onClick={() => {
          dismissGreeting();
          launcher.current?.focus({ preventScroll: true });
        }}><X size={15} aria-hidden /></Button>
      </div>}
      <button ref={launcher} type="button" aria-label="Open MEMORA support" aria-haspopup="dialog"
        aria-expanded={visible} aria-controls={started ? id : undefined} className={styles.launcher}
        onClick={(event) => show(event.currentTarget)}>
        <ConciergeMascot expression={returnGreetingPath === pathname ? "listening" : "welcome"} className="size-full" sizes="(max-width: 639px) 174px, 210px" />
      </button>
    </div>}
    {started && <section id={id} ref={panel} tabIndex={-1} role="dialog" aria-labelledby={`${id}-title`}
      data-concierge-surface="" data-lenis-prevent="" data-open={visible} data-mode={mode} inert={!visible}
      className={styles.concierge} onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.stopPropagation();
        close(true);
      }}>
      <header className={`${styles.conciergeHeader} flex min-w-0 shrink-0 items-center gap-3 px-4 py-3 sm:px-5`}>
        {mode === "team" ? <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ring-background-warm"><Headphones size={19} aria-hidden /></span>
          : <ConciergeMascot expression="listening" className="size-12 shrink-0" sizes="144px" />}
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="font-serif text-2xl font-semibold leading-tight text-balance sm:text-[1.75rem]">
            {supportTitle[mode]}
          </h2>
        </div>
        <Button type="button" variant="customer-icon" size="customer-icon" aria-label="Close support" onClick={() => close(true)}>
          <X size={19} aria-hidden />
        </Button>
      </header>
      {mode === "help" && <CompanionHelp key={pathname} path={pathname} step={page?.step} aiEnabled={aiEnabled}
        tips={hint.tips} onTips={hint.changeTips} onChat={() => changeMode("ai")} onTeam={() => changeMode("team")} onNavigate={() => close(false)} />}
      {mode === "ai" && contextActive && context.templateId && context.label && <div data-concierge-context=""
        className={`${styles.conciergeContext} flex min-w-0 shrink-0 items-center gap-2 border-b px-4 text-[.8125rem] sm:px-5`}>
        <Gem size={16} className="shrink-0 text-customer-warning" aria-hidden />
        <span className="flex-1 wrap-anywhere">Viewing <strong className="text-ring-primary">{context.label}</strong></span>
        <Button type="button" variant="customer-icon" size="customer-icon" aria-label="Remove product context" onClick={() => {
          setMutedPath(pathname);
          panel.current?.focus({ preventScroll: true });
        }}><X size={14} aria-hidden /></Button>
      </div>}
      {aiStarted && aiEnabled && <div hidden={mode !== "ai"} className={mode === "ai" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
        <ConciergeChatBoundary><Suspense fallback={<p className="px-4 py-3 text-sm text-customer-muted" role="status">Opening chat…</p>}>
          <ConsultationWorkspace accountEnabled={accountEnabled} guestEnabled={guestEnabled} automatic
            visible={visible && mode === "ai"} templateId={contextActive ? context.templateId : undefined}
            productName={contextActive && context.templateId ? context.label : undefined}
            suggestions={contextActive ? context.suggestions : undefined} onNavigate={() => close(false)} />
        </Suspense></ConciergeChatBoundary>
      </div>}
      {mode === "ai" && !aiEnabled && <p className="px-4 py-3 text-sm text-customer-muted" role="status">
        AI chat is currently unavailable. You can still open the help menu.
      </p>}
      {mode === "team" && <TeamContact phone={contact.phone} email={contact.email} />}
      {mode !== "help" && <footer className={`${styles.conciergeFooter} flex shrink-0 flex-wrap items-center justify-between gap-x-2 border-t px-4 text-xs sm:px-5`}>
        <button type="button" className="flex min-h-11 items-center gap-1.5 font-semibold text-ring-primary hover:underline"
          onClick={() => changeMode(mode === "team" ? teamReturn : "help")}>
          <ChevronLeft size={15} aria-hidden /> {mode === "team" && teamReturn === "ai" ? "Back to AI chat" : "Back to help"}
        </button>
        {mode === "ai" && <button type="button" className="flex min-h-11 items-center gap-1.5 text-left font-semibold text-customer-warning hover:underline"
          onClick={() => changeMode("team")}>
            <Headphones size={15} className="shrink-0" aria-hidden /> Contact staff
          </button>}
      </footer>}
    </section>}
  </ConciergeEntry.Provider>;
}

class ConciergeChatBoundary extends Component<{ children: ReactNode }, { unavailable: boolean }> {
  state = { unavailable: false };
  static getDerivedStateFromError() { return { unavailable: true }; }
  render() {
    return this.state.unavailable
      ? <p role="alert" className="px-4 py-3 text-sm text-customer-muted">
        Chat couldn’t open here. <StorefrontLink href="/consultation" className="underline">Open the consultation page</StorefrontLink>.
      </p>
      : this.props.children;
  }
}

function TeamContact({ phone, email }: { phone?: string; email?: string }) {
  const phoneLink = phone && storeContactLink({ phone });
  const emailLink = email && storeContactLink({ email });
  return <div className={`${styles.scrollArea} flex min-h-0 flex-1 flex-col overflow-auto overscroll-contain px-4 py-5`}>
    <div className="m-auto grid w-full max-w-[22rem] gap-3 text-center">
      <ConciergeMascot expression={phoneLink || emailLink ? "guiding" : "recovery"} className="mx-auto size-24" sizes="288px" />
      <p className="text-sm leading-relaxed text-customer-muted">{phoneLink || emailLink
        ? "Use the contact details below to reach a MEMORA team member."
        : "Phone and email support details are currently unavailable. You can still explore the ring sizing guide."}</p>
      {phoneLink && <a href={phoneLink.href} className={contactAction}><Phone size={17} aria-hidden />{phone}</a>}
      {emailLink && <a href={emailLink.href} className={contactAction}><Mail size={17} aria-hidden />{email}</a>}
      {!phoneLink && !emailLink && <StorefrontLink href="/sizing?scale=memora#how-to-measure" className={contactAction}>Ring sizing guide</StorefrontLink>}
    </div>
  </div>;
}

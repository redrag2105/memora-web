import type { FormEvent } from "react";
import { ArrowUp, BookOpen, ChevronDown, ChevronRight, Gem, MessageSquare } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { z } from "zod";
import { consultationQuestionMax, type consultationAnswer, type consultationConversations } from "@/lib/account-consultation";
import { consultationActionHref, consultationStudioHref } from "@/lib/consultation-presentation";
import { publicRingPackageNames } from "@/lib/catalog/public-catalog";
import { formatVND } from "@/lib/formatters";
import { Button, buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStorefrontSupport } from "@/components/ui/storefront-support";
import { cn } from "@/lib/utils";
import { ConciergeMascot } from "./concierge-mascot";
import styles from "./consultation-chat.module.css";

type Thread = z.infer<typeof consultationConversations>["items"][number];
export type ReplyDetails = Pick<z.infer<typeof consultationAnswer>, "actions" | "references" | "productCandidates" | "intent">;
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const threadButton = buttonVariants({ variant: "customer-secondary", size: "customer", className: "block w-full border-ring-accent/35 text-left" });
const quickAction = buttonVariants({ variant: "customer-secondary", size: "customer-sm",
  className: "h-auto min-h-10 max-w-full rounded-lg border-ring-accent/40 px-3 py-1.5 text-left leading-snug whitespace-normal wrap-anywhere sm:min-h-9" });

export function ConversationList({ threads, pending, onOpen, concierge = false, currentId }: {
  threads: Thread[]; pending: boolean; onOpen: (thread: Thread) => void;
  concierge?: boolean; currentId?: string;
}) {
  if (!threads.length && concierge) return <div className={styles.historyEmpty}>
    <MessageSquare size={22} strokeWidth={1.5} aria-hidden />
    <p className="font-semibold text-ring-primary">No conversations yet</p>
    <p className="text-sm leading-relaxed">Your chats will appear here once you start a conversation.</p>
  </div>;
  return <>
  {threads.length > 0 ? (
    <ul className="grid gap-2">
      {threads.map((thread) => (
        <li key={thread.id} className="min-w-0">
          <button type="button" className={concierge ? styles.historyRow : threadButton}
            aria-current={concierge && thread.id === currentId ? true : undefined}
            disabled={pending} onClick={() => onOpen(thread)}>
            {concierge && <MessageSquare size={17} strokeWidth={1.6} className={styles.historyIcon} aria-hidden />}
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-snug wrap-anywhere">{thread.title || "Ring consultation"}</span>
              <time className="mt-1 block text-xs text-customer-muted" dateTime={thread.lastMessageAt ?? thread.startedAt}>
                {date.format(new Date(thread.lastMessageAt ?? thread.startedAt))}
              </time>
            </span>
            {concierge && <ChevronRight size={16} className={styles.historyIcon} aria-hidden />}
          </button>
        </li>
      ))}
    </ul>
  ) : <p className="text-sm text-ring-primary/75">New conversations will appear here.</p>}
  </>;
}

export function ChatComposer({ questionId, draft, setDraft, send, canWrite, concierge = false }: {
  questionId: string; draft: string; setDraft: (value: string) => void;
  send: (event: FormEvent<HTMLFormElement>) => void; canWrite: boolean;
  concierge?: boolean;
}) {
  return (
  <form className={cn("shrink-0 px-4 py-3 sm:px-5", concierge && `border-t ${styles.conciergeComposer}`)} onSubmit={send}>
    <label className="sr-only" htmlFor={questionId}>Your question</label>
    <div className={cn("flex min-w-0 items-end gap-2 border border-ring-accent/40 bg-white/75 p-1.5 pl-4 focus-within:border-ring-primary/50",
      concierge ? "rounded-xl" : "rounded-[1.75rem]")}>
      <textarea id={questionId} className="min-h-11 max-h-28 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-2.5 text-base leading-6 placeholder:text-ring-primary/60 focus:outline-none [field-sizing:content] sm:text-sm"
        rows={1} required maxLength={consultationQuestionMax} disabled={!canWrite}
        placeholder="Ask about your ring…"
        value={draft} onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229 &&
              (!concierge || window.matchMedia("(hover: hover) and (pointer: fine)").matches)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }} />
      <Button variant="customer-primary" size="customer-icon"
        className={cn("disabled:bg-ring-background-warm disabled:text-customer-muted disabled:opacity-100", concierge ? "rounded-lg" : "rounded-full")}
        type="submit" aria-label="Send question" disabled={!canWrite || !draft.trim()}><ArrowUp className="size-[18px]" strokeWidth={1.7} aria-hidden /></Button>
    </div>
    <p className="mt-1.5 px-1 text-[11px] text-ring-primary/70">Leave out contact details and verification codes.</p>
  </form>
  );
}

export function QuickReplies({ questions, onSelect }: { questions: readonly string[]; onSelect: (question: string) => void }) {
  if (!questions.length) return null;
  return <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested replies">
    {questions.map((question) => <button key={question} type="button" className={quickAction} onClick={() => onSelect(question)}>
      {question}
    </button>)}
  </div>;
}

export function ChatBubble({ user = false, text, clarification, details, audience, questions = [], onSelect, onNavigate,
  concierge = false, grouped = false }: {
  user?: boolean; text: string; clarification: string | null; details?: ReplyDetails;
  audience?: "guest" | "account"; questions?: readonly string[];
  onSelect?: (question: string) => void; onNavigate?: () => void;
  concierge?: boolean; grouped?: boolean;
}) {
  const contact = useStorefrontSupport();
  const rings = details?.productCandidates?.filter((ring, index, all) => all.findIndex(({ templateId }) => templateId === ring.templateId) === index) ?? [];
  const references = details?.references?.filter((entry, index, all) => all.findIndex(({ title, documentType }) =>
    title === entry.title && documentType === entry.documentType) === index) ?? [];
  const actions = new Map<string, string>();
  if (audience) {
    for (const { code, label } of details?.actions ?? []) {
      if (code === "CONFIGURE_RING" && rings.length) continue;
      const href = consultationActionHref(code, audience, contact);
      if (href && !actions.has(href)) actions.set(href, code === "CONTACT_STORE" ? "Contact Memora" : label);
    }
  }
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", user ? "items-end" : "items-start")}>
      {!grouped && <span className="flex items-center gap-1.5 px-1 text-xs font-semibold text-ring-primary/80">
        {concierge && !user && <ConciergeMascot expression="listening" className="size-6" sizes="72px" />}
        {user ? "You" : "MEMORA AI"}
      </span>}
      <div className={cn("max-w-[min(94%,42rem)] min-w-0 rounded-[1.25rem] border px-3.5 py-2.5 text-sm leading-relaxed wrap-anywhere", user
        ? "rounded-br-md border-ring-primary bg-ring-primary text-txt-inverse"
        : "max-w-[min(100%,42rem)] rounded-bl-md border-ring-accent/25 bg-white/80 text-ring-primary",
        concierge && !user && "bg-ring-background-warm")}>
        {user ? <p className="whitespace-pre-wrap">{text}</p> : text && (
          <div className={styles.answer}>
            <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={["a", "img"]} unwrapDisallowed>{text}</ReactMarkdown>
          </div>
        )}
        {clarification && <p className={cn("font-medium whitespace-pre-wrap", text && "mt-2 border-t border-ring-accent/20 pt-2")}>{clarification}</p>}
      </div>
      {rings.length > 0 && <section aria-label="Suggested rings" className="@container mt-2 w-full max-w-[42rem] min-w-0">
        <h3 className="mb-2 font-sans text-sm font-semibold">Suggested rings</h3>
        <ul className="grid items-start gap-2 @min-[32rem]:grid-cols-2">
          {rings.map((ring) => {
            const materials = ring.materialPrices?.filter(({ priceFromVnd }) => priceFromVnd > 0) ?? [];
            const available = ring.availability === "READY" ? "In stock when checked" : ring.availability === "MADE_TO_ORDER" ? "Made to order" : undefined;
            const estimate = ring.currency === "VND" ? ring.priceFromVnd : undefined;
            return <li key={ring.templateId} className="flex min-w-0 flex-col gap-2 rounded-xl border border-ring-accent/35 bg-customer-surface p-3.5 text-sm wrap-anywhere">
              <div className="flex items-start gap-2.5">
                <Gem size={17} aria-hidden className="mt-1 shrink-0 text-customer-warning" />
                <div className="min-w-0">
                  <h4 className="font-serif text-xl leading-tight font-semibold">{ring.name}</h4>
                  {ring.priceFromMaterial && <p className="mt-0.5 text-xs text-customer-muted">{ring.priceFromMaterial}</p>}
                </div>
              </div>
              {typeof estimate === "number" && estimate > 0 && <p className="font-semibold tabular-nums">Estimated from {formatVND(estimate)}</p>}
              {available && <p className="text-xs text-customer-muted">{available}</p>}
              <StorefrontLink href={consultationStudioHref(ring)} prefetch={false} onNavigate={onNavigate}
                className={cn(quickAction, "w-fit")} aria-label={`Open ${ring.name} in Studio`}>Open in Studio</StorefrontLink>
              {(materials.length > 1 || Boolean(ring.personalizationPackages?.length) || Boolean(ring.gemstoneTypes?.length)) &&
                <details className={styles.disclosure}>
                  <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-xs font-semibold">Materials and options <ChevronDown size={14} aria-hidden /></summary>
                  <div className="space-y-1.5 pb-2 text-xs text-customer-muted">
                    {materials.length > 1 ? <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 tabular-nums">
                      {materials.map(({ name, priceFromVnd }) => <div key={name} className="contents"><dt>{name}</dt><dd>{formatVND(priceFromVnd)}</dd></div>)}
                    </dl> : Boolean(ring.materials?.length) && <p>{ring.materials?.join(" · ")}</p>}
                    {Boolean(ring.personalizationPackages?.length) && <p>{ring.personalizationPackages?.map((kind) => publicRingPackageNames[kind]).join(" · ")}</p>}
                    {Boolean(ring.gemstoneTypes?.length) && <p className="capitalize">{ring.gemstoneTypes?.map((kind) => kind.replaceAll("_", " ").toLowerCase()).join(" · ")}</p>}
                  </div>
                </details>}
            </li>;
          })}
        </ul>
      </section>}
      {actions.size > 0 && <div aria-label="Helpful links" role="group" className="mt-1 flex flex-wrap gap-2">
        {[...actions].map(([href, label]) => <StorefrontLink key={href} href={href} prefetch={false} onNavigate={onNavigate} className={quickAction}>
          {label}
        </StorefrontLink>)}
      </div>}
      {references.length > 0 && <details className={cn(styles.disclosure, "mt-0.5 max-w-[42rem] text-xs text-customer-muted")}>
        <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 font-semibold text-ring-primary">
          <BookOpen size={14} aria-hidden /> Sources ({references.length}) <ChevronDown size={14} aria-hidden />
        </summary>
        <ul className="space-y-1 pb-2 pl-5 wrap-anywhere">
          {references.map(({ title, documentType }) => <li key={JSON.stringify([title, documentType])}>{title} <span>· {documentType}</span></li>)}
        </ul>
      </details>}
      {onSelect && <div className="mt-1 empty:hidden"><QuickReplies questions={questions} onSelect={onSelect} /></div>}
    </div>
  );
}

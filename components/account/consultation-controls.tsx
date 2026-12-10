import type { FormEvent } from "react";
import { ArrowUp } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { z } from "zod";
import { consultationQuestionMax, type consultationConversations } from "@/lib/account-consultation";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import styles from "./consultation-chat.module.css";

type Thread = z.infer<typeof consultationConversations>["items"][number];
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const threadButton = buttonVariants({ variant: "customer-secondary", size: "customer", className: "block w-full border-ring-accent/35 text-left" });

export function ConversationList({ threads, pending, onOpen }: {
  threads: Thread[]; pending: boolean; onOpen: (thread: Thread) => void;
}) {
  return <>
  {threads.length > 0 ? (
    <ul className="grid gap-2">
      {threads.map((thread) => (
        <li key={thread.id} className="min-w-0">
          <button type="button" className={threadButton}
            disabled={pending} onClick={() => onOpen(thread)}>
            <span className="block text-sm font-semibold wrap-anywhere">{thread.title || "Ring consultation"}</span>
            <span className="mt-1 block text-xs text-ring-primary/75">{date.format(new Date(thread.lastMessageAt ?? thread.startedAt))}</span>
          </button>
        </li>
      ))}
    </ul>
  ) : <p className="text-sm text-ring-primary/75">New conversations will appear here.</p>}
  </>;
}

export function ChatComposer({ questionId, draft, setDraft, send, canWrite }: {
  questionId: string; draft: string; setDraft: (value: string) => void;
  send: (event: FormEvent<HTMLFormElement>) => void; canWrite: boolean;
}) {
  return (
  <form className="shrink-0 px-4 py-3 sm:px-5" onSubmit={send}>
    <label className="sr-only" htmlFor={questionId}>Your question</label>
    <div className="flex min-w-0 items-end gap-2 rounded-[1.5rem] border border-ring-accent/40 bg-white/75 py-1 pl-4 pr-1 focus-within:border-ring-primary/50">
      <textarea id={questionId} className="min-h-10 max-h-24 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-2.5 text-base leading-5 placeholder:text-ring-primary/60 focus:outline-none [field-sizing:content] sm:text-sm"
        rows={1} required maxLength={consultationQuestionMax} disabled={!canWrite}
        placeholder="Ask about rings, materials or personalization…"
        value={draft} onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }} />
      <Button variant="customer-primary" size="customer-icon"
        type="submit" aria-label="Send question" disabled={!canWrite || !draft.trim()}><ArrowUp size={18} strokeWidth={1.7} aria-hidden /></Button>
    </div>
    <p className="mt-1.5 px-1 text-[11px] text-ring-primary/70">Leave out contact details and verification codes.</p>
  </form>
  );
}

export function ChatBubble({ user = false, text, clarification }: { user?: boolean; text: string; clarification: string | null }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", user ? "items-end" : "items-start")}>
      <span className="px-1 text-xs font-semibold text-ring-primary/80">{user ? "You" : "Memora AI"}</span>
      <div className={cn("max-w-[min(94%,42rem)] min-w-0 rounded-[1.25rem] border px-3.5 py-2.5 text-sm leading-relaxed wrap-anywhere", user
        ? "rounded-br-md border-ring-primary bg-ring-primary text-txt-inverse"
        : "rounded-bl-md border-ring-accent/20 bg-white/80 text-ring-primary")}>
        {user ? <p className="whitespace-pre-wrap">{text}</p> : (
          <div className={styles.answer}>
            <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={["a", "img"]} unwrapDisallowed>{text}</ReactMarkdown>
          </div>
        )}
        {clarification && <p className="mt-2 whitespace-pre-wrap">{clarification}</p>}
      </div>
    </div>
  );
}

"use client";

import { accountSignInHref } from "@/lib/account-destination";
import { CustomerAccess } from "@/components/ui/customer-access";
import { ArrowUp, ChevronLeft, History, Plus, RefreshCw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { z } from "zod";
import { GuestConsultationTransfer } from "@/components/account/guest-consultation-transfer";
import { ConsultationLoading } from "@/components/account/consultation-loading";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { ensureGuestSession, getGuestSessionChannel, guestSessionChanged, restartGuestSession } from "@/lib/guest-session-client";
import { consultationOwnerChanged } from "@/lib/consultation-claim";
import {
  consultationAnswer, consultationConversations, consultationCreated, consultationMessages, consultationQuestionMax,
  type consultationWrite,
} from "@/lib/account-consultation";
import { cn } from "@/lib/utils";
import styles from "./consultation-chat.module.css";

type Conversations = z.infer<typeof consultationConversations>;
type Thread = Conversations["items"][number];
type Messages = z.infer<typeof consultationMessages>;
type Write = z.infer<typeof consultationWrite>;
type Reply = z.infer<typeof consultationAnswer>;
type Selection = Pick<Thread, "id" | "title" | "status">;
type Audience = "account" | "guest";
type AccessIssue = "sign-in" | "start" | "ended";
type ConsultationMutation = { question: string; phase?: "create" | "send" };
type OutgoingQuestion = { text: string; knownMessageIds: ReadonlySet<string> };

const button = "inline-flex min-h-9 w-fit cursor-pointer items-center gap-1.5 rounded-full border border-ring-primary/15 bg-white/55 px-3 text-xs font-semibold transition-colors hover:border-ring-accent/60 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:cursor-default disabled:opacity-55 motion-reduce:transition-none";
const panel = "min-w-0 rounded-2xl border border-ring-accent/20 bg-white/60 p-4";
const unavailable = "Consultation is temporarily unavailable. Please try again.";
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const starters = [
  "What’s the difference between Fingerprint and SoundWave?",
  "Which ring materials can I choose from?",
  "How do I find my ring size?",
];

class ConsultationError extends Error {
  constructor(readonly status: number) { super(unavailable); }
}

async function requestConsultation<T>(
  audience: Audience, schema: z.ZodType<T>, signal: AbortSignal, query: Record<string, string> = {}, write?: Write,
) {
  const params = new URLSearchParams(query);
  const url = `/api/${audience}/consultation${params.size ? `?${params}` : ""}`;
  const request = () => fetch(url, {
    method: write ? "POST" : "GET",
    credentials: "same-origin", redirect: "error", cache: "no-store", signal,
    headers: write ? { "Content-Type": "application/json" } : undefined,
    body: write ? JSON.stringify(write) : undefined,
  });
  let response = await request();
  if (response.status === 401 && audience === "account") {
    const session = await accountClient.session();
    signal.throwIfAborted();
    if (session.state === "signed-out") throw new ConsultationError(401);
    // A renewed browser session may belong to a different account. Retry reads only.
    if (write) throw new ConsultationError(412);
    response = await request();
  }
  if (!response.ok) throw new ConsultationError(response.status);
  return schema.parse(await response.json());
}

function mergePage<T extends { id: string }>(previous: T[], current: T[]) {
  const entries = new Map(previous.map((item) => [item.id, item]));
  for (const item of current) entries.set(item.id, item);
  return [...entries.values()];
}

export function AccountConsultation({ audience, canMoveGuest = false, visible, onReady }: {
  audience: Audience; canMoveGuest?: boolean; visible: boolean; onReady: (audience: Audience) => void;
}) {
  const [threads, setThreads] = useState<Conversations>();
  const [current, setCurrent] = useState<Selection>();
  const [history, setHistory] = useState<Messages>();
  const [reply, setReply] = useState<Reply>();
  const [outgoing, setOutgoing] = useState<OutgoingQuestion>();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(true);
  const [accessIssue, setAccessIssue] = useState<AccessIssue>();
  const [feedback, setFeedback] = useState<string>();
  const [needsCheck, setNeedsCheck] = useState<"create" | "send">();
  const [showHistory, setShowHistory] = useState(false);
  const active = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const transcript = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const questionId = useId();

  const reset = useCallback(() => {
    setThreads(undefined);
    setCurrent(undefined);
    setHistory(undefined);
    setReply(undefined);
    setOutgoing(undefined);
    setDraft("");
    setNeedsCheck(undefined);
    setShowHistory(false);
  }, []);

  const run = useCallback(async (
    operation: (signal: AbortSignal) => Promise<void>, mutation?: ConsultationMutation,
  ) => {
    if (mutation && active.current) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setPending(true);
    setFeedback(undefined);
    try {
      await operation(signal);
    } catch (error) {
      if (signal.aborted) return;
      const writing = mutation?.phase;
      const status = error instanceof ConsultationError ? error.status : 502;
      if (mutation && (writing !== "send" || status < 500)) {
        setOutgoing(undefined);
        setDraft(mutation.question);
      }
      if (status === 401 || (status === 410 && audience === "guest")) {
        reset();
        setAccessIssue(audience === "account" ? "sign-in" : status === 410 ? "ended" : "start");
      } else if (status === 412) {
        reset();
        setFeedback("Your session was renewed. Refresh conversations before continuing.");
      } else if (writing && status >= 500) {
        if (writing === "send") setDraft("");
        setNeedsCheck(writing);
        setFeedback(writing === "send"
          ? "The question may have been saved. Refresh the conversation before sending again."
          : "The conversation may have been created. Refresh the list before starting another.");
      } else if (status === 429) {
        setFeedback("Please wait before sending another question.");
      } else if (status === 403 || status === 404 || status === 409) {
        if (status !== 409) reset();
        setFeedback("This conversation is unavailable or has changed. Refresh your conversations.");
      } else {
        setFeedback(unavailable);
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!signal.aborted) setPending(false);
    }
  }, [audience, reset]);

  const loadConversations = useCallback(async (signal: AbortSignal, cursor?: string, resumeLatest = false) => {
    const page = await requestConsultation(audience, consultationConversations, signal, cursor ? { cursor } : {});
    const latest = resumeLatest ? page.items[0] : undefined;
    if (latest) {
      const messages = await requestConsultation(audience, consultationMessages, signal, { conversation: latest.id });
      signal.throwIfAborted();
      setCurrent(latest);
      setHistory(messages);
    }
    signal.throwIfAborted();
    setAccessIssue(undefined);
    if (!cursor) setNeedsCheck((previous) => previous === "create" ? undefined : previous);
    setThreads((previous) => ({ ...page, items: mergePage(cursor ? previous?.items ?? [] : [], page.items) }));
  }, [audience]);

  const list = useCallback((cursor?: string, resumeLatest = false) =>
    run((signal) => loadConversations(signal, cursor, resumeLatest)), [loadConversations, run]);

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (mounted) void list(undefined, true);
    });
    function sessionChange() {
      active.current?.abort();
      reset();
      setAccessIssue(undefined);
      void list(undefined, true);
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.data === (audience === "guest" ? guestSessionChanged : accountSessionChanged) ||
          event.data === consultationOwnerChanged) sessionChange();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) sessionChange();
    }
    const channel = audience === "account" ? getAccountSessionChannel() : getGuestSessionChannel();
    channel?.addEventListener("message", onMessage);
    if (audience === "account") window.addEventListener(accountSessionChanged, sessionChange);
    else window.addEventListener(consultationOwnerChanged, sessionChange);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      mounted = false;
      active.current?.abort();
      channel?.removeEventListener("message", onMessage);
      if (audience === "account") window.removeEventListener(accountSessionChanged, sessionChange);
      else window.removeEventListener(consultationOwnerChanged, sessionChange);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [audience, list, reset]);

  useEffect(() => {
    if (!pending) onReady(audience);
    if (visible && !pending && moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus({ preventScroll: true });
    }
  }, [audience, current, onReady, pending, showHistory, visible]);

  useLayoutEffect(() => {
    const area = transcript.current;
    if (!area) return;
    followLatest.current = true;
    area.scrollTop = current && !showHistory ? area.scrollHeight : 0;
  }, [current, history, outgoing, reply, showHistory]);

  useEffect(() => {
    const area = transcript.current;
    if (!area || !current || showHistory || !visible) return;
    const resize = new ResizeObserver(() => {
      if (followLatest.current) area.scrollTop = area.scrollHeight;
    });
    resize.observe(area);
    return () => resize.disconnect();
  }, [current, showHistory, visible]);

  function restartGuest() {
    if (pending || active.current) return;
    return run(async (signal) => {
      await restartGuestSession(signal);
      signal.throwIfAborted();
      moveFocus.current = true;
      await loadConversations(signal);
    });
  }

  function open(thread: Selection, cursor?: string) {
    const changingThread = !cursor && current?.id !== thread.id;
    return run(async (signal) => {
      const page = await requestConsultation(audience, consultationMessages, signal, {
        conversation: thread.id, ...(cursor && { cursor }),
      });
      signal.throwIfAborted();
      if (!cursor && (showHistory || changingThread)) moveFocus.current = true;
      if (changingThread) {
        setReply(undefined);
        setOutgoing(undefined);
        setDraft("");
        setNeedsCheck(undefined);
      } else if (!page.nextCursor && (!reply || page.items.some(({ id }) => id === reply.messageId))) {
        setReply(undefined);
        setOutgoing(undefined);
        setNeedsCheck(undefined);
      } else if (outgoing) {
        setFeedback(page.nextCursor
          ? "Load the newest messages to check the conversation."
          : "The reply is available below. Refresh to update its history.");
      }
      setShowHistory(false);
      setCurrent(thread);
      setHistory((previous) => ({ ...page, items: mergePage(cursor ? previous?.items ?? [] : [], page.items) }));
    });
  }

  function newChat() {
    if (pending || needsCheck) return;
    setCurrent(undefined);
    setHistory(undefined);
    setReply(undefined);
    setOutgoing(undefined);
    setDraft("");
    setShowHistory(false);
    setFeedback(undefined);
  }

  const canWrite = !showHistory && !pending && !needsCheck && !outgoing &&
    (Boolean(threads) && !accessIssue || accessIssue === "start") && (!current || current.status === "ACTIVE" && Boolean(history));

  function sendQuestion(value: string) {
    const question = value.trim();
    if (!canWrite || active.current || !question || question.length > consultationQuestionMax) return;
    setDraft("");
    setOutgoing({ text: question, knownMessageIds: new Set(history?.items.map(({ id }) => id)) });
    setReply(undefined);
    const mutation: ConsultationMutation = { question };
    return run(async (signal) => {
      let thread = current;
      if (!thread) {
        if (accessIssue === "start") {
          await ensureGuestSession(signal);
          await loadConversations(signal);
        }
        mutation.phase = "create";
        const created = await requestConsultation(audience, consultationCreated, signal, {}, { action: "create" });
        signal.throwIfAborted();
        const newThread: Thread = {
          id: created.conversationId, title: null, status: "ACTIVE", startedAt: created.startedAt, lastMessageAt: null,
        };
        thread = newThread;
        setThreads((previous) => ({
          items: [newThread, ...(previous?.items ?? []).filter(({ id }) => id !== newThread.id)],
          nextCursor: previous?.nextCursor ?? null,
        }));
        setCurrent(thread);
        setHistory({ items: [], nextCursor: null });
      }
      mutation.phase = "send";
      const answer = await requestConsultation(audience, consultationAnswer, signal, {}, {
        action: "send", conversationId: thread.id, question,
      });
      signal.throwIfAborted();
      setDraft("");
      setReply(answer);
      // A reply is already confirmed. Refresh its history independently and keep the current reply on failure.
      try {
        const page = await requestConsultation(audience, consultationMessages, signal, { conversation: thread.id });
        signal.throwIfAborted();
        setHistory(page);
        if (page.items.some(({ id }) => id === answer.messageId)) {
          setOutgoing(undefined);
          setReply(undefined);
        } else {
          setFeedback("The reply is available below. Refresh to update its history.");
        }
      } catch (error) {
        if (error instanceof ConsultationError && [401, 403, 404, 410].includes(error.status)) throw error;
        if (!signal.aborted) setFeedback("The reply is available below. Refresh to update its history.");
      }
    }, mutation);
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(draft);
  }

  const moreThreads = threads?.nextCursor;
  const newerMessages = history?.nextCursor;
  const loading = pending && !threads && !current && !accessIssue && !outgoing;
  const displayingMessages = Boolean(outgoing || current && (reply || history?.items.length || newerMessages || current.status === "CLOSED"));
  const displayOutgoing = outgoing && !history?.items.some(({ id, role, content }) =>
    role === "USER" && content === outgoing.text && !outgoing.knownMessageIds.has(id));
  const canCompose = !showHistory && (!accessIssue || accessIssue === "start") &&
    (Boolean(threads) || accessIssue === "start") && (!current || current.status === "ACTIVE");

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col text-ring-primary">
      {!accessIssue && (threads || feedback) && (
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5 px-4 py-2 sm:px-5">
          {threads && <button type="button" className={button} disabled={pending}
            onClick={() => { moveFocus.current = true; setShowHistory(!showHistory); }}>
            {showHistory ? <ChevronLeft size={14} aria-hidden /> : <History size={14} aria-hidden />}
            {showHistory ? "Back to chat" : "History"}
          </button>}
          {threads && (current || showHistory) && (
            <button type="button" className={button} disabled={pending || Boolean(needsCheck)} onClick={newChat}>
              <Plus size={14} aria-hidden /> New chat
            </button>
          )}
          <button type="button" className={cn(button, "px-2.5")} aria-label="Refresh" title="Refresh"
            disabled={pending} onClick={() => void (current && !showHistory ? open(current) : list())}>
            <RefreshCw size={14} aria-hidden />
          </button>
        </div>
      )}
      <div ref={transcript} className={cn(styles.scrollArea, "flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain border-y border-ring-accent/20 px-4 py-3 sm:px-5")} data-lenis-prevent=""
        onScroll={({ currentTarget: area }) => {
          followLatest.current = area.scrollHeight - area.clientHeight - area.scrollTop < 32;
        }}>
        {loading ? <ConsultationLoading /> : accessIssue === "sign-in" ? (
          <div className="my-auto"><CustomerAccess title="Your consultations"
            description="Sign in to start a conversation or pick up one you’ve already saved."
            href={accountSignInHref("/consultation?view=account")} /></div>
        ) : accessIssue === "ended" ? (
          <div className={cn(panel, "my-auto")}>
            <h2 className="font-serif text-2xl">This guest session has ended</h2>
            <p className="mt-2 text-sm">A fresh guest session starts with an empty cart and conversation history.</p>
            <button className={cn(button, "mt-4")} type="button" disabled={pending} onClick={() => void restartGuest()}>
              {pending ? "Starting…" : "Start a fresh guest session"}
            </button>
          </div>
        ) : showHistory && threads ? (
          <div className="space-y-3">
            <h2 ref={heading} tabIndex={-1} className="font-serif text-2xl">Your conversations</h2>
            {threads.items.length > 0 ? (
              <ul className="grid gap-2">
                {threads.items.map((thread) => (
                  <li key={thread.id} className="min-w-0">
                    <button type="button" className="w-full cursor-pointer rounded-2xl border border-ring-accent/24 bg-white/55 px-4 py-3 text-left hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:opacity-55"
                      disabled={pending} onClick={() => void open(thread)}>
                      <span className="block text-sm font-semibold wrap-anywhere">{thread.title || "Ring consultation"}</span>
                      <span className="mt-1 block text-xs text-ring-primary/75">{date.format(new Date(thread.lastMessageAt ?? thread.startedAt))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ring-primary/75">New conversations will appear here.</p>}
            {moreThreads && <button type="button" className={button} disabled={pending} onClick={() => void list(moreThreads)}>More conversations</button>}
            {canMoveGuest && <GuestConsultationTransfer refresh={list} className={panel} buttonClass={button} />}
          </div>
        ) : displayingMessages ? (
          <>
            <h2 ref={heading} tabIndex={-1} className={cn(current?.title ? "font-serif text-xl wrap-anywhere" : "sr-only")}>{current?.title || "Current conversation"}</h2>
            <ol role="log" aria-label="Conversation messages" className="grid gap-3">
              {history?.items.map((message) => (
                <li key={message.id} className="min-w-0">
                  <ChatBubble user={message.role === "USER"} text={message.content} clarification={message.clarifyingQuestion} />
                </li>
              ))}
              {outgoing && displayOutgoing && (
                <li className="min-w-0"><ChatBubble user text={outgoing.text} clarification={null} /></li>
              )}
              {reply && !history?.items.some(({ id }) => id === reply.messageId) && (
                <li className="min-w-0"><ChatBubble text={reply.answer || (reply.answered ? "" : "No answer was found.")} clarification={reply.clarifyingQuestion} /></li>
              )}
            </ol>
            {pending && outgoing && !reply && (
              <p className={cn(styles.replyStatus, "px-1 text-sm text-ring-primary/75")} role="status">Memora AI is replying…</p>
            )}
            {current && newerMessages && <button type="button" className={button} disabled={pending} onClick={() => void open(current, newerMessages)}>Load newer messages</button>}
            {current?.status === "CLOSED" && <p className="mt-1 text-sm text-ring-primary/75">This conversation is closed. Start a new chat to keep asking questions.</p>}
          </>
        ) : (
          <div className="mx-auto my-auto w-full max-w-lg py-4 text-center">
            <Sparkles className="mx-auto mb-2 text-[#795d37]" size={21} strokeWidth={1.5} aria-hidden />
            <h2 ref={heading} tabIndex={-1} className="font-serif text-3xl leading-tight">What would you like to know?</h2>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {starters.map((question) => <button key={question} type="button" disabled={!canWrite}
                className={cn(button, "max-w-full px-3.5 py-2 text-left leading-relaxed wrap-anywhere")} onClick={() => void sendQuestion(question)}>{question}</button>)}
            </div>
          </div>
        )}
        {feedback && <p className={cn(panel, "text-sm wrap-anywhere")} role="alert">{feedback}</p>}
      </div>
      {canCompose && (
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
            <button className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-ring-primary text-txt-inverse transition-colors hover:bg-ring-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:cursor-default disabled:opacity-50 motion-reduce:transition-none"
              type="submit" aria-label="Send question" disabled={!canWrite || !draft.trim()}><ArrowUp size={18} strokeWidth={1.7} aria-hidden /></button>
          </div>
          <p className="mt-1.5 px-1 text-[11px] text-ring-primary/70">Leave out contact details and verification codes.</p>
        </form>
      )}
    </section>
  );
}

function ChatBubble({ user = false, text, clarification }: { user?: boolean; text: string; clarification: string | null }) {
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

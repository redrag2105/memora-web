"use client";

import { accountSignInHref } from "@/lib/account-destination";
import { CustomerState } from "@/components/ui/customer-feedback";
import { CustomerAccess } from "@/components/ui/customer-access";
import { ChevronLeft, ChevronRight, Gem, Heart, History, Plus, RefreshCw, Ruler, Sparkles } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { buttonVariants } from "@/components/ui/button";
import { ChatBubble, ChatComposer, ConversationList, type ReplyDetails } from "./consultation-controls";
import { ConsultationError, consultationUnavailable as unavailable, requestConsultation, type ConsultationAudience as Audience } from "./consultation-transport";
import { z } from "zod";
import { GuestConsultationTransfer } from "@/components/account/guest-consultation-transfer";
import { ConsultationLoading } from "@/components/account/consultation-loading";
import { accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { ensureGuestSession, getGuestSessionChannel, guestSessionChanged, restartGuestSession } from "@/lib/guest-session-client";
import { consultationOwnerChanged } from "@/lib/consultation-claim";
import {
  consultationAnswer, consultationConversations, consultationCreated, consultationMessages, consultationQuestionMax,
} from "@/lib/account-consultation";
import { cn } from "@/lib/utils";
import { consultationQuickReplies } from "@/lib/consultation-presentation";
import { ConciergeMascot } from "./concierge-mascot";
import styles from "./consultation-chat.module.css";

type Conversations = z.infer<typeof consultationConversations>;
type Thread = Conversations["items"][number];
type Messages = z.infer<typeof consultationMessages>;
type Reply = z.infer<typeof consultationAnswer>;
type Selection = Pick<Thread, "id" | "title" | "status">;
type AccessIssue = "sign-in" | "start" | "ended";
type ConsultationMutation = { question: string; phase?: "create" | "send" };
type OutgoingQuestion = { text: string; knownMessageIds: ReadonlySet<string>; productName?: string };
type DisplayMessage = { id: string; user: boolean; text: string; clarification: string | null; details?: ReplyDetails; productName?: string };

const button = buttonVariants({ variant: "customer-secondary", size: "customer-sm", className: "w-fit min-h-11 sm:min-h-9" });
const refreshAction = buttonVariants({ variant: "customer-icon", size: "customer-icon" });
const panel = "min-w-0 rounded-2xl border border-ring-accent/20 bg-white/60 p-4";
const starters: readonly (readonly [string, string])[] = [
  ["Find a ring", "Can you recommend a ring for me?"],
  ["Compare personalization", "What’s the difference between Fingerprint and SoundWave?"],
  ["Explore materials", "Which ring materials can I choose from?"],
  ["Find my size", "How do I find my ring size?"],
];

function mergePage<T extends { id: string }>(previous: T[], current: T[]) {
  const entries = new Map(previous.map((item) => [item.id, item]));
  for (const item of current) entries.set(item.id, item);
  return [...entries.values()];
}

export function AccountConsultation({ audience, canMoveGuest = false, templateId, visible, onReady, onNavigate,
  concierge = false, suggestions, productName, onGuestChat }: {
  onGuestChat?: () => void;
  audience: Audience; canMoveGuest?: boolean; visible: boolean; onReady: (audience: Audience) => void;
  templateId?: string; onNavigate?: () => void;
  concierge?: boolean; suggestions?: readonly (readonly [string, string])[];
  productName?: string;
}) {
  const [threads, setThreads] = useState<Conversations>();
  const [current, setCurrent] = useState<Selection>();
  const [history, setHistory] = useState<Messages>();
  const [reply, setReply] = useState<Reply>();
  const [replyDetails, setReplyDetails] = useState<ReadonlyMap<string, ReplyDetails>>(() => new Map());
  const [productLabels, setProductLabels] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [outgoing, setOutgoing] = useState<OutgoingQuestion>();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(true);
  const [accessIssue, setAccessIssue] = useState<AccessIssue>();
  const [feedback, setFeedback] = useState<string>();
  const [needsCheck, setNeedsCheck] = useState<"create" | "send">();
  const [showHistory, setShowHistory] = useState(false);
  const [awayFromLatest, setAwayFromLatest] = useState(false);
  const active = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const transcript = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const positionedReply = useRef<string | undefined>(undefined);
  const incomingReplyId = useRef<string | undefined>(undefined);
  const questionId = useId();

  const reset = useCallback(() => {
    positionedReply.current = undefined;
    incomingReplyId.current = undefined;
    setThreads(undefined);
    setCurrent(undefined);
    setHistory(undefined);
    setReply(undefined);
    setReplyDetails(new Map());
    setProductLabels(new Map());
    setOutgoing(undefined);
    setDraft("");
    setNeedsCheck(undefined);
    setShowHistory(false);
    setAwayFromLatest(false);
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
    const localAccount = audience === "account" && !concierge;
    const channel = localAccount ? getAccountSessionChannel() : audience === "guest" ? getGuestSessionChannel() : undefined;
    channel?.addEventListener("message", onMessage);
    if (localAccount) window.addEventListener(accountSessionChanged, sessionChange);
    if (audience === "guest") window.addEventListener(consultationOwnerChanged, sessionChange);
    if (!concierge) window.addEventListener("pageshow", onPageShow);
    return () => {
      mounted = false;
      active.current?.abort();
      channel?.removeEventListener("message", onMessage);
      if (localAccount) window.removeEventListener(accountSessionChanged, sessionChange);
      if (audience === "guest") window.removeEventListener(consultationOwnerChanged, sessionChange);
      if (!concierge) window.removeEventListener("pageshow", onPageShow);
    };
  }, [audience, concierge, list, reset]);

  useEffect(() => {
    if (!pending) onReady(audience);
    if (visible && !pending && moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus({ preventScroll: true });
    }
  }, [audience, current, onReady, pending, showHistory, visible]);

  useLayoutEffect(() => {
    const area = transcript.current;
    if (!area || !visible) return;
    if (!current || showHistory) area.scrollTop = 0;
    else if (followLatest.current) {
      const id = incomingReplyId.current;
      if (id && positionedReply.current !== id) {
        const answer = area.querySelector<HTMLElement>(`[data-message-id="${id}"]`);
        if (answer) {
          positionedReply.current = id;
          area.scrollTop = area.scrollTop + answer.getBoundingClientRect().top - area.getBoundingClientRect().top - 12;
        }
      } else if (!id) area.scrollTop = area.scrollHeight;
    }
  }, [current, history, outgoing, reply, showHistory, visible]);

  useEffect(() => {
    const area = transcript.current;
    if (!area || !current || showHistory || !visible) return;
    const resize = new ResizeObserver(() => {
      if (followLatest.current && !positionedReply.current) area.scrollTop = area.scrollHeight;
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
      if (!cursor && (showHistory || changingThread)) {
        positionedReply.current = undefined;
        incomingReplyId.current = undefined;
        followLatest.current = true;
      }
      if (changingThread) {
        setReply(undefined);
        setOutgoing(undefined);
        setDraft("");
        setNeedsCheck(undefined);
      } else if (!page.nextCursor && (!reply || page.items.some(({ id }) => id === reply.messageId))) {
        const accepted = outgoing && page.items.some(({ id, role, content }) =>
          role === "USER" && content === outgoing.text && !outgoing.knownMessageIds.has(id));
        if (accepted) setDraft((value) => value.trim() === outgoing.text ? "" : value);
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
    positionedReply.current = undefined;
    incomingReplyId.current = undefined;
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

  function sendQuestion(value: string, aboutTemplate?: string) {
    const question = value.trim();
    if (!canWrite || active.current || !question || question.length > consultationQuestionMax) return;
    followLatest.current = true;
    setAwayFromLatest(false);
    positionedReply.current = undefined;
    incomingReplyId.current = undefined;
    const contextName = aboutTemplate ? productName : undefined;
    setOutgoing({ text: question, knownMessageIds: new Set(history?.items.map(({ id }) => id)), productName: contextName });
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
        action: "send", conversationId: thread.id, question, ...(aboutTemplate && { templateId: aboutTemplate }),
      });
      signal.throwIfAborted();
      setDraft((previous) => previous.trim() === question ? "" : previous);
      const { intent, actions, references, productCandidates } = answer;
      incomingReplyId.current = answer.messageId;
      if (contextName) setProductLabels((previous) => new Map([...Array.from(previous).slice(-59), [answer.messageId, contextName]]));
      setReplyDetails((previous) => new Map([...Array.from(previous).slice(-59), [answer.messageId, {
        intent, actions, references, productCandidates,
      }]]));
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
    void sendQuestion(draft, concierge ? templateId : undefined);
  }

  const moreThreads = threads?.nextCursor;
  const newerMessages = history?.nextCursor;
  const loading = pending && !threads && !current && !accessIssue && !outgoing;
  const loadError = !accessIssue && !threads && !current && !outgoing && feedback;
  // Inactive audiences stay mounted to preserve their transcripts.
  const compactState = concierge || !visible;
  const displayingMessages = Boolean(outgoing || current && (reply || history?.items.length || newerMessages || current.status === "CLOSED"));
  const displayOutgoing = outgoing && !history?.items.some(({ id, role, content }) =>
    role === "USER" && content === outgoing.text && !outgoing.knownMessageIds.has(id));
  const canCompose = !showHistory && (!accessIssue || accessIssue === "start") &&
    (Boolean(threads) || accessIssue === "start") && (!current || current.status === "ACTIVE");
  const messages: DisplayMessage[] = (history?.items ?? []).map(({ id, role, content, clarifyingQuestion, ...extra }) => ({
    id, user: role === "USER", text: content, clarification: clarifyingQuestion,
    details: role === "ASSISTANT" ? replyDetails.get(id) ?? extra : undefined, productName: productLabels.get(id),
  }));
  if (outgoing && displayOutgoing) messages.push({
    id: "pending-question", user: true, text: outgoing.text, clarification: null, productName: outgoing.productName,
  });
  if (reply && !messages.some(({ id }) => id === reply.messageId)) messages.push({
    id: reply.messageId, user: false, text: reply.answer || (reply.clarifyingQuestion ? "" : "No answer was found."),
    clarification: reply.clarifyingQuestion, details: reply, productName: productLabels.get(reply.messageId),
  });
  const latest = messages.at(-1);
  const questions = latest && !latest.user && canWrite && (!latest.productName || latest.productName === productName) ? consultationQuickReplies({
    clarification: latest.clarification, answer: latest.text, intent: latest.details?.intent,
    hasRings: Boolean(latest.details?.productCandidates?.length),
  }) : [];

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col text-ring-primary">
      {!accessIssue && !loadError && (threads || feedback) && (
        <div data-concierge-tools={concierge || undefined} className={cn("flex shrink-0 flex-wrap items-center justify-end gap-1.5 px-4 py-2 sm:px-5",
          concierge && showHistory && styles.historyToolbar)}>
          {threads && <button type="button" className={concierge && showHistory ? styles.historyBack : button} disabled={pending}
            onClick={() => { moveFocus.current = true; setShowHistory(!showHistory); }}>
            {showHistory ? <ChevronLeft size={14} aria-hidden /> : <History size={14} aria-hidden />}
            {showHistory ? "Back to chat" : "History"}
          </button>}
          {threads && (current || showHistory) && (
            <button type="button" className={button} disabled={pending || Boolean(needsCheck)} onClick={newChat}>
              <Plus size={14} aria-hidden /> New chat
            </button>
          )}
          {(!concierge || feedback || current || showHistory) && <button type="button" className={refreshAction} aria-label="Refresh" title="Refresh"
            disabled={pending} onClick={() => void (current && !showHistory ? open(current) : list())}>
            <RefreshCw size={14} aria-hidden />
          </button>}
        </div>
      )}
      <div ref={transcript} data-transcript="" className={cn(styles.scrollArea, "flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5",
        !concierge && "border-y border-ring-accent/20")} data-lenis-prevent=""
        onScroll={({ currentTarget: area }) => {
          followLatest.current = area.scrollHeight - area.clientHeight - area.scrollTop < 32;
          if (concierge) setAwayFromLatest(!followLatest.current);
        }}>
        {loading ? <ConsultationLoading /> : loadError ? (
          <CustomerState artwork="consultation" appearance={compactState ? "compact" : "story"} title="Chat unavailable" description={loadError} error>
            <button type="button" onClick={() => void list(undefined, true)}>Try again</button>
          </CustomerState>
        ) : accessIssue === "sign-in" ? (
          <div className="my-auto"><CustomerAccess artwork="consultation" compact={compactState} title={onGuestChat ? "Talk to Memora" : "Your consultations"}
            description={onGuestChat ? "Sign in to pick up your conversation or start a new chat as a guest." : "Sign in to start a conversation or pick up one you’ve already saved."}
            href={accountSignInHref("/consultation?view=account")} onNavigate={onNavigate}>
            {onGuestChat && <button type="button" data-guest-chat="" onClick={onGuestChat}>Chat as a guest</button>}
          </CustomerAccess></div>
        ) : accessIssue === "ended" ? (
          <CustomerState artwork="consultation" appearance={compactState ? "compact" : "story"} title="Guest session ended"
            description="A fresh guest session starts with an empty cart and conversation history.">
            <button className={cn(button, "mt-4")} type="button" disabled={pending} onClick={() => void restartGuest()}>
              {pending ? "Starting…" : "Start a fresh guest session"}
            </button>
          </CustomerState>
        ) : showHistory && threads ? (
          <div className={concierge ? "space-y-5" : "space-y-3"}>
            <div className="space-y-3">
              <h2 ref={heading} tabIndex={-1} className={cn("font-serif", concierge ? "text-[1.875rem] font-semibold leading-tight" : "text-2xl")}>Your conversations</h2>
              <ConversationList threads={threads.items} pending={pending} onOpen={(thread) => void open(thread)}
                concierge={concierge} currentId={current?.id} />
            </div>
            {moreThreads && <button type="button" className={button} disabled={pending} onClick={() => void list(moreThreads)}>More conversations</button>}
            {canMoveGuest && <GuestConsultationTransfer refresh={list} className={concierge ? styles.guestHistory : panel}
              buttonClass={button} concierge={concierge} />}
          </div>
        ) : displayingMessages ? (
          <>
            <h2 ref={heading} tabIndex={-1} className={cn(current?.title ? "font-serif text-xl wrap-anywhere" : "sr-only")}>{current?.title || "Current conversation"}</h2>
            <ol role="log" aria-label="Conversation messages" className="mx-auto grid w-full max-w-[48rem] gap-4">
              {messages.map(({ id, productName: messageProduct, ...message }, index) => (
                <li key={id} data-message-id={id} className="min-w-0">
                  {messageProduct && <p className={cn("mb-1 text-xs text-customer-muted wrap-anywhere", message.user && "text-right")}>
                    About {messageProduct}
                  </p>}
                  <ChatBubble {...message} audience={audience} grouped={concierge && index > 0 && messages[index - 1].user === message.user}
                    concierge={concierge} questions={id === latest?.id ? questions : undefined}
                    onSelect={(question) => void sendQuestion(question, messageProduct ? templateId : undefined)} onNavigate={onNavigate} />
                </li>
              ))}
            </ol>
            {pending && outgoing && !reply && (
              <div className="mx-auto flex w-full max-w-[48rem] items-center gap-2 px-1 text-sm text-ring-primary/75" role="status">
                {concierge && <ConciergeMascot expression="thinking" className="size-8" sizes="96px" />}
                <span className={styles.typing} aria-hidden><i /><i /><i /></span> MEMORA AI is replying…
              </div>
            )}
            {current && newerMessages && <button type="button" className={button} disabled={pending} onClick={() => void open(current, newerMessages)}>Load newer messages</button>}
            {current?.status === "CLOSED" && <p className="mt-1 text-sm text-ring-primary/75">This conversation is closed. Start a new chat to keep asking questions.</p>}
          </>
        ) : concierge ? (
          <ConciergeWelcome heading={heading} topics={suggestions ?? starters.slice(0, 3)} productContext={Boolean(templateId)} canWrite={canWrite}
            onSelect={(question) => void sendQuestion(question, templateId)} />
        ) : (
          <div className="mx-auto my-auto w-full max-w-md py-4">
            <h2 ref={heading} tabIndex={-1} className="font-serif text-3xl leading-tight">How can I help you find your ring?</h2>
            {templateId && <button type="button" disabled={!canWrite} className={cn(button, "mt-4")}
              onClick={() => void sendQuestion("Tell me about this ring.", templateId)}>
              <Gem size={16} aria-hidden /> Ask about this ring
            </button>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              {starters.map(([label, question]) => <button key={label} type="button" disabled={!canWrite}
                className={cn(button, "h-auto min-h-11 w-full justify-between rounded-lg px-3 py-2 text-left leading-snug whitespace-normal")}
                onClick={() => void sendQuestion(question)}>{label}</button>)}
            </div>
          </div>
        )}
        {feedback && !loadError && <p className={cn(panel, "text-sm wrap-anywhere")} role="alert">{feedback}</p>}
      </div>
      {concierge && awayFromLatest && displayingMessages && !showHistory && <button type="button"
        className="mx-auto min-h-9 shrink-0 px-3 text-xs font-semibold underline underline-offset-2"
        onClick={() => {
          const area = transcript.current;
          if (area) area.scrollTop = area.scrollHeight;
          followLatest.current = true;
          setAwayFromLatest(false);
        }}>Jump to latest</button>}
      {canCompose && <ChatComposer {...{ questionId, draft, setDraft, send, canWrite, concierge }} />}
    </section>
  );
}

function ConciergeWelcome({ heading, topics, productContext, canWrite, onSelect }: {
  heading: React.RefObject<HTMLHeadingElement | null>; topics: readonly (readonly [string, string])[];
  productContext: boolean; canWrite: boolean; onSelect: (question: string) => void;
}) {
  const icons = productContext ? [Ruler, Gem, Heart] : [Gem, Heart, Sparkles];
  return <div className={`${styles.welcome} mx-auto my-auto grid w-full max-w-md gap-4 py-2`}>
    <div className="grid justify-items-center text-center">
      <ConciergeMascot expression="welcome" className={styles.welcomeMascot} sizes="396px" />
      <h2 ref={heading} tabIndex={-1} className="mt-2 font-serif text-[1.875rem] font-semibold leading-[1.13] text-balance sm:text-[2.125rem]">Hi, how can I help?</h2>
      <p className={`${styles.welcomeCopy} mt-2 text-sm leading-relaxed`}>{productContext
        ? "I can help you explore this ring and choose the right details."
        : "Ask about rings, personalization or your next step."}</p>
    </div>
    <ul className="grid gap-2">
      {topics.slice(0, 3).map(([label, question], index) => {
        const Icon = icons[index];
        return <li key={question}><button type="button" disabled={!canWrite}
          className={cn(button, styles.starter, "h-auto min-h-12 w-full justify-start gap-3 rounded-xl px-3.5 text-left leading-snug whitespace-normal sm:min-h-12")}
          onClick={() => onSelect(question)}>
          <Icon size={18} className="shrink-0" aria-hidden />
          <span className="flex-1">{label}</span><ChevronRight size={15} aria-hidden />
        </button></li>;
      })}
    </ul>
  </div>;
}

"use client";

import { accountSignInHref } from "@/lib/account-destination";
import { CustomerAccess } from "@/components/ui/customer-access";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { GuestConsultationTransfer } from "@/components/account/guest-consultation-transfer";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { ensureGuestSession, getGuestSessionChannel, guestSessionChanged, restartGuestSession } from "@/lib/guest-session-client";
import { consultationOwnerChanged } from "@/lib/consultation-claim";
import {
  consultationAnswer, consultationConversations, consultationCreated, consultationMessages, consultationQuestionMax,
  type consultationWrite,
} from "@/lib/account-consultation";

type Conversations = z.infer<typeof consultationConversations>;
type Thread = Conversations["items"][number];
type Messages = z.infer<typeof consultationMessages>;
type Write = z.infer<typeof consultationWrite>;
type Reply = z.infer<typeof consultationAnswer>;
type Selection = Pick<Thread, "id" | "title" | "status">;
type Audience = "account" | "guest";
type AccessIssue = "sign-in" | "start" | "ended";

const button = "inline-flex w-fit min-w-0 cursor-pointer rounded-full border border-ring-primary/20 bg-white px-4 py-2.5 text-sm font-semibold hover:border-ring-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:cursor-default disabled:opacity-60";
const panel = "min-w-0 rounded-2xl border border-ring-primary/12 bg-white/75 p-4 sm:p-6";
const unavailable = "Consultation is temporarily unavailable. Please try again.";
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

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

export function AccountConsultation({ audience = "account", canMoveGuest = false }: { audience?: Audience; canMoveGuest?: boolean }) {
  const [threads, setThreads] = useState<Conversations>();
  const [current, setCurrent] = useState<Selection>();
  const [history, setHistory] = useState<Messages>();
  const [reply, setReply] = useState<Reply>();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(true);
  const [accessIssue, setAccessIssue] = useState<AccessIssue>();
  const [feedback, setFeedback] = useState<string>();
  const [needsCheck, setNeedsCheck] = useState(false);
  const active = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  const reset = useCallback(() => {
    setThreads(undefined);
    setCurrent(undefined);
    setHistory(undefined);
    setReply(undefined);
    setDraft("");
    setNeedsCheck(false);
  }, []);

  const run = useCallback(async (
    operation: (signal: AbortSignal) => Promise<void>, writing?: "create" | "send",
  ) => {
    if (writing && active.current) return;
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
      const status = error instanceof ConsultationError ? error.status : 502;
      if (status === 401 || (status === 410 && audience === "guest")) {
        reset();
        setAccessIssue(audience === "account" ? "sign-in" : status === 410 ? "ended" : "start");
      } else if (status === 412) {
        reset();
        setFeedback("Your session was renewed. Refresh conversations before continuing.");
      } else if (writing && status >= 500) {
        if (writing === "send") setDraft("");
        setNeedsCheck(true);
        setFeedback(writing === "send"
          ? "The question may have been saved. Refresh the conversation before sending again."
          : "The conversation may have been created. Refresh the list before starting another.");
      } else if (status === 429) {
        setFeedback("Please wait before sending another question.");
      } else if (status === 404 || status === 409) {
        if (status === 404) reset();
        setFeedback("This conversation is unavailable or has changed. Refresh your conversations.");
      } else {
        setFeedback(unavailable);
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!signal.aborted) setPending(false);
    }
  }, [audience, reset]);

  const loadConversations = useCallback(async (signal: AbortSignal, cursor?: string) => {
    const page = await requestConsultation(audience, consultationConversations, signal, cursor ? { cursor } : {});
    signal.throwIfAborted();
    setAccessIssue(undefined);
    if (!cursor) setNeedsCheck(false);
    setThreads((previous) => ({ ...page, items: mergePage(cursor ? previous?.items ?? [] : [], page.items) }));
  }, [audience]);

  const list = useCallback((cursor?: string) => run((signal) => loadConversations(signal, cursor)), [loadConversations, run]);

  useEffect(() => {
    void list();
    function sessionChange() {
      active.current?.abort();
      reset();
      setAccessIssue(undefined);
      void list();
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
    window.addEventListener("pageshow", onPageShow);
    return () => {
      active.current?.abort();
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [audience, list, reset]);

  useEffect(() => {
    if (!pending && moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus();
    }
  }, [pending]);

  function startGuest() {
    if (pending || active.current) return;
    return run(async (signal) => {
      const start = accessIssue === "ended" ? restartGuestSession : ensureGuestSession;
      await start(signal);
      signal.throwIfAborted();
      moveFocus.current = true;
      await loadConversations(signal);
    });
  }

  function open(thread: Selection, cursor?: string) {
    if (!cursor && current?.id !== thread.id) {
      moveFocus.current = true;
      setHistory(undefined);
      setReply(undefined);
      setDraft("");
    }
    setCurrent(thread);
    return run(async (signal) => {
      const page = await requestConsultation(audience, consultationMessages, signal, {
        conversation: thread.id, ...(cursor && { cursor }),
      });
      signal.throwIfAborted();
      if (!page.nextCursor) setNeedsCheck(false);
      else if (needsCheck) setFeedback("Load the newest messages to see whether your question was saved.");
      setHistory((previous) => ({ ...page, items: mergePage(cursor ? previous?.items ?? [] : [], page.items) }));
    });
  }

  function newConversation() {
    if (pending || needsCheck) return;
    return run(async (signal) => {
      const created = await requestConsultation(audience, consultationCreated, signal, {}, { action: "create" });
      signal.throwIfAborted();
      const thread = {
        id: created.conversationId, title: null, status: "ACTIVE" as const, startedAt: created.startedAt, lastMessageAt: null,
      };
      setThreads((previous) => ({
        items: [thread, ...(previous?.items ?? []).filter(({ id }) => id !== thread.id)],
        nextCursor: previous?.nextCursor ?? null,
      }));
      moveFocus.current = true;
      setCurrent(thread);
      setHistory({ items: [], nextCursor: null });
      setReply(undefined);
      setDraft("");
    }, "create");
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!current || pending || needsCheck || !question || question.length > consultationQuestionMax) return;
    return run(async (signal) => {
      const answer = await requestConsultation(audience, consultationAnswer, signal, {}, {
        action: "send", conversationId: current.id, question,
      });
      signal.throwIfAborted();
      setDraft("");
      setReply(answer);
      // A reply is already confirmed. Refresh its history independently and keep the current reply on failure.
      try {
        const page = await requestConsultation(audience, consultationMessages, signal, { conversation: current.id });
        signal.throwIfAborted();
        setHistory(page);
      } catch (error) {
        if (error instanceof ConsultationError && [401, 403, 404, 410].includes(error.status)) throw error;
        if (!signal.aborted) setFeedback("The reply is available below. Refresh to update its history.");
      }
    }, "send");
  }

  function back() {
    moveFocus.current = true;
    setCurrent(undefined);
    setHistory(undefined);
    setReply(undefined);
    setDraft("");
    void list();
  }

  const moreThreads = threads?.nextCursor;
  const newerMessages = history?.nextCursor;

  if (accessIssue === "sign-in") return (
    <div className="mt-6"><CustomerAccess title="Your consultations"
      description="Sign in to start a conversation or pick up one you’ve already saved."
      href={accountSignInHref("/consultation?view=account")} /></div>
  );

  if (accessIssue) return (
    <section className={`${panel} mt-6`} aria-busy={pending}>
      <h2 className="text-lg font-semibold">{accessIssue === "ended" ? "This guest session has ended" : "Start a guest consultation"}</h2>
      <p className="mt-2 text-sm">
        {accessIssue === "ended"
          ? "A fresh guest session starts with an empty cart and conversation history."
          : "This browser keeps your guest session so you can return to your conversations."}
      </p>
      {feedback && <p className="mt-3 text-sm" role="alert">{feedback}</p>}
      <button className={`${button} mt-4`} type="button" disabled={pending} onClick={() => void startGuest()}>
        {pending ? "Starting…" : accessIssue === "ended" ? "Start a fresh guest session" : "Start guest consultation"}
      </button>
    </section>
  );

  return (
    <section className="mt-6 space-y-4" aria-busy={pending}>
      {feedback && <p className={`${panel} text-sm`} role="alert">{feedback}</p>}
      {pending && <p className="text-sm" role="status">{current ? "Consultation in progress…" : "Loading conversations…"}</p>}
      {canMoveGuest && threads && !current && <GuestConsultationTransfer refresh={list} className={panel} buttonClass={button} />}
      {!current ? (
        <section className={panel} aria-labelledby="consultation-history-title">
          <h2 id="consultation-history-title" ref={heading} tabIndex={-1} className="text-lg font-semibold">Your conversations</h2>
          <p className="mt-2 text-sm">Ask about ring styles, materials or care. Leave out contact details and verification codes.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={button} disabled={pending || needsCheck} onClick={() => void newConversation()}>New conversation</button>
            <button type="button" className={button} disabled={pending} onClick={() => void list()}>Refresh conversations</button>
          </div>
          {(threads?.items.length ?? 0) > 0 && (
            <ul className="mt-4 grid gap-2">
              {threads?.items.map((thread) => (
                <li key={thread.id} className="min-w-0">
                  <button type="button" className={`${button} max-w-full flex-wrap text-left`} disabled={pending} onClick={() => void open(thread)}>
                    <span className="wrap-anywhere">{thread.title || "Ring consultation"}</span>
                    <span className="text-xs font-normal">{date.format(new Date(thread.lastMessageAt ?? thread.startedAt))}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {moreThreads && <button type="button" className={`${button} mt-3`} disabled={pending} onClick={() => void list(moreThreads)}>More conversations</button>}
        </section>
      ) : (
        <section className={panel} aria-labelledby="consultation-thread-title">
          <div className="mb-4 flex flex-wrap gap-2">
            <button type="button" className={button} disabled={pending} onClick={back}>Back to conversations</button>
            <button type="button" className={button} disabled={pending} onClick={() => void open(current)}>Refresh conversation</button>
          </div>
          <h2 id="consultation-thread-title" ref={heading} tabIndex={-1} className="text-lg font-semibold wrap-anywhere">{current.title || "Ring consultation"}</h2>
          {history && (
            <ol aria-label="Conversation messages" className="mt-3 divide-y divide-ring-primary/12">
              {history.items.map((message) => (
                <li key={message.id} className="py-3 text-sm">
                  <p className="font-semibold">{message.role === "USER" ? "You" : "Assistant"}</p>
                  <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{message.content}</p>
                  {message.clarifyingQuestion && <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{message.clarifyingQuestion}</p>}
                </li>
              ))}
            </ol>
          )}
          {newerMessages && (
            <button type="button" className={`${button} my-3`} disabled={pending} onClick={() => void open(current, newerMessages)}>Load newer messages</button>
          )}
          {reply && !history?.items.some(({ id }) => id === reply.messageId) && (
            <div className="mt-3 border-t border-ring-primary/12 py-3 text-sm">
              <p className="font-semibold">Latest reply</p>
              <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{reply.answer || (!reply.answered && "No answer was found.")}</p>
              {reply.clarifyingQuestion && <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{reply.clarifyingQuestion}</p>}
            </div>
          )}
          {current.status === "ACTIVE" && history && (
            <form className="mt-4 grid gap-2" onSubmit={send}>
              <label className="text-sm font-semibold" htmlFor="consultation-question">Your question</label>
              <textarea id="consultation-question" className="rounded-xl border border-ring-primary/20 bg-white p-3 text-sm"
                rows={3} required maxLength={consultationQuestionMax} disabled={pending || needsCheck}
                value={draft} onChange={(event) => setDraft(event.target.value)} />
              <button className={button} type="submit" disabled={pending || needsCheck || !draft.trim()}>Send question</button>
            </form>
          )}
        </section>
      )}
    </section>
  );
}

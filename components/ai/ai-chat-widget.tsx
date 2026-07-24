"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowUp,
  ChevronLeft,
  Plus,
  Sparkles,
  X,
  ChevronDown,
} from "lucide-react";
import { askChat } from "@/lib/ai/chat-api";
import {
  chatUiCopy,
  intentLabel,
  resolveQuickChips,
} from "@/lib/ai/chat-copy";
import type {
  ChatUiMessage,
  QuickChip,
  SuggestedPackage,
  SuggestedProduct,
} from "@/lib/ai/chat-types";
import { formatVND } from "@/lib/formatters";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function AiChatWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatUiMessage[]>([]);
  const [chips, setChips] = useState<QuickChip[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const panelId = useId();
  const prevPathRef = useRef(pathname);

  const isEmpty = messages.length === 0;

  // Close panel on route change; keep conversation history in memory.
  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [open, messages, chips, isPending]);

  useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 220);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  // Keep wheel/touch inside chat from bubbling into page/chapter handlers.
  useEffect(() => {
    if (!open) return;
    const panel = document.getElementById(panelId);
    if (!panel) return;

    const stop = (event: Event) => {
      event.stopPropagation();
    };

    panel.addEventListener("wheel", stop, { capture: true });
    panel.addEventListener("touchstart", stop, { capture: true });
    panel.addEventListener("touchmove", stop, { capture: true });
    panel.addEventListener("touchend", stop, { capture: true });

    return () => {
      panel.removeEventListener("wheel", stop, { capture: true });
      panel.removeEventListener("touchstart", stop, { capture: true });
      panel.removeEventListener("touchmove", stop, { capture: true });
      panel.removeEventListener("touchend", stop, { capture: true });
    };
  }, [open, panelId]);

  function resetChat() {
    setSessionId(undefined);
    setMessages([]);
    setChips([]);
    setError(null);
    setDraft("");
  }

  async function sendQuestion(question: string) {
    const q = question.trim();
    if (!q || isPending) return;

    const userMsg: ChatUiMessage = {
      id: newId(),
      role: "user",
      content: q,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setChips([]);
    setError(null);
    setDraft("");
    setIsPending(true);

    try {
      const res = await askChat({
        question: q,
        chatSessionId: sessionId,
      });
      setSessionId(res.sessionId);

      const assistant: ChatUiMessage = {
        id: res.messageId || newId(),
        role: "assistant",
        content: res.answer,
        intent: res.intent,
        type: res.type,
        sources: res.sources,
        suggestedProducts: res.suggestedProducts,
        suggestedPackages: res.suggestedPackages,
        missingFields: res.missingFields,
        shouldAskClarifyingQuestion: res.shouldAskClarifyingQuestion,
        productFilters: res.productFilters,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistant]);
      setChips(resolveQuickChips(res));
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Không thể kết nối tới trợ lý. Vui lòng thử lại.";
      setError(message);
      setMessages((prev) => [
        ...prev,
        {
          id: newId(),
          role: "assistant",
          content:
            "Xin lỗi, tôi chưa thể trả lời lúc này. Bạn có thể thử lại sau vài giây.",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsPending(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendQuestion(draft);
  }

  return (
    <div
      data-ai-chat-root=""
      className="pointer-events-none fixed top-1/2 right-0 z-80 flex -translate-y-1/2 items-center"
    >
      {/* Panel — opens to the left of the edge tag */}
      <div
        id={panelId}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-hidden={!open}
        data-lenis-prevent=""
        className={cn(
          "pointer-events-auto relative mr-3 origin-right border border-ring-accent/22 bg-ring-background shadow-[0_22px_60px_rgba(10,21,25,0.16)] transition-all ease-(--bioring-ease-out)",
          "flex w-[min(100vw-3.5rem,22.5rem)] flex-col overflow-hidden",
          "rounded-[1.35rem]",
          open
            ? "h-[min(72vh,34rem)] translate-x-0 scale-100 opacity-100 duration-500"
            : "pointer-events-none invisible mr-0 h-0 w-0 max-h-0 translate-x-4 scale-[0.96] opacity-0 duration-700",
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_85%_0%,rgba(201,173,122,0.16),transparent_58%)]"
          aria-hidden
        />

        <header className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-ring-accent/12 px-4 py-3.5">
          <div className="min-w-0">
            <p className={cn(tw.label, "text-ring-accent")}>BioRing</p>
            <h2
              id={titleId}
              className="mt-0.5 font-serif text-[1.35rem] leading-none font-medium tracking-[-0.02em] text-ring-primary"
            >
              Chat with <span className={tw.titleAccent}>AI</span>
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {!isEmpty && (
              <button
                type="button"
                onClick={resetChat}
                className="flex size-8 items-center justify-center rounded-full border border-ring-accent/18 text-shop-muted transition-colors hover:border-ring-accent/40 hover:text-ring-primary"
                aria-label="New chat"
                title="New chat"
              >
                <Plus size={14} strokeWidth={1.5} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex size-8 items-center justify-center rounded-full border border-ring-accent/18 text-shop-muted transition-colors hover:border-ring-accent/40 hover:text-ring-primary"
              aria-label="Close chat"
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>
        </header>

        <div
          ref={listRef}
          data-lenis-prevent=""
          className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [-webkit-overflow-scrolling:touch]"
          onWheel={(e) => e.stopPropagation()}
        >
          {isEmpty ? (
            <EmptyStarters onPick={sendQuestion} disabled={isPending} />
          ) : (
            <div className="flex flex-col gap-4 pb-1">
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              {isPending && <TypingIndicator />}
              {chips.length > 0 && !isPending && (
                <ChipRow chips={chips} onPick={sendQuestion} />
              )}
            </div>
          )}
          {error && (
            <p className="mt-3 font-sans text-[11px] leading-relaxed text-[#A85A54]">
              {error}
            </p>
          )}
        </div>

        <form
          onSubmit={onSubmit}
          className="relative z-10 shrink-0 border-t border-ring-accent/12 bg-white/45 px-3 py-3 backdrop-blur-sm"
        >
          <div className="flex items-end gap-2 rounded-2xl border border-ring-accent/20 bg-white/70 px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
            <textarea
              ref={inputRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendQuestion(draft);
                }
              }}
              placeholder="Hỏi về nhẫn, đá, gói dịch vụ…"
              disabled={isPending}
              className="max-h-24 min-h-[1.5rem] flex-1 resize-none bg-transparent font-sans text-[13px] leading-relaxed font-light text-ring-primary placeholder:text-txt-muted/80 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isPending || !draft.trim()}
              aria-label="Send"
              className={cn(
                "mb-0.5 flex size-8 shrink-0 items-center justify-center rounded-full transition-all duration-300",
                draft.trim() && !isPending
                  ? "bg-ring-primary text-txt-inverse hover:bg-ring-secondary"
                  : "bg-ring-primary/10 text-txt-muted",
              )}
            >
              <ArrowUp size={14} strokeWidth={1.75} />
            </button>
          </div>
        </form>
      </div>

      {/* Vertical edge tag — flush to right viewport edge */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close AI chat" : "Open AI chat"}
        className={cn(
          "pointer-events-auto group flex w-7 flex-col items-center gap-2.5",
          "rounded-l-sm border border-r-0 py-3",
          "shadow-[-6px_0_24px_rgba(10,21,25,0.08)] transition-all ease-(--bioring-ease-out)",
          "hover:w-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent/40 focus-visible:ring-offset-0",
          open
            ? "border-ring-primary/20 bg-ring-primary text-txt-inverse duration-500"
            : "border-ring-primary/10 bg-white text-ring-primary duration-700",
        )}
      >
        <ChevronLeft
          size={12}
          strokeWidth={1.25}
          className={cn(
            "shrink-0 opacity-70 transition-all ease-(--bioring-ease-out)",
            "group-hover:opacity-100 group-hover:-translate-x-0.5",
            open
              ? "rotate-180 text-ring-accent-soft opacity-90 duration-500"
              : "duration-700",
          )}
          aria-hidden
        />
        <span
          className={cn(
            "font-serif text-[12px] leading-none font-medium tracking-tight",
            open ? "text-ring-accent-soft" : "text-ring-primary",
          )}
        >
          {open ? "×" : "ai."}
        </span>
        <span
          className={cn(
            "origin-center py-0.5 font-sans text-[9px] font-medium tracking-[0.2em] uppercase",
            "[writing-mode:vertical-rl] rotate-180",
            open ? "text-txt-inverse/88" : "text-ring-primary/90",
          )}
        >
          {open ? "Close" : "Chat with AI"}
        </span>
      </button>
    </div>
  );
}

function EmptyStarters({
  onPick,
  disabled,
}: {
  onPick: (q: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <p className="font-serif text-[1.05rem] leading-snug font-medium tracking-[-0.01em] text-ring-primary">
        Xin chào — tôi có thể giúp gì?
      </p>
      <p className="mt-1.5 font-sans text-[12px] leading-relaxed font-light text-shop-body/80">
        Chọn gợi ý bên dưới hoặc hỏi về nhẫn, đá quý, gói dịch vụ và chính sách.
      </p>

      <div className="mt-5 flex flex-col gap-4">
        {chatUiCopy.starters.map((group) => (
          <div key={group.id}>
            <p className={cn(tw.label, "mb-2 text-ring-accent/75")}>
              {group.title}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onPick(item.question)}
                  className="rounded-full border border-ring-primary/12 bg-white/55 px-3 py-1.5 font-sans text-[11px] font-light tracking-[0.01em] text-ring-primary/85 transition-all duration-300 hover:border-ring-accent/50 hover:bg-white hover:text-ring-primary disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatUiMessage }) {
  const isUser = message.role === "user";
  const label = intentLabel(message.intent);
  const showClarifyBadge = message.shouldAskClarifyingQuestion;

  return (
    <div
      className={cn("flex flex-col gap-2", isUser ? "items-end" : "items-start")}
    >
      {!isUser && (label || showClarifyBadge) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {label && (
            <span className="rounded-full border border-ring-accent/25 bg-ring-accent/8 px-2 py-0.5 font-sans text-[9px] tracking-[0.18em] text-ring-primary/70 uppercase">
              {label}
            </span>
          )}
          {showClarifyBadge && (
            <span className="rounded-full border border-ring-primary/15 bg-ring-primary/4 px-2 py-0.5 font-sans text-[9px] tracking-[0.14em] text-shop-muted uppercase">
              Cần làm rõ
            </span>
          )}
        </div>
      )}

      <div
        className={cn(
          "max-w-[92%] rounded-2xl px-3.5 py-2.5 font-sans text-[13px] leading-relaxed font-light",
          isUser
            ? "rounded-br-md bg-ring-primary text-txt-inverse"
            : "rounded-bl-md border border-ring-accent/15 bg-white/70 text-shop-body",
        )}
      >
        {message.content}
      </div>

      {!isUser &&
        message.suggestedProducts &&
        message.suggestedProducts.length > 0 && (
          <div className="grid w-full gap-2">
            {message.suggestedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

      {!isUser &&
        message.suggestedPackages &&
        message.suggestedPackages.length > 0 && (
          <div className="grid w-full gap-2">
            {message.suggestedPackages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        )}

      {!isUser && message.sources && message.sources.length > 0 && (
        <SourcesBlock sources={message.sources} />
      )}
    </div>
  );
}

function ProductCard({ product }: { product: SuggestedProduct }) {
  return (
    <article className="overflow-hidden rounded-xl border border-ring-accent/18 bg-white/75">
      <div className="flex gap-3 p-2.5">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-ring-background-warm">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-ring-accent/40">
              <Sparkles size={16} strokeWidth={1.25} />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-serif text-[15px] font-medium text-ring-primary">
            {product.name}
          </h3>
          {typeof product.price === "number" && (
            <p className="mt-0.5 font-sans text-[11px] tracking-wide text-ring-accent">
              {formatVND(product.price)}
            </p>
          )}
          <p className="mt-1 line-clamp-2 font-sans text-[11px] leading-snug font-light text-shop-muted">
            {[product.material, product.style, product.stoneName]
              .filter(Boolean)
              .join(" · ") || product.reason || product.description}
          </p>
        </div>
      </div>
    </article>
  );
}

function PackageCard({ pkg }: { pkg: SuggestedPackage }) {
  return (
    <article className="rounded-xl border border-ring-accent/18 bg-white/75 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-serif text-[15px] font-medium text-ring-primary">
          {pkg.name}
        </h3>
        {typeof pkg.price === "number" && (
          <span className="shrink-0 font-sans text-[11px] text-ring-accent">
            {formatVND(pkg.price)}
          </span>
        )}
      </div>
      {pkg.description && (
        <p className="mt-1 font-sans text-[11px] leading-snug font-light text-shop-muted">
          {pkg.description}
        </p>
      )}
    </article>
  );
}

function SourcesBlock({
  sources,
}: {
  sources: NonNullable<ChatUiMessage["sources"]>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 font-sans text-[10px] tracking-[0.16em] text-txt-muted uppercase transition-colors hover:text-ring-primary"
      >
        Nguồn ({sources.length})
        <ChevronDown
          size={12}
          className={cn("transition-transform", open && "rotate-180")}
        />
      </button>
      {open && (
        <ul className="mt-1.5 space-y-1 border-l border-ring-accent/20 pl-2.5">
          {sources.map((s, i) => (
            <li
              key={`${s.documentId ?? s.source ?? "src"}-${i}`}
              className="font-sans text-[11px] font-light text-shop-muted"
            >
              {s.source ?? s.documentId ?? "Tài liệu"}
              {typeof s.page === "number" ? ` · tr.${s.page}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChipRow({
  chips,
  onPick,
}: {
  chips: QuickChip[];
  onPick: (q: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {chips.map((chip) => (
        <button
          key={`${chip.label}-${chip.question}`}
          type="button"
          onClick={() => onPick(chip.question)}
          className="rounded-full border border-ring-accent/35 bg-ring-accent/8 px-3 py-1.5 font-sans text-[11px] font-light text-ring-primary transition-all duration-300 hover:border-ring-accent/70 hover:bg-ring-accent/16"
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-ring-accent/15 bg-white/70 px-3.5 py-3">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-pulse rounded-full bg-ring-accent/55"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
      <span className="ml-1.5 font-sans text-[11px] tracking-wide text-txt-muted">
        Đang soạn…
      </span>
    </div>
  );
}
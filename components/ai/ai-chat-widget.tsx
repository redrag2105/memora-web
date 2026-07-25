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
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap-setup";
import {
  BIORING_EASE_IN,
  BIORING_EASE_OUT,
} from "@/components/landing/bioring-motion";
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

/** Shared glass recipes — light frosted cream + champagne */
const glass = {
  panel:
    "border border-ring-accent/22 bg-[rgba(255,252,246,0.82)] shadow-[0_28px_80px_rgba(10,21,25,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl",
  bubbleLight:
    "rounded-full border border-white/70 bg-white/55 text-shop-body shadow-[0_8px_28px_rgba(10,21,25,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl",
  bubbleDark:
    "rounded-full border border-ring-primary/15 bg-ring-primary/88 text-txt-inverse shadow-[0_0_28px_rgba(201,173,122,0.16),0_10px_32px_rgba(10,21,25,0.14),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl",
  bubbleSoft:
    "rounded-full border border-ring-accent/20 bg-white/50 text-ring-primary/82 shadow-[0_6px_20px_rgba(10,21,25,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-lg transition-all duration-500 hover:border-ring-accent/45 hover:bg-white/75 hover:text-ring-primary",
  chip:
    "rounded-full border border-ring-accent/22 bg-white/45 text-ring-primary/80 backdrop-blur-md transition-all duration-500 hover:border-ring-accent/50 hover:bg-white/70 hover:text-ring-primary",
  iconBtn:
    "flex size-8 items-center justify-center rounded-full border border-ring-primary/12 bg-white/50 text-shop-muted backdrop-blur-md transition-all duration-500 hover:border-ring-accent/40 hover:bg-white/80 hover:text-ring-primary",
  composer:
    "rounded-full border border-ring-accent/28 bg-white/60 shadow-[0_0_32px_rgba(201,173,122,0.14),0_10px_32px_rgba(10,21,25,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl",
  sendNested:
    "flex size-9 shrink-0 items-center justify-center rounded-full border border-ring-primary/12 bg-ring-primary/90 text-txt-inverse transition-all duration-500",
} as const;

export function AiChatWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const [ready, setReady] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatUiMessage[]>([]);
  const [chips, setChips] = useState<QuickChip[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const panelId = useId();
  const prevPathRef = useRef(pathname);

  const isEmpty = messages.length === 0;

  useEffect(() => {
    if (open) setPresent(true);
  }, [open]);

  useGSAP(
    () => {
      if (!present) return;
      const panel = panelRef.current;
      if (!panel) return;

      const reduced = prefersReducedMotion();
      const layers = panel.querySelectorAll("[data-chat-layer]");

      gsap.killTweensOf([panel, layers]);

      if (open) {
        if (reduced) {
          gsap.set(panel, { autoAlpha: 1, x: 0, scale: 1 });
          gsap.set(layers, { autoAlpha: 1, y: 0 });
          setReady(true);
          return;
        }

        gsap.set(panel, {
          autoAlpha: 0,
          x: 14,
          scale: 0.992,
          transformOrigin: "100% 50%",
        });
        gsap.set(layers, { autoAlpha: 0, y: 6 });

        const tl = gsap.timeline({
          defaults: { ease: "ring-glide" },
          onComplete: () => setReady(true),
        });

        tl.to(panel, {
          autoAlpha: 1,
          x: 0,
          scale: 1,
          duration: 0.52,
        }).to(
          layers,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.42,
            stagger: 0.04,
            ease: BIORING_EASE_OUT,
          },
          0.06,
        );
      } else {
        setReady(false);

        if (reduced) {
          gsap.set(panel, { autoAlpha: 0 });
          setPresent(false);
          return;
        }

        gsap.set(panel, { transformOrigin: "100% 50%" });

        const tl = gsap.timeline({
          onComplete: () => setPresent(false),
        });

        tl.to(
          layers,
          {
            autoAlpha: 0,
            y: 2,
            duration: 0.16,
            stagger: 0.015,
            ease: "sine.in",
          },
          0,
        );

        // Shrink almost to nothing; pull-in stays soft / secondary
        tl.to(
          panel,
          {
            scale: 0.06,
            duration: 0.28,
            ease: "power2.in",
          },
          0,
        ).to(
          panel,
          {
            x: 18,
            autoAlpha: 0,
            duration: 0.34,
            ease: "sine.in",
          },
          0.04,
        );
      }
    },
    { dependencies: [open, present], scope: rootRef },
  );

  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;
    setOpen(false);
  }, [pathname]);

  // Empty state: stay at top. Conversation: follow latest message.
  useEffect(() => {
    if (!open || !ready) return;
    const el = listRef.current;
    if (!el) return;
    if (isEmpty && !isPending) {
      el.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [open, ready, isEmpty, messages, chips, isPending]);

  useEffect(() => {
    if (open && ready) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(t);
    }
  }, [open, ready]);

  useEffect(() => {
    if (!present) return;
    const panel = panelRef.current;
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
  }, [present]);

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
      ref={rootRef}
      data-ai-chat-root=""
      className="pointer-events-none fixed top-1/2 right-0 z-80 flex -translate-y-1/2 items-center"
    >
      {present && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          aria-hidden={!open}
          data-lenis-prevent=""
          className={cn(
            "pointer-events-auto relative mr-3 origin-right overflow-hidden",
            "flex h-[min(74vh,36rem)] w-[min(100vw-3.5rem,23rem)] flex-col",
            "rounded-[1.75rem]",
            glass.panel,
            "will-change-[transform,opacity]",
          )}
          style={{ visibility: "hidden" }}
        >
          {/* Soft champagne atmosphere */}
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_85%_55%_at_90%_-5%,rgba(201,173,122,0.2),transparent_55%),radial-gradient(ellipse_60%_40%_at_0%_100%,rgba(242,236,227,0.7),transparent_50%)]"
            aria-hidden
          />

          <header
            data-chat-layer=""
            className="relative z-10 flex shrink-0 items-center justify-between gap-3 px-5 pt-5 pb-3"
          >
            <div className="min-w-0">
              <div className="mb-3 flex items-center gap-1.5" aria-hidden>
                <span className="size-1.5 rounded-full bg-ring-primary/20" />
                <span className="size-1.5 rounded-full bg-ring-primary/14" />
                <span className="size-1.5 rounded-full bg-ring-primary/8" />
              </div>
              <p className={cn(tw.label, "text-ring-accent/75")}>BioRing</p>
              <h2
                id={titleId}
                className="mt-1 font-serif text-[1.4rem] leading-none font-medium tracking-[-0.02em] text-ring-primary"
              >
                Chat with <span className={tw.titleAccent}>AI</span>
              </h2>
            </div>
            <div className="flex items-center gap-1.5 self-start pt-0.5">
              {!isEmpty && (
                <button
                  type="button"
                  onClick={resetChat}
                  className={glass.iconBtn}
                  aria-label="New chat"
                  title="New chat"
                >
                  <Plus size={13} strokeWidth={1.4} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={glass.iconBtn}
                aria-label="Close chat"
              >
                <X size={13} strokeWidth={1.4} />
              </button>
            </div>
          </header>

          <div
            ref={listRef}
            data-chat-layer=""
            data-lenis-prevent=""
            className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 [-webkit-overflow-scrolling:touch]"
            onWheel={(e) => e.stopPropagation()}
          >
            {isEmpty ? (
              <EmptyStarters onPick={sendQuestion} disabled={isPending} />
            ) : (
              <div className="flex flex-col gap-3 pb-2">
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
              <p className="mt-3 px-1 font-sans text-[11px] leading-relaxed text-[#A85A54]">
                {error}
              </p>
            )}
          </div>

          <form
            data-chat-layer=""
            onSubmit={onSubmit}
            className="relative z-10 shrink-0 px-4 pt-2 pb-4"
          >
            <div
              className={cn(
                "flex items-center gap-2 py-1.5 pr-1.5 pl-4",
                glass.composer,
                "transition-[box-shadow,border-color] duration-500",
                "focus-within:border-ring-accent/45 focus-within:shadow-[0_0_36px_rgba(201,173,122,0.2),0_12px_36px_rgba(10,21,25,0.1),inset_0_1px_0_rgba(255,255,255,1)]",
              )}
            >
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
                className="max-h-20 min-h-[1.5rem] flex-1 resize-none bg-transparent py-2 font-sans text-[13px] leading-relaxed font-light tracking-[0.01em] text-ring-primary placeholder:text-txt-muted/75 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isPending || !draft.trim()}
                aria-label="Send"
                className={cn(
                  glass.sendNested,
                  draft.trim() && !isPending
                    ? "hover:bg-ring-secondary"
                    : "opacity-40",
                )}
              >
                <ArrowUp size={14} strokeWidth={1.6} />
              </button>
            </div>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close AI chat" : "Open AI chat"}
        className={cn(
          "pointer-events-auto group flex w-7 flex-col items-center gap-2.5",
          "rounded-l-sm border border-r-0 py-3",
          "shadow-[-6px_0_24px_rgba(10,21,25,0.1)] transition-all ease-(--bioring-ease-out)",
          "hover:w-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-accent/40 focus-visible:ring-offset-0",
          open
            ? "border-ring-primary/18 bg-ring-primary text-txt-inverse duration-500"
            : "border-ring-primary/10 bg-white/90 text-ring-primary backdrop-blur-md duration-700",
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
            open ? "text-txt-inverse/85" : "text-ring-primary/90",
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
    <div className="flex flex-col px-1">
      <p className="font-serif text-[1.15rem] leading-snug font-medium tracking-[-0.015em] text-ring-primary">
        Xin chào — tôi có thể giúp gì?
      </p>
      <p className="mt-2 font-sans text-[12px] leading-relaxed font-light text-shop-body/70">
        Chọn gợi ý bên dưới hoặc hỏi về nhẫn, đá quý, gói dịch vụ.
      </p>

      <div className="mt-5 flex flex-col gap-4">
        {chatUiCopy.starters.map((group) => (
          <div key={group.id}>
            <p className={cn(tw.label, "mb-2.5 text-ring-accent/70")}>
              {group.title}
            </p>
            <div className="flex flex-wrap gap-2">
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onPick(item.question)}
                  className={cn(
                    "px-3.5 py-2 text-left font-sans text-[12px] leading-snug font-light disabled:opacity-40",
                    glass.bubbleSoft,
                  )}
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
      className={cn(
        "flex flex-col gap-2",
        isUser ? "items-end" : "items-start",
      )}
    >
      {!isUser && (label || showClarifyBadge) && (
        <div className="flex flex-wrap items-center gap-1.5 px-1">
          {label && (
            <span className="rounded-full border border-ring-accent/30 bg-ring-accent/10 px-2.5 py-0.5 font-sans text-[8px] tracking-[0.18em] text-ring-accent uppercase backdrop-blur-sm">
              {label}
            </span>
          )}
          {showClarifyBadge && (
            <span className="rounded-full border border-ring-primary/12 bg-white/50 px-2.5 py-0.5 font-sans text-[8px] tracking-[0.14em] text-shop-muted uppercase">
              Cần làm rõ
            </span>
          )}
        </div>
      )}

      <div
        className={cn(
          "max-w-[92%] px-4 py-2.5 font-sans text-[13px] leading-relaxed font-light tracking-[0.01em]",
          // Long messages: soften capsule → soft rounded pill ends still, but allow multi-line
          "rounded-[1.35rem]",
          isUser ? glass.bubbleDark : glass.bubbleLight,
          isUser ? "rounded-br-lg" : "rounded-bl-lg",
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
    <article
      className={cn(
        "overflow-hidden rounded-4xl border border-ring-accent/18 bg-white/55 backdrop-blur-xl",
        "shadow-[0_8px_24px_rgba(10,21,25,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]",
      )}
    >
      <div className="flex gap-3 p-2.5">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-ring-background-warm">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-ring-accent/40">
              <Sparkles size={15} strokeWidth={1.2} />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 py-0.5">
          <h3 className="truncate font-serif text-[15px] font-medium text-ring-primary">
            {product.name}
          </h3>
          {typeof product.price === "number" && (
            <p className="mt-0.5 font-sans text-[10px] tracking-[0.12em] text-ring-accent uppercase">
              {formatVND(product.price)}
            </p>
          )}
          <p className="mt-1 line-clamp-2 font-sans text-[11px] leading-snug font-light text-shop-muted">
            {[product.material, product.style, product.stoneName]
              .filter(Boolean)
              .join(" · ") ||
              product.reason ||
              product.description}
          </p>
        </div>
      </div>
    </article>
  );
}

function PackageCard({ pkg }: { pkg: SuggestedPackage }) {
  return (
    <article className="rounded-4xl border border-ring-accent/18 bg-white/55 px-3.5 py-3 backdrop-blur-xl shadow-[0_8px_24px_rgba(10,21,25,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-serif text-[15px] font-medium text-ring-primary">
          {pkg.name}
        </h3>
        {typeof pkg.price === "number" && (
          <span className="shrink-0 font-sans text-[10px] tracking-widest text-ring-accent uppercase">
            {formatVND(pkg.price)}
          </span>
        )}
      </div>
      {pkg.description && (
        <p className="mt-1.5 font-sans text-[11px] leading-snug font-light text-shop-muted">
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
    <div className="w-full px-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 font-sans text-[9px] tracking-[0.2em] text-txt-muted uppercase transition-colors duration-500 hover:text-ring-primary"
      >
        Nguồn ({sources.length})
        <ChevronDown
          size={11}
          strokeWidth={1.4}
          className={cn(
            "transition-transform duration-500",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <ul className="mt-2 space-y-1 border-l border-ring-accent/20 pl-2.5">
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
          className={cn(
            "px-3.5 py-1.5 font-sans text-[11px] font-light",
            glass.chip,
          )}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}

function TypingIndicator() {
  return (
    <div
      className={cn(
        "flex items-center gap-2 self-start px-4 py-3",
        glass.bubbleLight,
        "rounded-[1.35rem] rounded-bl-lg",
      )}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-pulse rounded-full bg-ring-accent-soft/70"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
      <span className="ml-1 font-sans text-[10px] tracking-[0.16em] text-txt-muted uppercase">
        Đang soạn
      </span>
    </div>
  );
}
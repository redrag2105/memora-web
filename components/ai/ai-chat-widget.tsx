"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  History,
  Plus,
  Sparkles,
  X,
  ChevronDown,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap-setup";
import {
  MEMORA_EASE_IN,
  MEMORA_EASE_OUT,
} from "@/components/landing/memora-motion";
import {
  askChat,
  getChatMessages,
  getStoredGuestChatSessionId,
  listChatSessions,
  setStoredGuestChatSessionId,
  type ChatSession,
} from "@/lib/ai/chat-api";
import {
  chatUiCopy,
  intentLabel,
  resolveQuickChips,
} from "@/lib/ai/chat-strings";
import type {
  ChatHistoryMessage,
  ChatUiMessage,
  ClarificationData,
  QuickChip,
  SuggestedPackage,
  SuggestedProduct,
} from "@/lib/ai/chat-types";
import { formatVND } from "@/lib/formatters";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function sortSessionsDesc(sessions: ChatSession[]): ChatSession[] {
  return [...sessions].sort((a, b) => {
    const ta = Date.parse(a.updatedAt || a.createdAt || "") || 0;
    const tb = Date.parse(b.updatedAt || b.createdAt || "") || 0;
    return tb - ta;
  });
}

function sessionLabel(session: ChatSession): string {
  const title = session.title?.trim();
  if (title) return title;
  const stamp = session.updatedAt || session.createdAt;
  if (stamp) {
    const d = new Date(stamp);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }
  return "Hội thoại trước";
}

function mapHistoryToUi(msg: ChatHistoryMessage): ChatUiMessage {
  return {
    id: msg.id,
    role: msg.role === "user" ? "user" : "assistant",
    content: msg.content,
    intent: msg.intent ?? undefined,
    type: msg.type ?? undefined,
    sources: msg.sources,
    suggestedProducts: msg.suggestedProducts,
    createdAt: msg.createdAt || new Date().toISOString(),
  };
}

function sortMessagesAsc(list: ChatUiMessage[]) {
  return [...list].sort((a, b) => {
    const ta = Date.parse(a.createdAt) || 0;
    const tb = Date.parse(b.createdAt) || 0;
    return ta - tb;
  });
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
  chip: "rounded-full border border-ring-accent/22 bg-white/45 text-ring-primary/80 backdrop-blur-md transition-all duration-500 hover:border-ring-accent/50 hover:bg-white/70 hover:text-ring-primary",
  iconBtn:
    "flex size-8 items-center justify-center rounded-full border border-ring-primary/12 bg-white/50 text-shop-muted backdrop-blur-md transition-all duration-500 hover:border-ring-accent/40 hover:bg-white/80 hover:text-ring-primary",
  composer:
    "rounded-full border border-ring-accent/28 bg-white/60 shadow-[0_0_32px_rgba(201,173,122,0.14),0_10px_32px_rgba(10,21,25,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl",
  sendNested:
    "flex size-9 shrink-0 items-center justify-center rounded-full border border-ring-primary/12 bg-ring-primary/90 text-txt-inverse transition-all duration-500",
} as const;

export function AiChatWidget() {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const [open, setOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const [ready, setReady] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatUiMessage[]>([]);
  const [chips, setChips] = useState<QuickChip[]>([]);
  const [clarification, setClarification] = useState<ClarificationData | null>(
    null,
  );
  const [draft, setDraft] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [retryQuestion, setRetryQuestion] = useState<string | null>(null);
  const [faqOpen, setFaqOpen] = useState(false);
  const [faqPresent, setFaqPresent] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [pastSessions, setPastSessions] = useState<ChatSession[]>([]);
  const [showSessionHistory, setShowSessionHistory] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const faqPanelRef = useRef<HTMLDivElement>(null);
  const fabHitRef = useRef<HTMLButtonElement>(null);
  const fabRef = useRef<HTMLSpanElement>(null);
  const fabChevronRef = useRef<SVGSVGElement>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const restoringScrollRef = useRef(false);
  const titleId = useId();
  const panelId = useId();
  const prevPathRef = useRef(pathname);

  const isEmpty = messages.length === 0;

  useEffect(() => {
    if (open) setPresent(true);
  }, [open]);

  useEffect(() => {
    if (faqOpen) setFaqPresent(true);
  }, [faqOpen]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setHistoryLoading(true);
      try {
        const sessions = await listChatSessions().catch(
          () => [] as ChatSession[],
        );
        if (cancelled) return;
        const sorted = sortSessionsDesc(sessions);
        setPastSessions(sorted);

        const stored = getStoredGuestChatSessionId();

        const latestId =
          (stored && sorted.some((s) => s.id === stored) ? stored : null) ||
          sorted[0]?.id;

        if (!latestId) {
          setHistoryLoading(false);
          return;
        }

        const page = await getChatMessages(latestId, { limit: 30 });
        if (cancelled) return;

        const mapped = sortMessagesAsc(page.messages.map(mapHistoryToUi));
        setSessionId(latestId);
        setStoredGuestChatSessionId(latestId);
        setMessages(mapped);
        setHasMore(page.hasMore);
        setNextCursor(page.nextCursor ?? mapped[0]?.id ?? null);
      } catch {
        // No history / cookie not ready — start empty
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  async function loadOlderMessages() {
    if (!sessionId || !hasMore || loadingMore || !nextCursor) return;
    const el = listRef.current;
    if (!el) return;

    setLoadingMore(true);
    restoringScrollRef.current = true;
    const prevHeight = el.scrollHeight;
    const prevTop = el.scrollTop;

    try {
      const page = await getChatMessages(sessionId, {
        limit: 30,
        before: nextCursor,
      });
      const older = sortMessagesAsc(page.messages.map(mapHistoryToUi));
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const merged = [...older.filter((m) => !seen.has(m.id)), ...prev];
        return merged;
      });
      setHasMore(page.hasMore);
      setNextCursor(
        page.nextCursor ?? (page.hasMore && older[0]?.id ? older[0].id : null),
      );

      requestAnimationFrame(() => {
        const list = listRef.current;
        if (!list) return;
        list.scrollTop = list.scrollHeight - prevHeight + prevTop;
        restoringScrollRef.current = false;
      });
    } catch {
      restoringScrollRef.current = false;
    } finally {
      setLoadingMore(false);
    }
  }

  useGSAP(
    () => {
      if (!present) return;
      const panel = panelRef.current;
      if (!panel) return;

      const reduced = prefersReducedMotion();
      const layers = panel.querySelectorAll("[data-chat-layer]");

      gsap.killTweensOf([panel, layers]);

      if (open) {
        // Anchor to latest while panel is still invisible so open doesn't flash the top.
        const list = listRef.current;
        if (list && !restoringScrollRef.current) {
          list.scrollTop = list.scrollHeight;
        }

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
          onStart: () => {
            const listEl = listRef.current;
            if (listEl && !restoringScrollRef.current) {
              listEl.scrollTop = listEl.scrollHeight;
            }
          },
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
            ease: MEMORA_EASE_OUT,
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

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      const root = rootRef.current;
      if (!root) return;
      const target = event.target as Node | null;
      if (target && root.contains(target)) return;
      setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Pin to latest before paint — do not wait for open animation (`ready`),
  // otherwise the list flashes at the top then jumps.
  useLayoutEffect(() => {
    if (!present || historyLoading) return;
    if (restoringScrollRef.current) return;
    const el = listRef.current;
    if (!el) return;
    if (isEmpty && !isPending) {
      el.scrollTop = 0;
      return;
    }
    el.scrollTop = el.scrollHeight;
  }, [
    present,
    open,
    historyLoading,
    isEmpty,
    messages,
    chips,
    isPending,
    clarification,
    retryQuestion,
  ]);

  function onMessageListScroll() {
    const el = listRef.current;
    if (!el || loadingMore || !hasMore) return;
    if (el.scrollTop <= 72) {
      void loadOlderMessages();
    }
  }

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

  useGSAP(
    () => {
      if (!faqPresent) return;
      const el = faqPanelRef.current;
      if (!el) return;

      const reduced = prefersReducedMotion();
      gsap.killTweensOf(el);

      if (faqOpen) {
        if (reduced) {
          gsap.set(el, { autoAlpha: 1, y: 0, scale: 1 });
          return;
        }

        gsap.fromTo(
          el,
          {
            autoAlpha: 0,
            y: 16,
            scale: 0.985,
            transformOrigin: "50% 100%",
          },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.78,
            ease: MEMORA_EASE_OUT,
          },
        );
      } else {
        if (reduced) {
          gsap.set(el, { autoAlpha: 0 });
          setFaqPresent(false);
          return;
        }

        gsap.to(el, {
          autoAlpha: 0,
          y: 12,
          scale: 0.985,
          duration: 0.32,
          ease: MEMORA_EASE_IN,
          transformOrigin: "50% 100%",
          onComplete: () => setFaqPresent(false),
        });
      }
    },
    { dependencies: [faqOpen, faqPresent] },
  );

  useGSAP(
    () => {
      const hit = fabHitRef.current;
      const fab = fabRef.current;
      const chevron = fabChevronRef.current;
      if (!hit || !fab) return;

      const reduced = prefersReducedMotion();
      const closedAngle = 180;
      const hoverAngle = 0;

      gsap.set(fab, { x: 0, force3D: true });
      if (chevron) {
        gsap.set(chevron, {
          rotation: closedAngle,
          x: 0,
          opacity: 0.7,
          transformOrigin: "50% 50%",
          force3D: true,
        });
      }

      if (reduced) return;

      // Hover listeners stay on the stationary hit zone so the gap left by the
      // slide-out still counts as hovered (avoids cursor jitter at the edge).
      const xTo = gsap.quickTo(fab, "x", {
        duration: 0.55,
        ease: "power3.out",
      });
      const rotTo = chevron
        ? gsap.quickTo(chevron, "rotation", {
            duration: 0.55,
            ease: "power3.out",
          })
        : null;
      const chevronXTo = chevron
        ? gsap.quickTo(chevron, "x", {
            duration: 0.55,
            ease: "power3.out",
          })
        : null;
      const opacityTo = chevron
        ? gsap.quickTo(chevron, "opacity", {
            duration: 0.4,
            ease: "power2.out",
          })
        : null;

      const onEnter = () => {
        xTo(-10);
        if (!openRef.current) {
          rotTo?.(hoverAngle);
          chevronXTo?.(-2);
          opacityTo?.(1);
        } else {
          opacityTo?.(0.9);
        }
      };
      const onLeave = () => {
        xTo(0);
        rotTo?.(closedAngle);
        chevronXTo?.(0);
        opacityTo?.(openRef.current ? 0.9 : 0.7);
      };

      hit.addEventListener("pointerenter", onEnter);
      hit.addEventListener("pointerleave", onLeave);
      hit.addEventListener("focus", onEnter);
      hit.addEventListener("blur", onLeave);

      return () => {
        hit.removeEventListener("pointerenter", onEnter);
        hit.removeEventListener("pointerleave", onLeave);
        hit.removeEventListener("focus", onEnter);
        hit.removeEventListener("blur", onLeave);
        gsap.killTweensOf(fab);
        if (chevron) gsap.killTweensOf(chevron);
      };
    },
    { dependencies: [isLanding], scope: rootRef },
  );

  // Keep chevron at ">" when chat opens/closes without resetting hover listeners.
  useGSAP(
    () => {
      const chevron = fabChevronRef.current;
      if (!chevron) return;
      gsap.to(chevron, {
        rotation: 180,
        x: 0,
        opacity: open ? 0.9 : 0.7,
        duration: prefersReducedMotion() ? 0 : 0.45,
        ease: "power3.out",
        overwrite: "auto",
      });
    },
    { dependencies: [open] },
  );

  const hasMultipleSessions = pastSessions.length > 1;

  function startNewChat() {
    setSessionId(undefined);
    setStoredGuestChatSessionId(null);
    setMessages([]);
    setChips([]);
    setClarification(null);
    setRetryQuestion(null);
    setFaqOpen(false);
    setFaqPresent(false);
    setDraft("");
    setHasMore(false);
    setNextCursor(null);
    setShowSessionHistory(false);
  }

  async function openSessionPicker() {
    setShowSessionHistory(true);
    setFaqOpen(false);
    setFaqPresent(false);
    try {
      const sessions = await listChatSessions();
      setPastSessions(sortSessionsDesc(sessions));
    } catch {
      setPastSessions([]);
    }
  }

  async function openPastSession(id: string) {
    if (!id || isPending) return;
    if (id === sessionId && !showSessionHistory) return;
    setHistoryLoading(true);
    setShowSessionHistory(false);
    setChips([]);
    setClarification(null);
    setRetryQuestion(null);
    setFaqOpen(false);
    setFaqPresent(false);
    setDraft("");
    try {
      const page = await getChatMessages(id, { limit: 30 });
      const mapped = sortMessagesAsc(page.messages.map(mapHistoryToUi));
      setSessionId(id);
      setStoredGuestChatSessionId(id);
      setMessages(mapped);
      setHasMore(page.hasMore);
      setNextCursor(page.nextCursor ?? mapped[0]?.id ?? null);
    } catch {
      setMessages([]);
      setHasMore(false);
      setNextCursor(null);
      setShowSessionHistory(true);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function refreshSessions() {
    try {
      const sessions = await listChatSessions();
      setPastSessions(sortSessionsDesc(sessions));
    } catch {
      // keep previous list
    }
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
    setClarification(null);
    setRetryQuestion(null);
    setFaqOpen(false);
    setDraft("");
    setIsPending(true);
    setShowSessionHistory(false);

    try {
      const res = await askChat({
        question: q,
        chatSessionId: sessionId,
      });
      if (res.sessionId) {
        setSessionId(res.sessionId);
        setStoredGuestChatSessionId(res.sessionId);
        void refreshSessions();
      }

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
        clarificationData: res.clarificationData,
        productFilters: res.productFilters,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistant]);

      // clarificationData = thiếu thông tin (chips/slider)
      // suggestionChips = đủ filter nhưng 0 sản phẩm (gateway luôn trả [], chỉ render khi length > 0)
      const clarificationChips = resolveQuickChips(res);
      if (clarificationChips.length > 0) {
        setChips(clarificationChips);
      } else if (res.suggestionChips?.length > 0) {
        setChips(res.suggestionChips);
      } else {
        setChips([]);
      }

      setClarification(
        (res.shouldAskClarifyingQuestion || res.type === "clarification") &&
          res.clarificationData?.inputType === "slider"
          ? res.clarificationData
          : null,
      );
      setRetryQuestion(null);
    } catch {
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
      setRetryQuestion(q);
    } finally {
      setIsPending(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendQuestion(draft);
  }

  // Landing page only — hide on collection, design, detail, etc.
  if (!isLanding) return null;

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
            "flex h-[min(80vh,40rem)] w-[min(100vw-3.5rem,40rem)] flex-col",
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
              <h2
                id={titleId}
                className="mt-1 font-serif text-[1.4rem] leading-none font-medium tracking-[-0.02em] text-ring-primary"
              >
                Chat with{" "}
                <span
                  className={cn(
                    tw.titleAccent,
                    "text-ring-accent/95 drop-shadow-[0_2px_10px_rgba(201,173,122,0.18)]",
                  )}
                >
                  Memora AI
                </span>
              </h2>
            </div>
            <div className="flex items-center gap-1.5 self-start pt-0.5">
              {hasMultipleSessions ? (
                <button
                  type="button"
                  onClick={() => {
                    if (showSessionHistory) setShowSessionHistory(false);
                    else void openSessionPicker();
                  }}
                  className={cn(
                    glass.iconBtn,
                    showSessionHistory &&
                      "border-ring-accent/40 bg-white/80 text-ring-primary",
                  )}
                  aria-label={
                    showSessionHistory ? "Đóng lịch sử chat" : "Lịch sử chat"
                  }
                  title={showSessionHistory ? "Đóng lịch sử" : "Lịch sử chat"}
                  aria-pressed={showSessionHistory}
                >
                  <History size={13} strokeWidth={1.4} />
                </button>
              ) : (
                !isEmpty && (
                  <button
                    type="button"
                    onClick={startNewChat}
                    className={glass.iconBtn}
                    aria-label="New chat"
                    title="New chat"
                  >
                    <Plus size={13} strokeWidth={1.4} />
                  </button>
                )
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
            onScroll={onMessageListScroll}
            className={cn(
              "relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 [-webkit-overflow-scrolling:touch]",
              "border-y border-ring-accent/18",
            )}
            onWheel={(e) => e.stopPropagation()}
          >
            {historyLoading ? (
              <div className="flex h-full min-h-32 items-center justify-center">
                <span className="font-sans text-[11px] tracking-[0.18em] text-txt-muted uppercase">
                  Đang tải hội thoại…
                </span>
              </div>
            ) : showSessionHistory ? (
              <SessionHistoryList
                sessions={pastSessions}
                activeId={sessionId}
                onPick={openPastSession}
                onNewChat={startNewChat}
                disabled={isPending}
              />
            ) : isEmpty ? (
              <EmptyStarters onPick={sendQuestion} disabled={isPending} />
            ) : (
              <div className="flex flex-col gap-3 pb-2">
                {(hasMore || loadingMore) && (
                  <div className="flex justify-center py-1">
                    <span className="font-sans text-[10px] tracking-[0.16em] text-txt-muted/80 uppercase">
                      {loadingMore
                        ? "Đang tải thêm…"
                        : "Cuộn lên để xem tin cũ"}
                    </span>
                  </div>
                )}
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}
                {isPending && <TypingIndicator />}
                {chips.length > 0 && !isPending && (
                  <ChipRow chips={chips} onPick={sendQuestion} />
                )}
                {clarification && !isPending && (
                  <BudgetSlider data={clarification} onConfirm={sendQuestion} />
                )}
                {retryQuestion && !isPending && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => sendQuestion(retryQuestion)}
                      disabled={isPending}
                      className={cn(
                        "w-full rounded-2xl border border-ring-accent/20 bg-white/45 px-4 py-3 text-center font-sans text-[12px] font-medium text-ring-primary/90",
                        "backdrop-blur-xl transition-all duration-500 hover:-translate-y-0.5 hover:border-ring-accent/45 hover:bg-white/70",
                        "motion-reduce:hover:translate-y-0",
                      )}
                    >
                      Thử lại
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <form
            data-chat-layer=""
            onSubmit={onSubmit}
            className="relative isolate z-50 shrink-0 px-4 pt-2 pb-4"
          >
            {!isEmpty && faqPresent && (
              <div
                ref={faqPanelRef}
                className={cn(
                  "absolute right-2 bottom-[calc(100%-0.25rem)] left-2 z-50 origin-bottom will-change-[transform,opacity]",
                  !faqOpen && "pointer-events-none",
                )}
                style={{ visibility: "hidden" }}
                aria-hidden={!faqOpen}
              >
                <div
                  className={cn(
                    "relative overflow-hidden rounded-4xl",
                    "border border-ring-accent/28 bg-[rgba(255,252,246,0.97)]",
                    "shadow-[0_10px_28px_rgba(10,21,25,0.16),0_32px_80px_rgba(10,21,25,0.22),0_0_0_1px_rgba(201,173,122,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]",
                    "backdrop-blur-2xl",
                    "before:pointer-events-none before:absolute before:inset-0 before:bg-[radial-gradient(ellipse_80%_60%_at_10%_0%,rgba(201,173,122,0.16),transparent_55%)] before:content-['']",
                  )}
                >
                  <FaqStarters
                    onPick={sendQuestion}
                    onCollapse={() => setFaqOpen(false)}
                    disabled={isPending}
                  />
                </div>
              </div>
            )}

            <div className="relative z-30 flex items-center gap-2">
              {!isEmpty && !isPending && (
                <button
                  type="button"
                  onClick={() => setFaqOpen((v) => !v)}
                  aria-expanded={faqOpen}
                  className={cn(
                    "group inline-flex shrink-0 items-center gap-2 rounded-full border border-ring-accent/18 bg-white/55 px-3.5 py-2.5 backdrop-blur-xl",
                    "shadow-[0_8px_24px_rgba(10,21,25,0.06)] transition-all duration-500",
                    "hover:border-ring-accent/40 hover:bg-white/80",
                    faqOpen && "border-ring-accent/40 bg-white/80",
                  )}
                >
                  <span className="hidden font-sans text-[10px] font-medium tracking-[0.12em] text-ring-accent/85 uppercase sm:inline">
                    Câu hỏi
                  </span>
                  <span className="font-sans text-[10px] font-medium tracking-[0.12em] text-ring-accent/85 uppercase sm:hidden">
                    FAQ
                  </span>
                  <ChevronDown
                    size={12}
                    strokeWidth={1.4}
                    className={cn(
                      "text-ring-accent/70 transition-transform duration-500 group-hover:text-ring-accent/90",
                      // Panel opens upward: closed → chevron down; open → chevron up
                      faqOpen ? "rotate-180" : "rotate-0",
                    )}
                  />
                </button>
              )}

              <div
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-2 py-1.5 pr-1.5 pl-4",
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
            </div>
          </form>
        </div>
      )}

      <button
        ref={fabHitRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close AI chat" : "Open AI chat"}
        className="group pointer-events-auto relative w-11 focus-visible:ring-2 focus-visible:ring-ring-accent/40 focus-visible:ring-offset-0 focus-visible:outline-none"
      >
        <span
          ref={fabRef}
          aria-hidden
          className={cn(
            "flex w-full flex-col items-center gap-3",
            "rounded-l-md border border-r-0 py-4",
            "transform-gpu will-change-transform backface-hidden",
            open
              ? "border-ring-primary/18 bg-ring-primary text-txt-inverse shadow-[-8px_0_28px_rgba(10,21,25,0.2)]"
              : "border-ring-primary/10 bg-[#fbfaf7]/96 text-ring-primary shadow-[-8px_0_28px_rgba(10,21,25,0.12)]",
          )}
        >
          <ChevronLeft
            ref={fabChevronRef}
            size={16}
            strokeWidth={1.35}
            className={cn(
              "shrink-0 will-change-transform",
              open && "text-ring-accent-soft",
            )}
            aria-hidden
          />
          <span
            className={cn(
              "font-serif text-[15px] leading-none font-medium tracking-tight",
              open ? "text-ring-accent-soft" : "text-ring-primary",
            )}
          >
            {open ? "×" : "ai."}
          </span>
          <span
            className={cn(
              "origin-center py-0.5 font-sans text-[11px] font-medium tracking-[0.22em] uppercase",
              "rotate-180 [writing-mode:vertical-rl]",
              open ? "text-txt-inverse/85" : "text-ring-primary/90",
            )}
          >
            {open ? "Close" : "Chat with AI"}
          </span>
        </span>
      </button>
    </div>
  );
}

function SessionHistoryList({
  sessions,
  activeId,
  onPick,
  onNewChat,
  disabled,
}: {
  sessions: ChatSession[];
  activeId?: string;
  onPick: (sessionId: string) => void;
  onNewChat: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex h-full min-h-32 flex-col gap-3 px-1 py-1">
      <div className="flex items-end justify-between gap-3 px-1">
        <div>
          <p className="font-sans text-[9px] font-semibold tracking-[0.16em] text-ring-accent/70 uppercase">
            Lịch sử chat
          </p>
          <p className="mt-1 font-serif text-[1.05rem] font-medium tracking-[-0.015em] text-ring-primary">
            Chọn hội thoại để tiếp tục
          </p>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onNewChat}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ring-accent/22 bg-white/60 px-3 py-1.5",
            "font-sans text-[10px] font-medium tracking-[0.12em] text-ring-accent/90 uppercase",
            "transition-all duration-500 hover:border-ring-accent/45 hover:bg-white/85 disabled:opacity-40",
          )}
        >
          <Plus size={12} strokeWidth={1.5} />
          Mới
        </button>
      </div>

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-1",
          "pr-1.5",
          "[scrollbar-color:var(--color-ring-accent)_transparent] [scrollbar-width:thin]",
          "[&::-webkit-scrollbar]:block [&::-webkit-scrollbar]:w-[5px]",
          "[&::-webkit-scrollbar-track]:bg-transparent",
          "[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-ring-accent",
          "[&::-webkit-scrollbar-thumb]:hover:bg-ring-accent-soft",
          "[&::-webkit-scrollbar-button]:hidden",
        )}
      >
        {sessions.map((session) => {
          const active = session.id === activeId;
          return (
            <button
              key={session.id}
              type="button"
              disabled={disabled}
              onClick={() => onPick(session.id)}
              className={cn(
                "group mr-3 flex w-[calc(100%-0.85rem)] items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left",
                "transition-all duration-500 disabled:opacity-40",
                active
                  ? "border-ring-accent/48 bg-white/84 shadow-[0_8px_22px_rgba(10,21,25,0.07)]"
                  : "border-ring-accent/14 bg-white/55 hover:border-ring-accent/38 hover:bg-white/80",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-sans text-[13px] leading-snug font-medium text-ring-primary/92">
                  {sessionLabel(session)}
                </span>
                {(session.updatedAt || session.createdAt) && (
                  <span className="mt-1 block font-sans text-[10px] leading-tight tracking-[0.04em] text-txt-muted">
                    {new Date(
                      session.updatedAt || session.createdAt || "",
                    ).toLocaleString("vi-VN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </span>
              <ChevronRight
                size={13}
                strokeWidth={1.5}
                className={cn(
                  "shrink-0 transition-transform duration-500 group-hover:translate-x-0.5",
                  active
                    ? "text-ring-accent/85"
                    : "text-ring-accent/45 group-hover:text-ring-accent/80",
                )}
              />
            </button>
          );
        })}
      </div>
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
  const groups = chatUiCopy.starters;
  const generalGroup =
    groups.find((g) => g.id === "general") ??
    groups.find((g) => g.title.toLowerCase().includes("chung")) ??
    undefined;

  const tabGroups = generalGroup
    ? groups.filter((g) => g.id !== generalGroup.id)
    : groups;

  const [activeId, setActiveId] = useState(tabGroups[0]?.id ?? "");
  const activeGroup = tabGroups.find((g) => g.id === activeId) ?? tabGroups[0];
  const faqListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const listEl = faqListRef.current;
    if (!listEl) return;

    gsap.killTweensOf(listEl);

    if (reduced) {
      gsap.set(listEl, { autoAlpha: 1, y: 0 });
      return;
    }

    const items = Array.from(
      listEl.querySelectorAll<HTMLElement>("[data-faq-item]"),
    );

    gsap.set(listEl, { autoAlpha: 0, y: 10 });
    gsap.to(listEl, {
      autoAlpha: 1,
      y: 0,
      duration: 0.22,
      ease: MEMORA_EASE_OUT,
    });

    if (items.length) {
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 8 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.2,
          ease: MEMORA_EASE_OUT,
          stagger: 0.03,
        },
      );
    }
  }, [activeId]);

  return (
    <div className="flex flex-col px-1">
      <p className="font-serif text-[1.15rem] leading-snug font-medium tracking-[-0.015em] text-ring-primary">
        Xin chào — tôi có thể giúp gì?
      </p>
      <p className="mt-2 font-sans text-[12px] leading-relaxed font-light text-shop-body/70">
        Chọn gợi ý bên dưới hoặc hỏi về nhẫn, đá quý, gói dịch vụ.
      </p>

      <div className="mt-5 flex flex-col gap-4">
        <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabGroups.map((group) => {
            const isActive = group.id === activeGroup?.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setActiveId(group.id)}
                aria-pressed={isActive}
                disabled={disabled}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-2 font-sans text-[11px] leading-none tracking-[0.16em] whitespace-nowrap uppercase transition-all duration-500",
                  isActive
                    ? "border-ring-accent/70 bg-white/90 text-ring-accent/95 shadow-[0_10px_22px_rgba(201,173,122,0.12)] ring-1 ring-ring-accent/25"
                    : "border-ring-accent/25 bg-white/55 text-ring-accent/80 hover:-translate-y-0.5 hover:border-ring-accent/45 hover:bg-white/80 hover:shadow-[0_10px_26px_rgba(10,21,25,0.07)] motion-reduce:hover:translate-y-0",
                  disabled && "opacity-40",
                )}
              >
                {group.title}
              </button>
            );
          })}
        </div>

        {activeGroup && (
          <div className="flex flex-col gap-2">
            <p className="font-sans text-[10px] font-semibold tracking-[0.34em] text-ring-accent/80 uppercase">
              {activeGroup.title}
            </p>
            <div ref={faqListRef} className="flex flex-wrap gap-2">
              {activeGroup.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onPick(item.question)}
                  className={cn(
                    "transform-gpu px-3.5 py-2 text-left font-sans text-[12px] leading-snug font-medium backface-hidden disabled:opacity-40",
                    glass.bubbleSoft,
                    "hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(10,21,25,0.10)] motion-reduce:hover:translate-y-0",
                  )}
                  data-faq-item="1"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {generalGroup && generalGroup.items.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="font-sans text-[10px] font-semibold tracking-[0.34em] text-ring-accent/80 uppercase">
              {generalGroup.title}
            </p>
            <div className="flex flex-wrap gap-2">
              {generalGroup.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onPick(item.question)}
                  className={cn(
                    "transform-gpu px-3.5 py-2 text-left font-sans text-[12px] leading-snug font-medium backface-hidden disabled:opacity-40",
                    glass.bubbleSoft,
                    "hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(10,21,25,0.10)] motion-reduce:hover:translate-y-0",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function FaqStarters({
  onPick,
  onCollapse,
  disabled,
}: {
  onPick: (q: string) => void;
  onCollapse: () => void;
  disabled?: boolean;
}) {
  const groups = chatUiCopy.starters;
  const generalGroup =
    groups.find((g) => g.id === "general") ??
    groups.find((g) => g.title.toLowerCase().includes("chung")) ??
    undefined;
  const tabGroups = generalGroup
    ? groups.filter((g) => g.id !== generalGroup.id)
    : groups;

  const [activeId, setActiveId] = useState(tabGroups[0]?.id ?? "");
  const activeGroup = tabGroups.find((g) => g.id === activeId) ?? tabGroups[0];

  return (
    <div className="relative z-10 p-3">
      <div className="mb-2 flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-nowrap gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabGroups.map((group) => {
            const isActive = group.id === activeGroup?.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setActiveId(group.id)}
                aria-pressed={isActive}
                disabled={disabled}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 font-sans text-[10px] font-medium tracking-widest whitespace-nowrap uppercase transition-all duration-500",
                  isActive
                    ? "border-ring-accent/52 bg-white/86 text-ring-accent/92 shadow-[0_6px_18px_rgba(201,173,122,0.12)]"
                    : "border-ring-accent/20 bg-white/48 text-ring-accent/78 hover:border-ring-accent/35 hover:bg-white/70",
                  disabled && "opacity-40",
                )}
              >
                {group.title}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Thu câu hỏi mẫu"
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full border border-ring-accent/18 bg-white/55 text-ring-accent/70",
            "transition-all duration-500 hover:border-ring-accent/40 hover:bg-white/85 hover:text-ring-accent",
          )}
        >
          <ChevronDown size={13} strokeWidth={1.5} />
        </button>
      </div>

      {activeGroup && (
        <div className="flex flex-wrap gap-2">
          {activeGroup.items.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onPick(item.question)}
              className={cn(
                "transform-gpu rounded-full border border-ring-accent/14 bg-white/52 px-3.5 py-2 text-left font-sans text-[12px] leading-snug font-medium text-ring-primary/88 backface-hidden disabled:opacity-40",
                glass.bubbleSoft,
                "hover:-translate-y-0.5 hover:border-ring-accent/38 hover:bg-white/76 hover:shadow-[0_10px_26px_rgba(10,21,25,0.08)] motion-reduce:hover:translate-y-0",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {generalGroup && generalGroup.items.length > 0 && (
        <div className="mt-2 border-t border-ring-accent/10 pt-2">
          <p className="mb-2 font-sans text-[9px] font-semibold tracking-[0.16em] text-ring-accent/66 uppercase">
            {generalGroup.title}
          </p>
          <div className="flex flex-wrap gap-2">
            {generalGroup.items.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onPick(item.question)}
                className={cn(
                  "transform-gpu rounded-full border border-ring-accent/14 bg-white/52 px-3.5 py-2 text-left font-sans text-[12px] leading-snug font-medium text-ring-primary/88 backface-hidden disabled:opacity-40",
                  glass.bubbleSoft,
                  "hover:-translate-y-0.5 hover:border-ring-accent/38 hover:bg-white/76 hover:shadow-[0_10px_26px_rgba(10,21,25,0.08)] motion-reduce:hover:translate-y-0",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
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
          isUser ? glass.bubbleDark : glass.bubbleLight,
          // Override possible `rounded-full` from glass.* so we only keep corner rounding.
          "rounded-[1.35rem]",
          isUser ? "rounded-br-lg" : "rounded-bl-lg",
        )}
      >
        <div className="space-y-2">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ children }: { children?: ReactNode }) => (
                <p className="m-0 leading-relaxed whitespace-pre-wrap">
                  {children}
                </p>
              ),
              strong: ({ children }: { children?: ReactNode }) => (
                <strong className="font-semibold text-ring-accent/90">
                  {children}
                </strong>
              ),
              em: ({ children }: { children?: ReactNode }) => (
                <em className="text-ring-primary/85 italic">{children}</em>
              ),
              ul: ({ children }: { children?: ReactNode }) => (
                <ul className="list-disc space-y-1 pl-5">{children}</ul>
              ),
              ol: ({ children }: { children?: ReactNode }) => (
                <ol className="list-decimal space-y-1 pl-5">{children}</ol>
              ),
              li: ({ children }: { children?: ReactNode }) => (
                <li>{children}</li>
              ),
              code: ({
                inline,
                className,
                children,
              }: {
                inline?: boolean;
                className?: string;
                children?: ReactNode;
              }) => {
                const isInline = inline ?? !className;
                if (isInline) {
                  return (
                    <code className="rounded-lg bg-white/55 px-1.5 py-0.5 font-mono text-[12px]">
                      {children}
                    </code>
                  );
                }
                return (
                  <pre className="overflow-x-auto rounded-xl border border-ring-accent/18 bg-white/55 px-3 py-2">
                    <code className="font-mono text-[12px]">{children}</code>
                  </pre>
                );
              },
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>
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
    <Link
      href={`/product/${product.id}`}
      className={cn(
        "group block overflow-hidden rounded-4xl border border-ring-accent/18 bg-white/55 backdrop-blur-xl",
        "shadow-[0_8px_24px_rgba(10,21,25,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]",
        "transition-all duration-500",
        "hover:-translate-y-0.5 hover:border-ring-accent/45 hover:bg-white/80",
        "hover:shadow-[0_14px_36px_rgba(10,21,25,0.1),0_0_24px_rgba(201,173,122,0.14),inset_0_1px_0_rgba(255,255,255,1)]",
        "motion-reduce:hover:translate-y-0",
      )}
    >
      <article className="flex items-center gap-3 p-2.5">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-ring-background-warm">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              className="size-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:group-hover:scale-100"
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
        <span
          aria-hidden
          className={cn(
            "mr-1 flex size-7 shrink-0 items-center justify-center rounded-full border border-ring-accent/20 bg-white/60 text-ring-accent/60",
            "transition-all duration-500",
            "group-hover:translate-x-0.5 group-hover:border-ring-accent/50 group-hover:bg-white group-hover:text-ring-accent",
            "motion-reduce:group-hover:translate-x-0",
          )}
        >
          <ChevronRight size={13} strokeWidth={1.6} />
        </span>
      </article>
    </Link>
  );
}

function PackageCard({ pkg }: { pkg: SuggestedPackage }) {
  return (
    <article className="rounded-4xl border border-ring-accent/18 bg-white/55 px-3.5 py-3 shadow-[0_8px_24px_rgba(10,21,25,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl">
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

function BudgetSlider({
  data,
  onConfirm,
}: {
  data: ClarificationData;
  onConfirm: (q: string) => void;
}) {
  const min = data.min ?? 1_000_000;
  const max = data.max ?? 50_000_000;
  const step = data.step ?? 1_000_000;
  const unit = data.unit ?? "VNĐ";
  const [value, setValue] = useState(Math.round((min + max) / 2 / step) * step);

  const fmt = (v: number) =>
    v >= 1_000_000
      ? `${(v / 1_000_000).toLocaleString("vi-VN")} triệu ${unit}`
      : `${v.toLocaleString("vi-VN")} ${unit}`;

  return (
    <div className="flex w-full flex-col gap-2.5 rounded-2xl border border-ring-accent/20 bg-white/50 px-4 py-3 backdrop-blur-lg">
      <p className="font-sans text-[12px] font-light text-ring-primary/80">
        {data.question}
      </p>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        className="w-full accent-ring-primary"
      />
      <div className="flex items-center justify-between">
        <span className="font-sans text-[13px] font-medium text-ring-primary">
          {fmt(value)}
        </span>
        <button
          type="button"
          onClick={() =>
            onConfirm(
              `Ngân sách dưới ${(value / 1_000_000).toLocaleString("vi-VN")} triệu`,
            )
          }
          className={cn(
            "px-3.5 py-1.5 font-sans text-[11px] font-light",
            glass.chip,
          )}
        >
          Xác nhận
        </button>
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div
      className={cn(
        glass.bubbleLight,
        "flex min-h-11 items-center gap-1.5 self-start px-4 py-3.5",
        "rounded-[1.35rem] rounded-bl-lg",
      )}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-2 animate-pulse rounded-full bg-ring-accent-soft/75"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
    </div>
  );
}

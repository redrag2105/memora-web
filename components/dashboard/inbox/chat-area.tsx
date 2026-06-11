"use client";

import { memo, useRef, useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  UserPlus,
  Info,
  Paperclip,
  Smile,
  Send,
  MessageCircle,
  StickyNote,
  CheckCircle2,
  InfoIcon,
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import type { InboxConversation, InboxMessage, MessageType } from "@/types/inbox-types";

// ============================================================================
// MESSAGE BUBBLE
// ============================================================================
interface MessageBubbleProps {
  message: InboxMessage;
}

const MessageBubble = memo(function MessageBubble({ message }: MessageBubbleProps) {
  const formatTime = (timestamp: string) =>
    new Date(timestamp).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  if (message.type === "system") {
    return (
      <div className="msg-bubble flex items-center justify-center gap-2 my-4 px-4">
        <div className="h-px flex-1 bg-ink/10" />
        <p className="text-xs text-slate-400 text-center shrink-0">
          {message.content} on {new Date(message.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </p>
        <div className="h-px flex-1 bg-ink/10" />
      </div>
    );
  }

  if (message.type === "internal-note") {
    return (
      <div className="msg-bubble flex justify-end mb-4 px-4">
        <div className="max-w-[75%] rounded-2xl border-2 border-dashed border-amber-300/60 bg-amber-50/80 px-4 py-3">
          <div className="flex items-center gap-1.5 mb-1">
            <StickyNote className="h-3 w-3 text-amber-600" />
            <span className="text-[10px] font-semibold text-amber-600 uppercase tracking-wide">
              Internal Note
            </span>
          </div>
          <p className="text-sm text-amber-900/80 leading-relaxed">{message.content}</p>
          <p className="text-[10px] text-amber-500 mt-1.5">{formatTime(message.timestamp)}</p>
        </div>
      </div>
    );
  }

  const isManager = message.type === "manager";

  return (
    <div className={cn("msg-bubble flex flex-col mb-4 px-4", isManager ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[75%] rounded-2xl px-4 py-2.5 shadow-sm",
          isManager
            ? "bg-orchid-main/10 text-ink rounded-br-md"
            : "bg-white text-ink border border-ink/6"
        )}
      >
        <p className="text-sm leading-relaxed">{message.content}</p>
      </div>
      <p className={cn(
        "text-[10px] mt-1.5 px-2",
        isManager ? "text-orchid-main/50" : "text-slate-400"
      )}>
        {formatTime(message.timestamp)}
      </p>
    </div>
  );
});

// ============================================================================
// INPUT MODE TOGGLE
// ============================================================================
type InputMode = "reply" | "internal-note";

// ============================================================================
// CHAT AREA
// ============================================================================
interface ChatAreaProps {
  conversation: InboxConversation | null;
  onSendMessage: (conversationId: string, content: string, type: MessageType) => void;
  onToggleInfo: () => void;
  onMarkResolved: (conversationId: string) => void;
}

export const ChatArea = memo(function ChatArea({
  conversation,
  onSendMessage,
  onToggleInfo,
  onMarkResolved,
}: ChatAreaProps) {
  const [inputMode, setInputMode] = useState<InputMode>("reply");
  const [messageText, setMessageText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const chatBodyRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      const viewport = scrollRef.current.querySelector("[data-slot='scroll-area-viewport']");
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight;
      }
    }
  }, [conversation?.messages.length]);

  // Stagger-reveal new messages
  useGSAP(() => {
    if (!chatBodyRef.current) return;
    const bubbles = chatBodyRef.current.querySelectorAll(".msg-bubble");
    if (bubbles.length === 0) return;
    gsap.fromTo(bubbles,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.25, ease: "power2.out", stagger: 0.03, delay: 0.05 }
    );
  }, { scope: chatBodyRef, dependencies: [conversation?.id] });

  const handleSend = useCallback(() => {
    if (!messageText.trim() || !conversation) return;
    const type: MessageType = inputMode === "internal-note" ? "internal-note" : "manager";
    onSendMessage(conversation.id, messageText.trim(), type);
    setMessageText("");
  }, [messageText, conversation, inputMode, onSendMessage]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  // Empty state
  if (!conversation) {
    return (
      <div className="h-full flex-1 flex items-center justify-center bg-zinc-100 rounded-2xl">
        <div className="text-center space-y-3">
          <div className="h-16 w-16 rounded-2xl bg-orchid-main/8 flex items-center justify-center mx-auto">
            <MessageCircle className="h-7 w-7 text-orchid-main/40" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink/60">No conversation selected</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Select a customer from the inbox to start chatting
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex-1 flex flex-col bg-paper rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)]">
      {/* ── Header ────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-ink/6 bg-white/60 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Avatar className="h-10 w-10 border border-white shadow-sm">
              <AvatarImage src={conversation.customerAvatar} alt={conversation.customerName} />
              <AvatarFallback className="bg-orchid-main/10 text-orchid-main text-xs font-semibold">
                {conversation.customerName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {conversation.isOnline && (
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-white" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-ink tracking-tight">
              {conversation.customerName}
            </p>
            <p className={cn(
              "text-[11px]",
              conversation.isOnline ? "text-emerald-600" : "text-slate-400"
            )}>
              {conversation.isOnline ? "Online" : "Offline"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-orchid-main">
            <UserPlus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-slate-400 hover:text-orchid-main"
            onClick={onToggleInfo}
          >
            <Info className="h-4 w-4" />
          </Button>
          {conversation.status === "open" && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-emerald-500/30 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
              onClick={() => onMarkResolved(conversation.id)}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark as Resolved
            </Button>
          )}
        </div>
      </div>

      {/* ── Chat Body ─────────────────────────────────────── */}
      <ScrollArea ref={scrollRef} className="flex-1 bg-zinc-100">
        <div ref={chatBodyRef} className="py-4">
          {conversation.messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
        </div>
      </ScrollArea>

      {/* ── Input Footer ──────────────────────────────────── */}
      <div className={cn(
        "border-t transition-colors duration-200",
        inputMode === "internal-note"
          ? "border-amber-300/40 bg-amber-50/50"
          : "border-ink/6 bg-white/60"
      )}>
        {/* Mode Toggle Tabs */}
        <div className="px-4 pt-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-ink/[0.04]">
            <button
              onClick={() => setInputMode("reply")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all",
                inputMode === "reply"
                  ? "bg-white text-orchid-main shadow-sm"
                  : "text-slate-500 hover:text-ink/70"
              )}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Reply to Customer
            </button>
            <button
              onClick={() => setInputMode("internal-note")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all",
                inputMode === "internal-note"
                  ? "bg-white text-amber-700 shadow-sm"
                  : "text-slate-500 hover:text-ink/70"
              )}
            >
              <StickyNote className="h-3.5 w-3.5" />
              Internal Note
            </button>
          </div>
        </div>

        {/* Input Row */}
        <div className="flex items-end gap-2 px-4 pb-3 pt-2">
          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-slate-400 hover:text-orchid-main mb-0.5">
            <Paperclip className="h-4 w-4" />
          </Button>
          <Textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              inputMode === "internal-note"
                ? "Write an internal note (visible to staff only)..."
                : "Type your reply..."
            }
            className={cn(
              "min-h-9.5 max-h-30 resize-none text-sm rounded-xl border",
              inputMode === "internal-note"
                ? "border-amber-300/40 bg-amber-50/40 placeholder:text-amber-400"
                : "border-ink/6 bg-white placeholder:text-slate-400"
            )}
            rows={1}
          />
          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-slate-400 hover:text-orchid-main mb-0.5">
            <Smile className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            onClick={handleSend}
            disabled={!messageText.trim()}
            className={cn(
              "h-9 w-9 shrink-0 rounded-xl mb-0.5 transition-colors",
              inputMode === "internal-note"
                ? "bg-amber-500 hover:bg-amber-600 text-white disabled:bg-amber-200"
                : "bg-orchid-main hover:bg-orchid-deep text-white disabled:bg-orchid-main/30"
            )}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
});

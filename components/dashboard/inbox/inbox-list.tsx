"use client";

import React, { memo, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  Search,
  Inbox as InboxIcon,
  Archive,
  FileCheck2,
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import type { InboxConversation } from "@/types/inbox-types";
import { Button } from "@/components/ui/button";

export type InboxFilter = "open" | "unread" | "resolved";

// ============================================================================
// CONVERSATION LIST ITEM
// ============================================================================
interface ConversationItemProps {
  conversation: InboxConversation;
  isActive: boolean;
  onClick: (conversation: InboxConversation) => void;
}

const ConversationItem = memo(function ConversationItem({
  conversation,
  isActive,
  onClick,
}: ConversationItemProps) {
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
      return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  return (
    <button
      onClick={() => onClick(conversation)}
      className={cn(
        "conv-item w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left relative",
        "transition-colors duration-150 ease-out",
        isActive
          ? "bg-orchid-main/8"
          : "hover:bg-ink/3 border border-transparent"
      )}
    >
      {/* Active Indicator */}
      {isActive && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 bg-orchid-main rounded-r-full" />
      )}

      {/* Avatar with online indicator */}
      <div className="relative shrink-0">
        <Avatar className="h-11 w-11 border border-white shadow-sm">
          <AvatarImage
            src={conversation.customerAvatar}
            alt={conversation.customerName}
          />
          <AvatarFallback className="bg-orchid-main/10 text-orchid-main text-xs font-semibold">
            {conversation.customerName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        {conversation.isOnline && (
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <p
            className={cn(
              "text-sm truncate",
              conversation.unreadCount > 0
                ? "font-bold text-ink"
                : "font-medium text-ink"
            )}
          >
            {conversation.customerName}
          </p>
          <span className="text-[10px] text-slate-400 shrink-0 ml-2">
            {formatTime(conversation.lastMessageTime)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <p
            className={cn(
              "text-xs truncate max-w-45",
              conversation.unreadCount > 0
                ? "text-ink/70 font-medium"
                : "text-slate-400"
            )}
          >
            {conversation.lastMessage}
          </p>
          {conversation.unreadCount > 0 && (
            <span className="shrink-0 ml-2 h-5 min-w-5 px-1.5 flex items-center justify-center rounded-full bg-orchid-main text-[10px] font-bold text-white">
              {conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
});

// ============================================================================
// INBOX FILTERS
// ============================================================================
interface InboxFilterProps {
  currentFilter: InboxFilter;
  onFilterChange: (filter: InboxFilter) => void;
  unreadCount: number;
}
const InboxFilters = memo(function InboxFilters({
  currentFilter,
  onFilterChange,
  unreadCount,
}: InboxFilterProps) {
  const filters: { id: InboxFilter; label: string; icon: React.ElementType }[] =
    [
      { id: "open", label: "Open", icon: InboxIcon },
      { id: "unread", label: "Unread", icon: Archive },
      { id: "resolved", label: "Resolved", icon: FileCheck2 },
    ];

  return (
    <div className="px-3 pb-2">
      <div className="flex items-center gap-1 p-1 rounded-lg bg-ink/[0.03]">
        {filters.map((filter) => {
          const Icon = filter.icon;
          return (
              <Button
              key={filter.id}
              variant="ghost"
              size="sm"
              onClick={() => onFilterChange(filter.id)}
              className={cn(
                "flex-1 justify-center gap-1.5 h-7 text-xs font-medium",
                currentFilter === filter.id
                  ? "bg-white text-ink shadow-sm"
                  : "text-slate-500 hover:text-ink hover:bg-white/50"
              )}
            >
              {React.createElement(Icon, { className: "h-3.5 w-3.5" })}
              <span>{filter.label}</span>
              {filter.id === "unread" && unreadCount > 0 && (
                <span className="h-4 min-w-4 px-1 flex items-center justify-center rounded-full bg-orchid-main/20 text-orchid-main text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
});

// ============================================================================
// INBOX LIST
// ============================================================================
interface InboxListProps {
  conversations: InboxConversation[];
  activeConversationId: string | null;
  searchQuery: string;
  currentFilter: InboxFilter;
  onSearchChange: (query: string) => void;
  onFilterChange: (filter: InboxFilter) => void;
  onSelectConversation: (conversation: InboxConversation) => void;
}

export const InboxList = memo(function InboxList({
  conversations,
  activeConversationId,
  searchQuery,
  currentFilter,
  onSearchChange,
  onFilterChange,
  onSelectConversation,
}: InboxListProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // Stagger reveal animation on mount
  useGSAP(
    () => {
      if (!listRef.current) return;
      const items = listRef.current.querySelectorAll(".conv-item");
      if (items.length === 0) return;
      gsap.fromTo(
        items,
        { autoAlpha: 0, x: -12 },
        {
          autoAlpha: 1,
          x: 0,
          duration: 0.3,
          ease: "power3.out",
          stagger: 0.04,
          delay: 0.1,
        }
      );
    },
    { scope: listRef, dependencies: [] }
  );

  const totalUnread = conversations.reduce(
    (sum, c) => sum + (c.status === "open" ? c.unreadCount : 0),
    0
  );

  return (
    <div className="flex flex-col h-full bg-white/70 backdrop-blur-xl border-r border-ink/6 rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)]">
      {/* Header */}
      <div className="px-5 pt-5 pb-3 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink tracking-tight font-serif">
            Inbox
          </h2>
          {totalUnread > 0 && (
            <span className="h-6 min-w-6 px-2 flex items-center justify-center rounded-full bg-orchid-main/10 text-orchid-main text-xs font-bold">
              {totalUnread}
            </span>
          )}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search customers or emails..."
            className="pl-9 h-9 text-sm bg-ink/3 border-ink/6 rounded-xl placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Filters */}
      <InboxFilters
        currentFilter={currentFilter}
        onFilterChange={onFilterChange}
        unreadCount={totalUnread}
      />

      {/* Conversation List */}
      <ScrollArea className="flex-1" hideScrollbar>
        <div ref={listRef} className="px-2 pb-3 space-y-0.5">
          {conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-slate-400">No conversations found</p>
            </div>
          ) : (
            conversations.map((conversation) => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                isActive={activeConversationId === conversation.id}
                onClick={onSelectConversation}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
});
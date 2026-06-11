"use client";

import { useState, Suspense, useCallback, useMemo, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { DashboardShell } from "@/components/shared/dashboard/dashboard-shell";
import { InboxList, type InboxFilter } from "@/components/dashboard/inbox/inbox-list";
import { ChatArea } from "@/components/dashboard/inbox/chat-area";
import { CustomerInfoPanel } from "@/components/dashboard/inbox/customer-info-panel";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { useSearchParams, useRouter } from "next/navigation";
import { MOCK_CONVERSATIONS, MOCK_DEVICE_STATUS } from "./mock-data";
import type { InboxConversation, InboxMessage, MessageType } from "@/types/inbox-types";
import { toast } from "sonner";

// ============================================================================
// MOCK USER
// ============================================================================
import { mockUser } from "@/components/shared/dashboard/mock-user";

// ============================================================================
// CONTACT / INBOX PAGE
// ============================================================================
function ManagerContactContent() {
  const pageRef = useRef<HTMLDivElement>(null);

  // ── State ──────────────────────────────────────────────
  const [conversations, setConversations] = useState<InboxConversation[]>(MOCK_CONVERSATIONS);
  const [activeConversationId, setActiveConversationId] = useState<string | null>('conv-1');
  const [searchQuery, setSearchQuery] = useState("");
  const [currentFilter, setCurrentFilter] = useState<InboxFilter>("open");
  const [infoPanelOpen, setInfoPanelOpen] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);

  // ── Derived ────────────────────────────────────────────
  const filteredConversations = useMemo(() => {
    return conversations
      .filter((c) => {
        if (currentFilter === "open") return c.status === "open";
        if (currentFilter === "unread") return c.unreadCount > 0 && c.status === "open";
        if (currentFilter === "resolved") return c.status === "resolved";
        return true;
      })
      .filter((c) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          c.customerName.toLowerCase().includes(q) ||
          c.customerEmail.toLowerCase().includes(q)
        );
      });
  }, [conversations, searchQuery, currentFilter]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  // ── Entrance animation ─────────────────────────────────
  useGSAP(() => {
    if (!pageRef.current) return;
    gsap.fromTo(pageRef.current,
      { autoAlpha: 0, y: 12 },
      { autoAlpha: 1, y: 0, duration: 0.45, ease: "power3.out" }
    );
  }, { scope: pageRef });

  // ── Handlers ───────────────────────────────────────────
  const handleSelectConversation = useCallback((conversation: InboxConversation) => {
    setActiveConversationId(conversation.id);
    // Clear unread count when selected
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversation.id ? { ...c, unreadCount: 0 } : c
      )
    );
  }, []);

  const handleSendMessage = useCallback(
    (conversationId: string, content: string, type: MessageType) => {
      const newMessage: InboxMessage = {
        id: `msg-${Date.now()}`,
        senderId: "manager",
        senderName: "Sarah Chen",
        content,
        timestamp: new Date().toISOString(),
        type,
      };

      setConversations((prev) => {
        let conversationToUpdate = prev.find((c) => c.id === conversationId);
        if (!conversationToUpdate) return prev;

        // Auto-reopen logic
        if (conversationToUpdate.status === "resolved") {
          toast.info("Conversation has been reopened.", {
            description: "This ticket is now active again.",
          });
          conversationToUpdate = {
            ...conversationToUpdate,
            status: "open",
            unreadCount: 1, // Simulates customer making it unread
          };
        }

        const updatedConversation = {
          ...conversationToUpdate,
          messages: [...conversationToUpdate.messages, newMessage],
          lastMessage: type === "internal-note" ? conversationToUpdate.lastMessage : content,
          lastMessageTime: newMessage.timestamp,
        };

        // Move updated conversation to the top
        const otherConversations = prev.filter((c) => c.id !== conversationId);
        return [updatedConversation, ...otherConversations];
      });
    },
    []
  );

  const handleToggleInfo = useCallback(() => {
    setInfoPanelOpen((prev) => !prev);
  }, []);

  const handleMarkResolved = useCallback((conversationId: string) => {
    const systemMessage: InboxMessage = {
      id: `sys-${Date.now()}`,
      senderId: "system",
      senderName: "System",
      content: `Conversation marked as resolved by ${mockUser.name}`,
      timestamp: new Date().toISOString(),
      type: "system",
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              status: "resolved",
              unreadCount: 0,
              messages: [...c.messages, systemMessage],
            }
          : c
      )
    );

    // If the currently active chat is the one being resolved,
    // find the next available 'open' conversation to display.
    if (activeConversationId === conversationId) {
      const nextConversation = conversations.find(c => c.status === 'open' && c.id !== conversationId);
      setActiveConversationId(nextConversation?.id ?? null);
    }


    toast.success("Conversation marked as resolved.", {
      description: "It has now been moved to the resolved filter.",
    });
  }, [activeConversationId, conversations]);

  // If page opened with customer params, create or open conversation for that customer
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const convIdParam = searchParams?.get("conversationId");
    if (convIdParam) {
      const existingById = conversations.find(c => c.id === convIdParam);
      if (existingById) {
        setActiveConversationId(convIdParam);
        return;
      }
      // If conversationId provided but not found, we still set it so UI can try to load it
      setActiveConversationId(convIdParam);
      return;
    }

    const customerId = searchParams?.get("customerId");
    const customerEmail = searchParams?.get("customerEmail");
    const customerName = searchParams?.get("customerName");
    if (!customerId && !customerEmail) return;

    // Try to find existing conversation by customerId or email
    const existing = conversations.find(c => c.customerId === customerId || (customerEmail && c.customerEmail === customerEmail));
    if (existing) {
      setActiveConversationId(existing.id);
      // Replace URL to include conversationId for direct routing
      router.replace(`/manager/contact?conversationId=${existing.id}`);
      return;
    }

    // Create a new conversation object and open it
    const newConv: InboxConversation = {
      id: `conv-${Date.now()}`,
      customerId: customerId ?? (customerEmail ?? `unknown-${Date.now()}`),
      customerName: customerName ?? (customerEmail ?? "Unknown"),
      customerEmail: customerEmail ?? "",
      customerAvatar: undefined,
      customerStatus: "active",
      isOnline: false,
      lastMessage: "",
      lastMessageTime: new Date().toISOString(),
      unreadCount: 0,
      messages: [],
      status: "open",
    };

    setConversations(prev => [newConv, ...prev]);
    setActiveConversationId(newConv.id);
    // Update URL to include the new conversation id
    router.replace(`/manager/contact?conversationId=${newConv.id}`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, conversations]);

  // ── Keep panelVisible in sync so close animation can finish
  useEffect(() => {
    if (infoPanelOpen) {
      setPanelVisible(true);
    } else {
      const t = setTimeout(() => setPanelVisible(false), 360);
      return () => clearTimeout(t);
    }
  }, [infoPanelOpen]);

  // ── Render ─────────────────────────────────────────────
  return (
    <DashboardShell user={mockUser}>
      <div
        ref={pageRef}
        className="flex gap-4 h-[calc(100vh-88px)]"
        style={{ opacity: 0 }}
      >
        {/* Left Column – Inbox List */}
        <div className="w-85 shrink-0 h-full">
          <InboxList
            conversations={filteredConversations}
            activeConversationId={activeConversationId}
            searchQuery={searchQuery}
            currentFilter={currentFilter}
            onSearchChange={setSearchQuery}
            onFilterChange={setCurrentFilter}
            onSelectConversation={handleSelectConversation}
          />
        </div>

        {/* Right Column – Chat Area (relative for info panel overlay) */}
        <div className="flex-1 relative h-full">
           {/* Backdrop for Info Panel */}
           {panelVisible && (
             <div
               onClick={() => setInfoPanelOpen(false)}
               className="fixed inset-0 z-40 bg-black/10 backdrop-blur-sm"
             />
           )}

          <ChatArea
            conversation={activeConversation}
            onSendMessage={handleSendMessage}
            onToggleInfo={handleToggleInfo}
            onMarkResolved={handleMarkResolved}
          />

          {/* Info Panel Overlay (mounted only when opened) */}
          {infoPanelOpen && (
            <CustomerInfoPanel
              conversation={activeConversation}
              deviceStatus={MOCK_DEVICE_STATUS}
              isOpen={infoPanelOpen}
              onClose={() => setInfoPanelOpen(false)}
            />
          )}
        </div>
      </div>
    </DashboardShell>
  );
}





export default function ManagerContactPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ManagerContactContent />
    </Suspense>
  );
}

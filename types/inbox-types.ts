// ============================================================================
// INBOX / CONTACT TYPES - Manager Dashboard
// ============================================================================

export type MessageType = "customer" | "manager" | "internal-note" | "system";

export interface InboxMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: string;
  type: MessageType;
  /** Only for internal notes: visible to staff only */
  staffTag?: string;
}

export interface InboxConversation {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerAvatar?: string;
  customerStatus: "active" | "inactive" | "banned";
  isOnline: boolean;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  messages: InboxMessage[];
  status: "open" | "resolved";
}

export interface DeviceStatus {
  name: string;
  waterLevel: number;   // 0-100
  battery: number;       // 0-100
  humidity: number;      // 0-100
  temperature: number;   // celsius
  lastSync: string;
  isOnline: boolean;
}

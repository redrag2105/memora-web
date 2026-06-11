import type {
  Transaction,
  FinanceMetrics,
  CashFlowDataPoint,
  RevenueByMethod,
} from "@/types/finance-types";

// ============================================================================
// MOCK METRICS
// ============================================================================
export const MOCK_FINANCE_METRICS: FinanceMetrics = {
  grossRevenue: 128450000,
  netRevenue: 112380000,
  pendingCod: 8920000,
  refunded: 3150000,
  grossChange: 12.5,
  netChange: 8.3,
  pendingChange: -4.2,
  refundedChange: 2.1,
};

// ============================================================================
// MOCK CASH FLOW (30 days)
// ============================================================================
export const MOCK_CASH_FLOW: CashFlowDataPoint[] = Array.from(
  { length: 30 },
  (_, i) => {
    const seed = i + 1;
    const moneyIn =
      Math.floor((Math.sin(seed * 0.5) * 0.5 + 1) * 3000000 + 1500000);
    const moneyOut =
      Math.floor((Math.cos(seed * 0.3) * 0.3 + 0.5) * 1500000 + 500000);
    return {
      day: i + 1,
      moneyIn,
      moneyOut,
      net: moneyIn - moneyOut,
    };
  }
);

// ============================================================================
// MOCK REVENUE BY METHOD
// ============================================================================
export const MOCK_REVENUE_BY_METHOD: RevenueByMethod[] = [
  {
    method: "VietQR (PayOS)",
    value: 84730000,
    percentage: 66,
    color: "#4a795f",
  },
  {
    method: "COD",
    value: 43720000,
    percentage: 34,
    color: "#e6b8a2",
  },
];

// ============================================================================
// MOCK TRANSACTIONS
// ============================================================================
export const MOCK_TRANSACTIONS: Transaction[] = [
  {
    id: "t1",
    transactionId: "POS-2026031101",
    orderId: "o1",
    orderNumber: "#GP-1024",
    customer: {
      id: "c1",
      name: "Emma Thompson",
      email: "emma.thompson@email.com",
      avatar: "https://i.pravatar.cc/150?u=c1",
    },
    method: "PAYOS",
    amount: 2890000,
    status: "SUCCESS",
    timeline: [
      { event: "QR Generated", timestamp: "2026-03-11T14:00:00Z" },
      { event: "PayOS Confirmed", timestamp: "2026-03-11T14:05:00Z" },
      { event: "Order Fulfillment Triggered", timestamp: "2026-03-11T14:05:30Z" },
    ],
    createdAt: "2026-03-11T14:00:00Z",
    updatedAt: "2026-03-11T14:05:30Z",
  },
  {
    id: "t2",
    transactionId: "COD-2026031002",
    orderId: "o2",
    orderNumber: "#GP-1023",
    customer: {
      id: "c2",
      name: "Marcus Rodriguez",
      email: "marcus.rod@email.com",
      avatar: "https://i.pravatar.cc/150?u=c2",
    },
    method: "COD",
    amount: 1450000,
    status: "PENDING",
    timeline: [
      { event: "Order Placed", timestamp: "2026-03-10T09:00:00Z" },
      { event: "Item Shipped", timestamp: "2026-03-10T15:30:00Z" },
      { event: "Delivered to Customer", timestamp: "2026-03-11T10:20:00Z" },
    ],
    createdAt: "2026-03-10T09:00:00Z",
    updatedAt: "2026-03-11T10:20:00Z",
    note: "Courier: GHN - Awaiting cash transfer",
  },
  {
    id: "t3",
    transactionId: "POS-2026030903",
    orderId: "o3",
    orderNumber: "#GP-1022",
    customer: {
      id: "c3",
      name: "Aiko Tanaka",
      email: "aiko.tanaka@email.com",
      avatar: "https://i.pravatar.cc/150?u=c3",
    },
    method: "PAYOS",
    amount: -1500000,
    status: "FAILED",
    timeline: [
      { event: "QR Generated", timestamp: "2026-03-09T11:00:00Z" },
      { event: "PayOS Confirmed", timestamp: "2026-03-09T11:03:00Z" },
      { event: "Refund Requested", timestamp: "2026-03-10T08:00:00Z" },
      { event: "Refund Processed", timestamp: "2026-03-10T10:30:00Z" },
    ],
    createdAt: "2026-03-09T11:00:00Z",
    updatedAt: "2026-03-10T10:30:00Z",
    note: "Customer requested refund - defective product",
  },
  {
    id: "t4",
    transactionId: "POS-2026030804",
    orderId: "o4",
    orderNumber: "#GP-1021",
    customer: {
      id: "c4",
      name: "Sofia Lindstrom",
      email: "sofia.l@email.com",
      avatar: "https://i.pravatar.cc/150?u=c4",
    },
    method: "PAYOS",
    amount: 4250000,
    status: "SUCCESS",
    timeline: [
      { event: "QR Generated", timestamp: "2026-03-08T16:00:00Z" },
      { event: "PayOS Confirmed", timestamp: "2026-03-08T16:02:00Z" },
      { event: "Order Fulfillment Triggered", timestamp: "2026-03-08T16:02:30Z" },
    ],
    createdAt: "2026-03-08T16:00:00Z",
    updatedAt: "2026-03-08T16:02:30Z",
  },
  {
    id: "t5",
    transactionId: "COD-2026030705",
    orderId: "o5",
    orderNumber: "#GP-1020",
    customer: {
      id: "c5",
      name: "David Chen",
      email: "david.chen@email.com",
      avatar: "https://i.pravatar.cc/150?u=c5",
    },
    method: "COD",
    amount: 890000,
    status: "SUCCESS",
    timeline: [
      { event: "Order Placed", timestamp: "2026-03-07T08:30:00Z" },
      { event: "Item Shipped", timestamp: "2026-03-07T14:00:00Z" },
      { event: "Delivered & Cash Collected", timestamp: "2026-03-08T09:00:00Z" },
      { event: "Courier Transferred Cash", timestamp: "2026-03-09T17:00:00Z" },
    ],
    createdAt: "2026-03-07T08:30:00Z",
    updatedAt: "2026-03-09T17:00:00Z",
  },
  {
    id: "t6",
    transactionId: "POS-2026030606",
    orderId: "o6",
    orderNumber: "#GP-1019",
    customer: {
      id: "c6",
      name: "Isabelle Moreau",
      email: "isabelle.m@email.com",
      avatar: "https://i.pravatar.cc/150?u=c6",
    },
    method: "PAYOS",
    amount: 6780000,
    status: "SUCCESS",
    timeline: [
      { event: "QR Generated", timestamp: "2026-03-06T10:15:00Z" },
      { event: "PayOS Confirmed", timestamp: "2026-03-06T10:18:00Z" },
      { event: "Order Fulfillment Triggered", timestamp: "2026-03-06T10:18:30Z" },
    ],
    createdAt: "2026-03-06T10:15:00Z",
    updatedAt: "2026-03-06T10:18:30Z",
  },
  {
    id: "t7",
    transactionId: "POS-2026030507",
    orderId: "o7",
    orderNumber: "#GP-1018",
    customer: {
      id: "c7",
      name: "Nguyen Van Minh",
      email: "minh.nguyen@email.com",
      avatar: "https://i.pravatar.cc/150?u=c7",
    },
    method: "PAYOS",
    amount: 0,
    status: "PENDING",
    timeline: [
      { event: "QR Generated", timestamp: "2026-03-11T14:30:00Z" },
    ],
    createdAt: "2026-03-11T14:30:00Z",
    updatedAt: "2026-03-11T14:30:00Z",
    note: "QR code generated, waiting for customer scan (15-min timeout)",
  },
  {
    id: "t8",
    transactionId: "COD-2026030408",
    orderId: "o8",
    orderNumber: "#GP-1017",
    customer: {
      id: "c8",
      name: "Tran Thi Lan",
      email: "lan.tran@email.com",
      avatar: "https://i.pravatar.cc/150?u=c8",
    },
    method: "COD",
    amount: 2150000,
    status: "PENDING",
    timeline: [
      { event: "Order Placed", timestamp: "2026-03-04T11:00:00Z" },
      { event: "Item Shipped", timestamp: "2026-03-04T16:00:00Z" },
      { event: "Delivered to Customer", timestamp: "2026-03-05T10:00:00Z" },
    ],
    createdAt: "2026-03-04T11:00:00Z",
    updatedAt: "2026-03-05T10:00:00Z",
    note: "Courier: GHTK - Cash collected, awaiting transfer",
  },
  {
    id: "t9",
    transactionId: "MAN-2026030309",
    orderId: "o9",
    orderNumber: "#GP-1016",
    customer: {
      id: "c9",
      name: "Le Hoang Bao",
      email: "bao.le@email.com",
      avatar: "https://i.pravatar.cc/150?u=c9",
    },
    method: "PAYOS",
    amount: -750000,
    status: "FAILED",
    timeline: [
      { event: "Original Payment (COD)", timestamp: "2026-03-01T09:00:00Z" },
      { event: "Refund Request Created", timestamp: "2026-03-03T08:00:00Z" },
      { event: "Manual Refund Processed", timestamp: "2026-03-03T14:00:00Z" },
    ],
    createdAt: "2026-03-03T08:00:00Z",
    updatedAt: "2026-03-03T14:00:00Z",
    note: "Manual refund via bank transfer - wrong item shipped",
  },
  {
    id: "t10",
    transactionId: "POS-2026030210",
    orderId: "o10",
    orderNumber: "#GP-1015",
    customer: {
      id: "c10",
      name: "Pham Duc Anh",
      email: "anh.pham@email.com",
      avatar: "https://i.pravatar.cc/150?u=c10",
    },
    method: "PAYOS",
    amount: 3450000,
    status: "SUCCESS",
    timeline: [
      { event: "QR Generated", timestamp: "2026-03-02T13:00:00Z" },
      { event: "PayOS Confirmed", timestamp: "2026-03-02T13:04:00Z" },
      { event: "Order Fulfillment Triggered", timestamp: "2026-03-02T13:04:30Z" },
    ],
    createdAt: "2026-03-02T13:00:00Z",
    updatedAt: "2026-03-02T13:04:30Z",
  },
  {
    id: "t11",
    transactionId: "COD-2026030111",
    orderId: "o11",
    orderNumber: "#GP-1014",
    customer: {
      id: "c1",
      name: "Emma Thompson",
      email: "emma.thompson@email.com",
      avatar: "https://i.pravatar.cc/150?u=c1",
    },
    method: "COD",
    amount: 1980000,
    status: "SUCCESS",
    timeline: [
      { event: "Order Placed", timestamp: "2026-03-01T07:00:00Z" },
      { event: "Item Shipped", timestamp: "2026-03-01T12:00:00Z" },
      { event: "Delivered & Cash Collected", timestamp: "2026-03-02T08:30:00Z" },
      { event: "Courier Transferred Cash", timestamp: "2026-03-03T16:00:00Z" },
    ],
    createdAt: "2026-03-01T07:00:00Z",
    updatedAt: "2026-03-03T16:00:00Z",
  },
  {
    id: "t12",
    transactionId: "POS-2026022812",
    orderId: "o12",
    orderNumber: "#GP-1013",
    customer: {
      id: "c6",
      name: "Isabelle Moreau",
      email: "isabelle.m@email.com",
      avatar: "https://i.pravatar.cc/150?u=c6",
    },
    method: "PAYOS",
    amount: 5120000,
    status: "SUCCESS",
    timeline: [
      { event: "QR Generated", timestamp: "2026-02-28T15:00:00Z" },
      { event: "PayOS Confirmed", timestamp: "2026-02-28T15:01:00Z" },
      { event: "Order Fulfillment Triggered", timestamp: "2026-02-28T15:01:30Z" },
    ],
    createdAt: "2026-02-28T15:00:00Z",
    updatedAt: "2026-02-28T15:01:30Z",
  },
];

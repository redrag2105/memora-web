export type LookupOrder = {
  id: string;
  orderCode: string;
  status: string;
  captureRoute?: string;
  designSource?: string;
  totalPrice?: number;
  paidAmount?: number;
  remainingAmount?: number;
  customerName?: string;
  customerPhone?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type LookupOrderResult =
  | { status: "found"; order: LookupOrder }
  | { status: "not_found" }
  | { status: "not_walk_in"; order: LookupOrder }
  | { status: "error"; message: string };

const prototypeOrders: LookupOrder[] = [
  {
    id: "order-demo-source",
    orderCode: "MEMORA-DEMO",
    status: "SOURCE_COLLECTION",
    captureRoute: "HYBRID",
    totalPrice: 18_400_000,
    paidAmount: 5_520_000,
    remainingAmount: 12_880_000,
    customerName: "Prototype Customer",
    createdAt: "2026-09-20T03:00:00.000Z",
    updatedAt: "2026-09-25T08:30:00.000Z",
  },
  {
    id: "order-demo-production",
    orderCode: "MEMORA-LOCKED",
    status: "IN_PRODUCTION",
    captureRoute: "HYBRID",
    totalPrice: 18_400_000,
    paidAmount: 12_880_000,
    remainingAmount: 5_520_000,
    customerName: "Prototype Customer",
    createdAt: "2026-09-10T03:00:00.000Z",
    updatedAt: "2026-09-25T09:15:00.000Z",
  },
  {
    id: "order-demo-handover",
    orderCode: "MEMORA-HANDOVER",
    status: "READY_FOR_HANDOVER",
    captureRoute: "HYBRID",
    totalPrice: 18_400_000,
    paidAmount: 12_880_000,
    remainingAmount: 5_520_000,
    customerName: "Prototype Customer",
    createdAt: "2026-09-01T03:00:00.000Z",
    updatedAt: "2026-09-25T10:00:00.000Z",
  },
];

/** Local prototype lookup. No request leaves the browser/server process. */
export async function lookupOrderByCode(
  orderCode: string,
): Promise<LookupOrderResult> {
  const code = orderCode.trim().toUpperCase();
  if (!code) return { status: "not_found" };
  const order = prototypeOrders.find((item) => item.orderCode === code);
  return order ? { status: "found", order } : { status: "not_found" };
}

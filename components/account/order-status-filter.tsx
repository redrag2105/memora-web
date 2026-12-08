import { orderListStatusSchema, type OrderListStatus } from "@/lib/account-orders";

const statusLabels: Record<OrderListStatus, string> = {
  READY_FOR_HANDOVER: "Ready for handover",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function OrderStatusFilter({ value, onChange, disabled }: {
  value?: OrderListStatus; onChange: (status?: OrderListStatus) => void; disabled?: boolean;
}) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
      Order status
      <select value={value ?? ""} onChange={(event) => onChange(orderListStatusSchema.safeParse(event.target.value).data)}
        disabled={disabled}
        className="min-h-10 max-w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-ring-primary">
        <option value="">All statuses</option>
        {orderListStatusSchema.options.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
      </select>
    </label>
  );
}

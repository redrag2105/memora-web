import type { z } from "zod";
import type { orderCancellationStatusSchema } from "@/lib/account-orders";

type Cancellation = z.infer<typeof orderCancellationStatusSchema>;
const labels: Record<Cancellation["status"], string> = {
  REQUESTED: "Awaiting review",
  PROCESSING: "Cancellation in progress",
  REFUND_PENDING: "Refund pending",
  CANCELLED: "Cancellation complete",
  REJECTED: "Request declined",
};
const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

export function OrderCancellationStatus({ record, className }: { record: Cancellation; className: string }) {
  return (
    <section className={className} aria-label="Cancellation request">
      <h3 className="text-lg font-semibold">Cancellation request</h3>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="font-medium">Request status</dt><dd>{labels[record.status]}</dd></div>
        <div>
          <dt className="font-medium">Requested</dt>
          <dd><time dateTime={record.requestedAt}>{dateTime.format(new Date(record.requestedAt))}</time> (Vietnam time)</dd>
        </div>
        {record.decidedAt && (
          <div>
            <dt className="font-medium">Decision recorded</dt>
            <dd><time dateTime={record.decidedAt}>{dateTime.format(new Date(record.decidedAt))}</time> (Vietnam time)</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

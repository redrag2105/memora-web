"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { fetchOrderView } from "@/components/account/orders/order-gallery-client";
import { useStudioOwner } from "@/components/shop/designer/use-studio-owner";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { FolioPaper } from "@/components/ui/folio";
import { folioDocumentRows } from "@/lib/ui/folio-document";
import { PriceAmount } from "@/components/ui/price-amount";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckoutRingThumbnail } from "./checkout-summary";
import { accountOrderStatusHref, accountOrderViewSchema, type AccountOrderView } from "@/lib/account-orders";
import { accountSignInHref } from "@/lib/account-destination";
import { formatDateTime } from "@/lib/formatters";
import { orderHistorySchema } from "@/lib/orders/order-history";
import { awaitingInitialDeposit, initialDepositPresentation, readInitialDeposit, type InitialDeposit } from "@/lib/orders/initial-deposit";
import styles from "./cart-workspace.module.css";

type Candidate = ReturnType<typeof orderHistorySchema.parse>["orders"][number];
type DepositEntry = {
  order: Candidate; payment: InitialDeposit;
  ring?: AccountOrderView["rings"][number]; ringCount: number;
};
type DepositResult = { state: "ready"; rows: DepositEntry[]; partial: boolean; more: boolean } |
  { state: "error" } | { state: "signed-out" };
const pageSize = 8;

async function readDeposits(signal: AbortSignal, limit: number): Promise<DepositResult> {
  const response = await fetchOrderView(false, new URLSearchParams({ history: "complete" }), signal);
  if (response.status === 401) return { state: "signed-out" };
  if (!response.ok) return { state: "error" };
  const history = orderHistorySchema.parse(await response.json());
  const candidates = history.orders.filter(({ status }) => status === awaitingInitialDeposit)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
  const rows: DepositEntry[] = [];
  let partial = false;
  for (let start = 0; start < Math.min(candidates.length, limit); start += 3) {
    signal.throwIfAborted();
    const batch = await Promise.allSettled(candidates.slice(start, Math.min(start + 3, limit)).map(async (order) => {
      const detail = await fetchOrderView(false, new URLSearchParams({ order: order.id }), signal);
      if (detail.status === 401) return "signed-out";
      if (!detail.ok) throw new Error("Order details are unavailable");
      const view = accountOrderViewSchema.parse(await detail.json());
      const payment = readInitialDeposit(view, order.id, Date.now());
      return payment && { order, payment, ring: view.rings[0], ringCount: view.rings.length };
    }));
    for (const item of batch) {
      if (item.status === "rejected") partial = true;
      else if (item.value === "signed-out") return { state: "signed-out" };
      else if (item.value) rows.push(item.value);
    }
  }
  signal.throwIfAborted();
  return { state: "ready", rows, partial, more: candidates.length > limit };
}

const signIn = accountSignInHref("/cart?tab=deposit");

function DepositAccess({ guestEnabled }: { guestEnabled: boolean }) {
  return <div className={styles.depositEmpty}>
    <h3>Find your order</h3>
    <p>Sign in to see deposits for your account.{guestEnabled && " If you checked out as a guest, open your guest orders to verify access."}</p>
    <div className={styles.actions}>
      <Button asChild variant="customer-primary" size="customer"><StorefrontLink href={signIn}>Sign in</StorefrontLink></Button>
      {guestEnabled && <Button asChild variant="customer-secondary" size="customer"><StorefrontLink href="/orders?view=guest">Find guest orders</StorefrontLink></Button>}
    </div>
  </div>;
}

function DepositReadError({ message, retry }: { message: string; retry: () => void }) {
  return <div className={styles.depositEmpty}>
    <CustomerNotice tone="error">{message}</CustomerNotice>
    <Button type="button" onClick={retry} variant="customer-secondary" size="customer">Try again</Button>
  </div>;
}

export function DepositLoading() {
  return <div className="grid gap-3" aria-busy="true">
    <p role="status" className="sr-only">Loading orders awaiting deposit…</p>
    <Skeleton className="h-20 w-full rounded-xl" />
    <Skeleton className="h-20 w-full rounded-xl" />
  </div>;
}

export function DepositHeading() {
  return <div className={styles.panelHeading}><div><h2>Awaiting Deposit</h2>
      <p>Open an order to check its first payment. Follow orders after payment in Orders.</p></div>
      <Button asChild variant="customer-secondary" size="customer"><StorefrontLink href="/orders">View orders <ArrowRight aria-hidden /></StorefrontLink></Button>
    </div>;
}

export function AwaitingDeposit({ guestEnabled }: { guestEnabled: boolean }) {
  const { owner, checking, failed, retry } = useStudioOwner(true);
  return <>
    <DepositHeading />
    {checking ? <DepositLoading />
      : failed ? <DepositReadError retry={retry} message="We couldn’t check your session. Try again to see your orders." />
      : owner?.accountId ? <AccountDeposits key={owner.accountId} guestEnabled={guestEnabled} /> : <DepositAccess guestEnabled={guestEnabled} />}
  </>;
}

function AccountDeposits({ guestEnabled }: { guestEnabled: boolean }) {
  const [selectedId, setSelectedId] = useState<string>();
  const [limit, setLimit] = useState(pageSize);
  const [request, setRequest] = useState(0);
  const [state, setState] = useState<{ request: number; limit: number; result: DepositResult }>();
  const result = state?.request === request && state.limit === limit ? state.result : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(35_000)]);
    async function read() {
      try {
        const result = await readDeposits(signal, limit);
        if (!controller.signal.aborted) setState({ request, limit, result });
      } catch {
        if (!controller.signal.aborted) setState({ request, limit, result: { state: "error" } });
      }
    }
    void read();
    return () => controller.abort();
  }, [limit, request]);

  const retry = () => setRequest((previous) => previous + 1);
  if (!result) return <DepositLoading />;
  if (result.state === "signed-out") return <DepositAccess guestEnabled={guestEnabled} />;
  if (result.state === "error") return <DepositReadError retry={retry}
    message="We couldn’t check your orders right now. You can also open an order directly in Orders." />;
  if (!result.rows.length && !result.partial && !result.more) return <div className={styles.depositEmpty}>
    <h3>No orders awaiting deposit</h3><p>Orders that need their first payment will appear here.</p>
  </div>;

  const selected = result.rows.find(({ order }) => order.id === selectedId) ?? result.rows[0];
  const groups = [
    { label: "Next steps", rows: result.rows.filter(({ payment }) => payment.state !== "pending") },
    { label: "Waiting for payment confirmation", rows: result.rows.filter(({ payment }) => payment.state === "pending") },
  ];

  return <>
    {result.partial && <DepositReadError retry={retry} message="Some payment statuses couldn’t be checked. Open Orders for the full list." />}
    <div className={styles.depositLayout}>
      <div className={styles.groups}>{groups.filter(({ rows }) => rows.length).map(({ label, rows }) => <section key={label}>
        <h3>{label}</h3>
        <ul className={styles.orders}>{rows.map((entry) => <li key={entry.order.id}>
          <button type="button" className={styles.orderRow} aria-pressed={entry.order.id === selected?.order.id}
            onClick={() => setSelectedId(entry.order.id)}>
            <OrderIdentity entry={entry} />
          </button>
          <details name="awaiting-deposit" className={styles.mobileOrder}>
            <summary><OrderIdentity entry={entry} /><ChevronDown aria-hidden /></summary>
            <DepositSummary entry={entry} />
          </details>
        </li>)}</ul>
      </section>)}
      {result.more && <Button type="button" variant="customer-secondary" size="customer"
        onClick={() => setLimit((previous) => previous + pageSize)}>Check more orders</Button>}
      <Button type="button" variant="customer-tertiary" size="customer" onClick={retry}>Refresh payment status</Button>
      </div>
      {selected && <aside className={styles.desktopSummary} aria-label="Selected order"><DepositSummary entry={selected} /></aside>}
    </div>
  </>;
}

function OrderIdentity({ entry }: { entry: DepositEntry }) {
  const { order, ring, ringCount, payment } = entry;
  return <>
    {ring?.preview && <span className={styles.ringPreview} aria-hidden>
      <CheckoutRingThumbnail design={ring.preview} materialName={ring.materialName} />
    </span>}
    <span className={styles.identity}>
      <strong>{ring?.templateName ?? "Order"}{ring && ringCount > 1 ? ` + ${ringCount - 1}` : ""}</strong>
      <span>{order.orderNo} · {formatDateTime(order.createdAt)}</span>
      <span data-tone={initialDepositPresentation[payment.state].tone} className={styles.badge}>{initialDepositPresentation[payment.state].label}</span>
    </span>
    {"due" in payment && <span className={styles.rowAmount}><PriceAmount amount={payment.due} /> <small>Deposit due</small></span>}
  </>;
}

function DepositSummary({ entry: { order, payment, ringCount } }: { entry: DepositEntry }) {
  const payable = "due" in payment;
  const presentation = initialDepositPresentation[payment.state];
  const href = accountOrderStatusHref({ page: 1, orderId: order.id });
  return <FolioPaper compact>
    <div className={styles.depositSummary}>
      <p className={styles.orderNumber}>Order {order.orderNo}</p>
      <h3>{presentation.label}</h3>
      <p>{ringCount} {ringCount === 1 ? "ring" : "rings"}</p>
      {payable ? <dl className={styles.amounts}>
        {folioDocumentRows({ kind: "placed-order", orderReference: order.orderNo, productTotal: payment.productTotal,
          pickup: payment.pickup, estimatedDeliveryFee: payment.estimatedDeliveryFee, amountDue: payment.due,
        }).map(row => <div key={row.id}>
          <dt>{row.label}</dt>
          <dd>{row.amount === 0 && row.zeroLabel ? row.zeroLabel :
            <PriceAmount amount={row.amount} fallback={row.unavailableLabel} variant={row.emphasis ? "deposit" : "inline"} />}</dd>
        </div>)}
      </dl> : <p>{payment.state === "pending" ? "We’re checking your payment. Wait for confirmation before making another payment."
        : payment.state === "expired" ? "Open the order to check the latest status before trying again."
        : "Open the order to check the latest payment details."}</p>}
      <div className={styles.actions}>
        <Button asChild variant={payable ? "customer-purchase" : "customer-primary"} size="customer">
          <StorefrontLink href={payable ? `/checkout?${new URLSearchParams({ deposit: order.id, scope: "account" })}` : href}>
            {presentation.action} <ArrowRight aria-hidden />
          </StorefrontLink>
        </Button>
        {payable && <Button asChild variant="customer-tertiary" size="customer"><StorefrontLink href={href}>View order</StorefrontLink></Button>}
      </div>
    </div>
  </FolioPaper>;
}

"use client";

import deposit from "@/components/cart/deposit.module.css";
import Image from "next/image";
import { useId, useState, type CSSProperties } from "react";
import { Check, Clock3, Copy, Landmark, ScanLine } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { readPayOsQrCode, readPayOsTransfer } from "@/lib/pay-os-resume";
import { vietQrBankNames } from "@/lib/vietqr-banks";
import { orderMoney, orderTime } from "./orders/order-detail-layout";

function BankMark({ bin }: { bin?: string }) {
  const [failedLogo, setFailedLogo] = useState<string>();
  return <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-ring-accent/35 bg-ring-background-warm text-customer-secondary">
    {bin && vietQrBankNames[bin] && failedLogo !== bin ? <Image src={`https://cdn.vietqr.io/bank-assets/round/${bin}.png`} alt=""
      width={38} height={38} unoptimized referrerPolicy="no-referrer" onError={() => setFailedLogo(bin)} />
      : <Landmark size={18} aria-hidden />}
  </span>;
}

function TransferDetails({ fields }: { fields: { label: string; value: string; copy?: boolean }[] }) {
  const [feedback, setFeedback] = useState<{ label: string; success: boolean }>();
  return <>
    <dl className="divide-y divide-customer-border/35 rounded-xl border border-customer-border/40 bg-customer-surface text-sm">
      {fields.map(({ label, value, copy }) => <div key={label} className="flex min-w-0 items-center gap-2 px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <dt className="text-xs text-customer-muted">{label}</dt>
          <dd className="select-text font-semibold tabular-nums wrap-anywhere">{value}</dd>
        </div>
        {copy && <Button type="button" size="customer-icon" variant="customer-tertiary" className="shrink-0"
          aria-label={`Copy ${label.toLowerCase()}`} title={`Copy ${label.toLowerCase()}`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setFeedback({ label, success: true });
            } catch {
              setFeedback({ label, success: false });
            }
          }}>
          {feedback?.label === label && feedback.success ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
        </Button>}
      </div>)}
    </dl>
    <span role="status" className={feedback?.success === false ? "mt-1 block text-xs text-customer-error" : "sr-only"}>
      {feedback && (feedback.success ? `${feedback.label} copied.` : "Couldn’t copy. Select the text to copy it manually.")}
    </span>
  </>;
}

export function PayOsTransferPanel({ checkout, amount }: {
  checkout: { url: string; expiresAt: string; qrCode?: string }; amount: number;
}) {
  const inkFilter = useId();
  const qr = readPayOsQrCode(checkout.qrCode, amount);
  const transfer = qr ? readPayOsTransfer(qr, amount) : undefined;
  const bank = transfer ? vietQrBankNames[transfer.bin] ?? `Bank code ${transfer.bin}` : "VietQR bank transfer";
  const expiry = <time dateTime={checkout.expiresAt}>{orderTime.format(new Date(checkout.expiresAt))}</time>;
  return <div className="mt-4 grid min-w-0 gap-3 border-t border-customer-border/35 pt-4">
    {qr ? <>
      <div className="grid min-w-0 gap-4 min-[560px]:grid-cols-[auto_minmax(0,1fr)] min-[560px]:items-start">
        <div className="overflow-hidden rounded-xl border border-ring-accent/50 bg-customer-ink">
          <div className="flex items-center justify-between gap-3 border-b border-ring-accent/30 px-3.5 py-2.5 text-xs font-semibold text-white">
            <span className="flex items-center gap-2"><ScanLine size={16} aria-hidden /> VietQR</span>
            <span className="text-[#e9d9b8]">PayOS</span>
          </div>
          <div className="bg-ring-background-warm p-3">
            <div className="relative mx-auto w-fit max-w-full rounded-lg bg-white p-1.5 shadow-[0_2px_9px_#3023151c]">
              <svg aria-hidden width="0" height="0" className="absolute">
                <defs><filter id={inkFilter} primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
                  <feGaussianBlur stdDeviation=".26" />
                  <feComponentTransfer><feFuncA type="table" tableValues="0 0 0 .08 .35 .8 .97 1 1" /></feComponentTransfer>
                </filter></defs>
              </svg>
              <QRCodeSVG value={qr} marginSize={4} size={192} level="M" bgColor="#ffffff" fgColor="#212a26"
                title="PayOS bank transfer QR code"
                style={{ "--qr-ink-filter": `url("#${inkFilter}")` } as CSSProperties}
                className="block h-auto max-w-full [&>path:last-of-type]:[filter:var(--qr-ink-filter)]" />
              <div aria-hidden className="pointer-events-none absolute inset-0 text-[#92713f] [&>span]:absolute [&>span]:size-3 [&>span]:border-current">
                <span className="top-0 left-0 rounded-tl-lg border-t border-l" />
                <span className="top-0 right-0 rounded-tr-lg border-t border-r" />
                <span className="bottom-0 left-0 rounded-bl-lg border-b border-l" />
                <span className="right-0 bottom-0 rounded-br-lg border-r border-b" />
              </div>
            </div>
          </div>
        </div>
        <div className="grid min-w-0 gap-2.5">
          <h3 className="font-serif text-2xl leading-tight font-semibold">Scan with your banking app</h3>
          <div className="flex min-w-0 items-center gap-2.5">
            <BankMark bin={transfer?.bin} />
            <div className="min-w-0 text-sm wrap-anywhere">
              <p className="font-semibold">{bank}</p>
              {transfer?.recipient && <p className="text-customer-muted">{transfer.recipient}</p>}
            </div>
          </div>
          {transfer ? <TransferDetails fields={[
            { label: "Account number", value: transfer.accountNumber, copy: true },
            ...(transfer.memo ? [{ label: "Transfer memo", value: transfer.memo, copy: true }] : []),
          ]} /> : <p className="text-sm text-customer-muted">Open PayOS to review the full bank details for this payment.</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {transfer && <OperationalDialog size="input" title="Bank transfer details"
          description="Check these details against your banking app before sending."
          trigger={<Button variant="customer-secondary" size="customer">Transfer details</Button>}>
            <div className="flex items-center gap-3"><BankMark bin={transfer.bin} /><p className="font-semibold">{bank}</p></div>
            <TransferDetails fields={[
              { label: "Recipient", value: transfer.recipient ?? "See the recipient shown by your bank or PayOS." },
              { label: "Account number", value: transfer.accountNumber, copy: true },
              { label: "Amount", value: orderMoney(amount, "VND") },
              ...(transfer.memo ? [{ label: "Transfer memo", value: transfer.memo, copy: true }] : []),
              { label: "Expires (Vietnam time)", value: orderTime.format(new Date(checkout.expiresAt)) },
            ]} />
        </OperationalDialog>}
        <Button asChild variant="customer-tertiary" size="customer">
          <a href={checkout.url} rel="noreferrer">Open PayOS</a>
        </Button>
      </div>
    </> : <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <BankMark />
        <p className="text-sm font-semibold">View the transfer details on PayOS</p>
      </div>
      <Button asChild variant="customer-primary" size="customer">
        <a href={checkout.url} rel="noreferrer">Open PayOS</a>
      </Button>
    </div>}
    <p className="flex items-start gap-2 text-xs text-customer-muted">
      <Clock3 size={15} className="mt-0.5 shrink-0" aria-hidden />
      <span>Expires {expiry} (Vietnam time). Payment status updates here after confirmation.</span>
    </p>
  </div>;
}

export function DepositTransfer({ checkout, amount }: {
  checkout: { expiresAt: string; qrCode?: string }; amount: number;
}) {
  const qr = readPayOsQrCode(checkout.qrCode, amount);
  const transfer = qr && readPayOsTransfer(qr, amount);
  return <div className={deposit.bank}>
    <div className={deposit.silk}>
      {qr ? <QRCodeSVG value={qr} marginSize={4} size={248} level="M" fgColor="#102b43" bgColor="#ffffff"
        title="PayOS bank transfer QR code" /> : <Landmark size={60} aria-hidden />}
      <p>{qr ? "Scan with your banking app" : "Open PayOS to see your payment code."}</p>
    </div>
    <div>
      <p>50% deposit</p>
      <strong>{orderMoney(amount, "VND")}</strong>
      {transfer ? <TransferDetails fields={[
        { label: "Bank", value: vietQrBankNames[transfer.bin] ?? `Bank code ${transfer.bin}` },
        ...(transfer.recipient ? [{ label: "Recipient", value: transfer.recipient }] : []),
        { label: "Account number", value: transfer.accountNumber, copy: true },
        ...(transfer.memo ? [{ label: "Transfer memo", value: transfer.memo, copy: true }] : []),
      ]} /> : <p>View the bank details on PayOS before transferring.</p>}
      <p className={deposit.expiry}>PayOS link expires <time dateTime={checkout.expiresAt}>{orderTime.format(new Date(checkout.expiresAt))}</time> (Vietnam time).</p>
    </div>
  </div>;
}

"use client";

import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { BrandedAcknowledgement, FolioBillDialog, OperationalDialog, StandardConfirmation } from "@/components/ui/folio-dialogs";
import { FolioBill, FolioSection, FolioSurface, type FolioItem } from "@/components/ui/folio";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import type { FolioDocument } from "@/lib/ui/folio-document";

const examples = [
  { id: "aurelia", name: "Aurelia · Dấu Ấn Kỷ Niệm Của Nguyễn Hoàng Ánh", metadata: ["Vàng 18K", "Size 12", "Fingerprint"], quantity: 1, amount: 7_500_000 },
  { id: "nocturne", name: "Nocturne · Những Điều Mình Chưa Kể", metadata: ["White Gold", "Size 10", "SoundWave"], quantity: 1, amount: 6_400_000 },
  { id: "roseraie", name: "Roseraie · Một Ngày Thật Đẹp", metadata: ["Rose Gold", "Size 14", "No engraving"], quantity: 1, amount: 3_000_000 },
] satisfies FolioItem[];

const document: FolioDocument = {
  kind: "reviewed-quote",
  lines: [{ id: "delivery", label: "Delivery", amount: 0 }],
  reviewedTotal: 16_900_000,
  depositEstimate: null,
};

const toastSamples = {
  success: () => toast.success("Design saved."),
  info: () => toast.info("Your draft is available on this device."),
  warning: () => toast.warning("Review the latest estimate."),
  error: () => toast.error("Could not refresh the estimate."),
  loading: () => toast.loading("Checking payment status."),
};

function thumbnail(item: FolioItem) {
  return <Image src={`/showcase/gallery/${item.id}-view.webp`} width={54} height={54} alt="" />;
}

export function FolioPreview() {
  const [pending, setPending] = useState(false);
  const bill = { items: examples, document, thumbnail };
  return <main>
    <FolioSurface sidebar={<FolioBill {...bill} compact title="Order summary" actions={
      <FolioBillDialog {...bill} title="Price breakdown"
        trigger={<Button variant="customer-secondary" size="customer">View full bill</Button>} />
    } />}>
      <header className="mb-6 grid gap-3">
        <MemoraBrandLogo variant="ocean" />
        <h1 className="font-serif text-4xl">Atelier Folio</h1>
        <CustomerNotice>Development fixture. Three pieces demonstrate overflow in the document components.</CustomerNotice>
      </header>
      <FolioSection title="Dialog variants">
        <div className="flex flex-wrap gap-2">
          <StandardConfirmation trigger={<Button variant="customer-secondary" size="customer">Confirm changes</Button>}
            title="Keep these changes?" description="The preview will use your selected finish." cancelLabel="Go back"
            confirmLabel="Keep changes" onConfirm={() => {}} />
          <StandardConfirmation trigger={<Button variant="customer-secondary" size="customer">Discard changes</Button>}
            destructive title="Discard your changes?" description="The edits made since your last save will be lost."
            cancelLabel="Keep editing" confirmLabel="Discard changes" onConfirm={() => {}} />
          <OperationalDialog trigger={<Button variant="customer-secondary" size="customer">Open utility</Button>}
            title="Review your contact details" description="Inspect the example details below." pending={pending}
            actions={<Button variant="customer-secondary" size="customer" onClick={() => setPending(!pending)}>
              {pending ? "Release pending state" : "Simulate pending state"}
            </Button>}>
            <label className="grid gap-2">Recipient name
              <input className="min-h-11 rounded-md border border-customer-border px-3" defaultValue="Nguyễn Hoàng Ánh" />
            </label>
          </OperationalDialog>
          <BrandedAcknowledgement trigger={<Button variant="customer-secondary" size="customer">View acknowledgement</Button>}
            title="Service request submitted" description="The atelier will review the request." status="Submitted" reference="AF0-FIXTURE" />
        </div>
      </FolioSection>
      <FolioSection title="Existing appearances">
        <div className="flex flex-wrap gap-2">
          {(["customer", "luminous"] as const).map((appearance) => <Dialog key={appearance}>
            <DialogTrigger asChild><Button variant="customer-secondary" size="customer">Open {appearance}</Button></DialogTrigger>
            <DialogContent appearance={appearance}>
              <DialogTitle>Existing {appearance} dialog</DialogTitle><DialogDescription>Compatibility fixture.</DialogDescription>
            </DialogContent>
          </Dialog>)}
        </div>
      </FolioSection>
      <FolioSection title="Existing feedback">
        <div className="grid gap-2">
          <CustomerNotice appearance="panel">Review your receiving options.</CustomerNotice>
          <CustomerNotice appearance="panel" tone="success">Email verified.</CustomerNotice>
          <CustomerNotice appearance="panel" tone="warning">Review the latest estimate.</CustomerNotice>
          <CustomerNotice appearance="panel" tone="error">Could not refresh the estimate.</CustomerNotice>
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(toastSamples).map(([name, show]) => <Button key={name} variant="customer-secondary" size="customer"
            onClick={() => { toast.dismiss(); show(); }}>
            Show {name} toast
          </Button>)}
        </div>
      </FolioSection>
    </FolioSurface>
  </main>;
}

"use client";

import { ChevronRight, Copy, Headphones, Mail, Phone, X } from "lucide-react";
import Image from "next/image";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConsultationWorkspace } from "@/components/account/consultation-workspace";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { consultationId } from "@/lib/account-consultation";
import styles from "./preset-product.module.css";

export type PresetContactChannels = { phone?: string; email?: string; accountConsultation: boolean; guestConsultation: boolean };

export function PresetConsultation({ contact, templateId, disabled, onOpenChange }: {
  contact?: PresetContactChannels; templateId: string; disabled: boolean; onOpenChange: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"account" | "guest">();
  const opener = useRef<HTMLButtonElement>(null);
  const dialogId = useId();
  const online = Boolean(contact?.accountConsultation || contact?.guestConsultation);
  const invitation = "Bạn đang tìm chiếc nhẫn phù hợp? MEMORA có thể tư vấn về kích cỡ, chất liệu và kiểu khắc.";
  function changeOpen(next: boolean) {
    setOpen(next);
    onOpenChange(next);
  }
  function openFrom(button: HTMLButtonElement) {
    opener.current = button;
    changeOpen(true);
  }
  return <Dialog open={open} onOpenChange={changeOpen}>
    <Button type="button" variant="customer-tertiary" size="customer" className={styles.supportTrigger} disabled={disabled}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? dialogId : undefined}
      onClick={(event) => openFrom(event.currentTarget)}>
      <Headphones size={19} strokeWidth={1.6} aria-hidden />
      <span><strong>Get advice</strong><small>Help with your ring</small></span>
      <ChevronRight className={styles.benefitChevron} size={16} aria-hidden />
    </Button>
    <DialogPortal forceMount>
      <button type="button" className={styles.mascotLauncher} data-open={open} hidden={disabled} lang="vi"
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? dialogId : undefined}
        aria-label={`Tư vấn chọn nhẫn. ${invitation}`} onClick={(event) => openFrom(event.currentTarget)}>
        {!open && <span className={styles.mascotGreeting}>{invitation}</span>}
        <span className={styles.mascotPortrait} aria-hidden>
          <Image src="/showcase/atelier/memora-ring-mascot.png" alt="" width={384} height={256} sizes="(max-width: 600px) 180px, 240px" />
        </span>
      </button>
    </DialogPortal>
    <DialogPortal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ring-secondary/20" />
      <DialogPrimitive.Content id={dialogId} lang="vi" className={`${styles.controlTokens} ${styles.consultBubble}`} data-ai-chat-root=""
        data-lenis-prevent="" onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus({ preventScroll: true });
        }}>
        <header className="flex shrink-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="font-serif text-2xl font-medium">Tư vấn cùng MEMORA</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-customer-muted">{invitation}</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button type="button" aria-label="Đóng tư vấn" variant="customer-icon" size="customer-icon"><X size={18} aria-hidden /></Button>
          </DialogClose>
        </header>
        <Tabs defaultValue={online ? "ai" : "staff"} className="min-h-0 flex-1">
          <TabsList aria-label="Kênh tư vấn" className="grid min-h-12 w-full grid-cols-2">
            <TabsTrigger value="ai">Hỏi AI</TabsTrigger>
            <TabsTrigger value="staff">Tư vấn trực tiếp</TabsTrigger>
          </TabsList>
          <TabsContent value="ai" forceMount className="flex min-h-0 flex-col data-[state=inactive]:hidden">
            {online ? <div lang="en" className="flex min-h-0 flex-1 flex-col">
              <ConsultationWorkspace accountEnabled={Boolean(contact?.accountConsultation)}
                guestEnabled={Boolean(contact?.guestConsultation)} templateId={consultationId.safeParse(templateId).data}
                view={view} onViewChange={setView} onNavigate={() => changeOpen(false)} />
            </div> : <p className="p-3 text-customer-muted">Tư vấn AI hiện chưa khả dụng. Bạn có thể xem các kênh liên hệ ở tab Tư vấn trực tiếp.</p>}
          </TabsContent>
          <TabsContent value="staff" className="min-h-0 overflow-y-auto">
            <ContactChannels contact={contact} />
          </TabsContent>
        </Tabs>
      </DialogPrimitive.Content>
    </DialogPortal>
  </Dialog>;
}

function ContactChannels({ contact }: { contact?: PresetContactChannels }) {
  const phone = contact?.phone;
  const [copyResult, setCopyResult] = useState<"copied" | "failed">();
  return <>
      <p className="mb-3 text-customer-muted">{phone || contact?.email
        ? "Đội ngũ MEMORA có thể giúp bạn chọn nhẫn, tìm đúng kích cỡ và giải đáp về cá nhân hóa."
        : "Kênh liên hệ với nhân viên hiện chưa khả dụng. Bạn có thể xem hướng dẫn đo ni trong lúc chọn nhẫn."}</p>
      <div className={styles.consultChannels}>
        {phone && <div>
          <a href={`tel:${phone.replace(/[ ().-]/g, "")}`}><Phone size={17} aria-hidden /> Gọi {phone}</a>
          <Button type="button" variant="customer-icon" size="customer-icon" aria-label="Sao chép số điện thoại" onClick={async () => {
            try { await navigator.clipboard.writeText(phone); setCopyResult("copied"); }
            catch { setCopyResult("failed"); }
          }}><Copy size={16} aria-hidden /></Button>
        </div>}
        {contact?.email && <div><a href={`mailto:${contact.email}`}><Mail size={17} aria-hidden />{contact.email}</a></div>}
        {!phone && !contact?.email && <div><Link href="/sizing?scale=memora#how-to-measure">Xem hướng dẫn đo ni nhẫn</Link></div>}
      </div>
      <p role="status" className={copyResult === "failed" ? "mt-2 text-customer-error" : copyResult ? "mt-2" : "sr-only"}>
        {copyResult === "copied" ? "Đã sao chép số điện thoại." : copyResult === "failed" ? "Bạn có thể chọn và sao chép số điện thoại trực tiếp." : ""}
      </p>
  </>;
}

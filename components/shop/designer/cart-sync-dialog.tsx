"use client";

import { useState } from "react";
import { Smartphone, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { tw } from "@/lib/ui/memora-tw";
import { useDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";
import { cartSyncQrValue } from "@/lib/prototype/cart-sync";

type CartSyncDialogProps = {
  itemCount: number;
  syncToken: string;
  onClose: () => void;
  initialShowQr?: boolean;
};

export function CartSyncDialog({
  itemCount,
  syncToken,
  onClose,
  initialShowQr = false,
}: CartSyncDialogProps) {
  useDialogScrollLock();
  const [showQr, setShowQr] = useState(initialShowQr);
  let syncValue = "";
  let qrError: string | null = null;
  try {
    syncValue = cartSyncQrValue(
      syncToken,
      typeof window === "undefined" ? undefined : window.location.origin,
    );
  } catch (error) {
    qrError =
      error instanceof Error ? error.message : "Could not generate this QR.";
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ring-secondary/45 p-3 backdrop-blur-[4px] sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={showQr ? "Cart sync QR" : "Sync cart items"}
        className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-[1.75rem] border border-ring-accent/20 bg-ring-background p-6 shadow-[0_28px_90px_rgba(10,21,25,0.22)] sm:p-8"
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_85%_0%,rgba(201,173,122,0.15),transparent_62%)]"
          aria-hidden
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={cn(
            pressable,
            "absolute top-4 right-4 z-10 grid size-9 place-items-center rounded-full border border-ring-accent/20 text-shop-muted hover:border-ring-accent/55 hover:text-ring-primary",
          )}
        >
          <X size={16} />
        </button>

        <div className="relative">
          <p className={cn(tw.label, "text-ring-accent")}>
            {showQr ? "Device sync" : "Cart saved"}
          </p>
          <h2 className="mt-3 pr-8 font-serif text-3xl font-medium text-ring-primary">
            {showQr ? (
              <>
                Cart sync <span className={tw.titleAccent}>QR</span>
              </>
            ) : (
              <>
                Continue on{" "}
                <span className={tw.titleAccent}>another device?</span>
              </>
            )}
          </h2>

          {showQr ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-shop-body">
                Scan this QR to sync the {itemCount} selected cart{" "}
                {itemCount === 1 ? "item" : "items"} to another device.
              </p>
              <div className="mx-auto mt-7 grid w-fit place-items-center rounded-[1.5rem] border border-ring-accent/20 bg-white p-5 shadow-[0_16px_40px_rgba(10,21,25,0.08)]">
                {qrError ? (
                  <p role="alert" className="max-w-xs text-sm text-shop-muted">
                    {qrError}
                  </p>
                ) : (
                  <QRCodeSVG
                    value={syncValue}
                    size={210}
                    level="M"
                    bgColor="#ffffff"
                    fgColor="#17313b"
                    title="Cart sync QR code"
                    className="h-auto max-w-full"
                  />
                )}
              </div>
              <p className="mx-auto mt-4 max-w-xs text-center text-xs leading-relaxed text-shop-muted">
                Scan this from the other device. This page does not detect
                whether the QR has been scanned. Open the link to add the items
                to that device’s cart.
              </p>
              <button
                type="button"
                onClick={onClose}
                className={cn(
                  pressable,
                  "mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full border border-ring-primary/16 bg-white/55 px-6 py-3.5 font-sans text-[10px] font-medium tracking-[0.24em] text-ring-primary uppercase hover:border-ring-accent/55 hover:bg-white",
                )}
              >
                Close
              </button>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm leading-relaxed text-shop-body">
                Your {itemCount} cart{" "}
                {itemCount === 1 ? "item is" : "items are"} saved in this
                browser. Generate a QR if you want to continue with these items
                elsewhere.
              </p>
              <div className="mt-7 grid gap-2">
                <button
                  type="button"
                  onClick={() => setShowQr(true)}
                  className={cn(
                    tw.btnPrimary,
                    pressable,
                    "inline-flex w-full items-center justify-center gap-2 px-6 py-3.5",
                  )}
                >
                  <Smartphone size={15} />
                  Yes, show QR
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className={cn(
                    pressable,
                    "inline-flex w-full items-center justify-center rounded-full border border-ring-primary/16 bg-white/55 px-6 py-3.5 font-sans text-[10px] font-medium tracking-[0.24em] text-ring-primary uppercase hover:border-ring-accent/55 hover:bg-white",
                  )}
                >
                  Not now
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

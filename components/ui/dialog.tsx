"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { customerUi, luminousDialog } from "@/lib/ui/memora-tw"
import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import folio from "./folio.module.css"
import interaction from "./atelier-interaction.module.css"
import studio from "@/components/shop/designer/studio/studio-architecture.module.css"
import { StudioTheme } from "@/lib/ui/studio-theme"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn("data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs fixed inset-0 isolate z-50", className)}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  appearance = "default",
  layout = "confirmation",
  folioDocument = false,
  salonSize,
  overlayClassName,
  atelierMotion,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  appearance?: "default" | "customer" | "luminous" | "folio" | "private-salon"
  folioDocument?: boolean
  salonSize?: "acknowledgement" | "confirmation" | "input" | "selection" | "document"
  layout?: "confirmation" | "selection" | "media"
  overlayClassName?: string
  atelierMotion?: boolean
}) {
  const customer = appearance === "customer"
  const luminous = appearance === "luminous"
  const isFolio = appearance === "folio" || appearance === "private-salon"
  const studioTheme = React.useContext(StudioTheme)
  return (
    <DialogPortal>
      {isFolio ? <DialogPrimitive.Overlay data-slot="dialog-overlay" className={cn(folio.theme, folio.overlay, atelierMotion && interaction.overlay, overlayClassName)} />
        : <DialogOverlay className={cn(customer && "bg-customer-ink/35 backdrop-blur-none motion-reduce:animate-none", luminous && luminousDialog.overlay,
          atelierMotion && interaction.overlay, overlayClassName)} />}
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-studio-theme={isFolio ? studioTheme ?? undefined : undefined}
        data-lenis-prevent={customer || luminous || isFolio ? "" : undefined}
        data-folio-document={isFolio && folioDocument ? "" : undefined}
        data-salon-size={isFolio ? salonSize ?? (folioDocument ? "document" : layout) : undefined}
        className={cn(
          isFolio ? cn(folio.theme, folio.dialog) : "bg-background data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 ring-foreground/10 grid max-w-[calc(100%-2rem)] gap-4 rounded-xl p-4 text-sm ring-1 duration-100 sm:max-w-sm fixed top-1/2 left-1/2 z-50 w-full -translate-x-1/2 -translate-y-1/2 outline-none",
          customer && cn(customerUi.dialog, "duration-150 motion-reduce:animate-none"),
          luminous && cn(luminousDialog.surface, luminousDialog[layout]),
          atelierMotion && interaction.surface,
          isFolio && studioTheme && studio.theme,
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button
              variant="customer-icon"
              data-folio-close={isFolio ? "" : undefined}
              className={isFolio ? undefined : "absolute top-2 right-2"}
              size="customer-icon"
            >
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
              <span className="sr-only">Close</span>
            </Button>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("gap-2 flex flex-col", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "bg-muted/50 -mx-4 -mb-4 rounded-b-xl border-t p-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="customer-secondary" size="customer">Close</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-base leading-none font-medium", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground *:[a]:hover:text-foreground text-sm *:[a]:underline *:[a]:underline-offset-3", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}

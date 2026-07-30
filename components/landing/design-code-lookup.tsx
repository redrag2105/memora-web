"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type DesignCodeLookupProps = {
  className?: string;
};

export function DesignCodeLookup({ className }: DesignCodeLookupProps) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [open, setOpen] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = code.trim();
    if (!normalized) return;

    setOpen(false);
    router.push(`/order-status?code=${encodeURIComponent(normalized)}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          data-hero-reveal
          className={cn(
            "inline-flex min-h-[50px] min-w-[220px] items-center justify-center rounded-full border border-ring-accent-soft/24 bg-ring-secondary/42 px-7 py-3.5 font-sans text-[10px] font-medium tracking-[0.32em] text-ring-accent-soft/76 uppercase shadow-[inset_0_1px_0_rgba(250,248,245,0.1)] backdrop-blur-md transition-all duration-500 hover:-translate-y-0.5 hover:border-ring-accent-soft/48 hover:bg-ring-secondary/62 hover:text-ring-accent-soft focus-visible:ring-2 focus-visible:ring-ring-accent-soft/35 focus-visible:outline-none max-sm:min-w-full",
            className,
          )}
        >
          Tracking Order Status
        </button>
      </DialogTrigger>

      <DialogContent
        className="overflow-hidden rounded-md border border-ring-accent-soft/24 bg-ring-secondary p-0 text-txt-inverse shadow-[0_34px_110px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(250,248,245,0.16)] sm:max-w-[31rem]"
        showCloseButton
      >
        <div className="relative px-6 pt-7 pb-6 sm:px-8 sm:pt-8 sm:pb-7">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_84%_8%,rgba(201,173,122,0.18),transparent_30%),linear-gradient(135deg,rgba(250,248,245,0.105),transparent_46%,rgba(201,173,122,0.055))]" />
          <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-linear-to-r from-transparent via-ring-accent-soft/46 to-transparent sm:inset-x-8" />

          <DialogHeader className="relative gap-3 pr-7">
            <p className="font-sans text-[9px] font-medium tracking-[0.32em] text-ring-accent-soft/72 uppercase">
              BioRing Atelier
            </p>
            <DialogTitle className="font-serif text-[2.45rem] leading-[0.95] font-medium text-txt-inverse">
              Track your order
            </DialogTitle>
            <DialogDescription className="max-w-[23rem] text-sm leading-relaxed text-txt-inverse/60">
              Enter your walk-in order code to check production and delivery
              status. This tracker is for atelier / walk-in customers only —
              no sign-in required.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSubmit}
            className="relative mt-7 rounded-md border border-ring-accent-soft/18 bg-black/18 p-3 shadow-[inset_0_1px_0_rgba(250,248,245,0.08)]"
          >
            <label
              htmlFor="landing-order-code"
              className="mb-3 block px-1 font-sans text-[9px] font-medium tracking-[0.28em] text-ring-accent-soft/76 uppercase"
            >
              Order code
            </label>
            <div className="flex items-center gap-2 max-sm:flex-col max-sm:items-stretch">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ring-accent-soft/48"
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
                <input
                  id="landing-order-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="1785240361617506"
                  inputMode="numeric"
                  autoComplete="off"
                  className="h-12 w-full rounded-full border border-ring-accent-soft/20 bg-black/28 pr-4 pl-11 font-mono text-[12px] tracking-[0.16em] text-txt-inverse transition-all duration-300 outline-none placeholder:text-txt-inverse/28 focus:border-ring-accent-soft/55 focus:bg-black/38 focus:ring-2 focus:ring-ring-accent-soft/16"
                />
              </div>
              <button
                type="submit"
                disabled={!code.trim()}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-ring-accent-soft/35 bg-txt-inverse/88 px-6 font-sans text-[10px] font-medium tracking-[0.26em] text-ring-primary uppercase shadow-[0_12px_28px_rgba(0,0,0,0.16),inset_0_1px_0_rgba(255,255,255,0.82)] transition-all duration-300 hover:-translate-y-0.5 hover:border-ring-accent-soft/65 hover:bg-white disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45 max-sm:w-full"
              >
                Track
                <ArrowRight
                  className="size-3.5"
                  strokeWidth={1.8}
                  aria-hidden
                />
              </button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

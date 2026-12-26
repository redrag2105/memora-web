import type { ComponentProps } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function StudioActionRow({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("flex min-w-0 flex-wrap items-center gap-2", className)} />;
}

export function StudioActionButton({ intent = "primary", back, type = "button", className, children, ...props }:
  Omit<ComponentProps<typeof Button>, "variant" | "size" | "asChild"> & { intent?: "primary" | "secondary"; back?: boolean }) {
  return <Button {...props} type={type} variant={intent === "primary" ? "sculptural-studio" : "sculptural-utility"}
    size="customer" data-studio-panel-action="" className={cn("min-w-0", intent === "primary" && "flex-[1_1_10rem]", className)}>
    {back && <ArrowLeft size={16} aria-hidden />}
    {children}
  </Button>;
}

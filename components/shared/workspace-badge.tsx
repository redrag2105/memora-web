import * as React from "react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { cn } from "@/lib/utils";

export interface WorkspaceBadgeProps {
  // Dùng cho chế độ Badge đơn thuần
  label?: string;
  icon?: React.ReactNode;
  className?: string;
  variant?: "default" | "secondary" | "destructive" | "outline" | "ghost" | "link";

  // Dùng cho chế độ Hero Header (như trong ảnh)
  badgeLabel?: string;
  title?: string;
  description?: string;
  actionLabel?: string;
  actionIcon?: React.ReactNode;
  onAction?: () => void;
}

export const WorkspaceBadge: React.FC<WorkspaceBadgeProps> = (props) => {
  // --- CHẾ ĐỘ 1: HERO HEADER (CÓ TITLE VÀ BADGE LABEL) ---
  if (props.badgeLabel && props.title) {
    return (
      <Card 
        data-species-panel 
        className={cn(
          "group relative overflow-hidden border-ink/5 bg-[#FDFCFB] shadow-sm transition-shadow duration-500 hover:shadow-md", 
          props.className
        )}
      >
        <CardContent className="relative p-6 sm:p-8 md:p-10">
          
          {/* --- LAYER BACKGROUND: SUPREME AMBIENT MESH --- */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {/* Đốm xanh Expert: 
                - w-[120%] và blur-[140px] đảm bảo triệt tiêu hoàn toàn viền (hard edges).
                - Độ mờ 0.07 để màu xanh len lỏi tinh tế vào nền trắng.
            */}
            <div className="absolute -left-[30%] -top-[40%] h-[160%] w-[120%] rounded-full bg-[radial-gradient(circle,rgba(22,78,46,0.07)_0%,transparent_65%)] blur-[140px] transition-transform duration-[2000ms] ease-out group-hover:translate-x-8" />
            
            {/* Lớp nền trắng mịn để hòa quyện gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/70 via-transparent to-[#F4F1EC]/30" />
          </div>

          <div className="relative flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
            {/* Nội dung bên trái */}
            <div className="max-w-3xl space-y-4">
              <Badge
                variant="outline"
                className="border-orchid-main/15 bg-white/95 backdrop-blur-md text-orchid-main px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
              >
                {props.badgeLabel}
              </Badge>

              <div className="space-y-2">
                <h2 className="text-3xl font-serif tracking-tight text-ink sm:text-4xl leading-[1.15]">
                  {props.title}
                </h2>
                {props.description && (
                  <p className="max-w-2xl text-[14px] leading-relaxed text-ink/65 font-medium italic">
                    {props.description}
                  </p>
                )}
              </div>
            </div>

            {/* --- BUTTON: REFINED, SMALLER & FAST SHINE --- */}
            {props.actionLabel && (
              <Button
                onClick={props.onAction}
                className={cn(
                  "relative h-10 overflow-hidden rounded-xl bg-orchid-main px-6 text-[13px] text-white transition-all duration-300",
                  "shadow-none hover:bg-orchid-main/95 hover:-translate-y-0.5 active:scale-95", 
                  // Hiệu ứng ánh sáng chảy nhanh (Fast Liquid Shine)
                  "after:absolute after:inset-0 after:z-0 after:translate-x-[-150%] after:bg-gradient-to-r after:from-transparent after:via-white/25 after:to-transparent after:transition-transform after:duration-1000 after:ease-in-out hover:after:translate-x-[150%]"
                )}
              >
                <div className="relative z-10 flex items-center gap-2 font-bold tracking-tight">
                  {props.actionIcon}
                  {props.actionLabel}
                </div>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // --- CHẾ ĐỘ 2: CHỈ LÀ BADGE (DÙNG CHO CHỈ SỐ HOẶC TAG) ---
  const finalLabel = props.badgeLabel || props.label;
  if (finalLabel) {
    return (
      <Badge
        variant={props.variant || "default"}
        className={cn(
          "flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-widest shadow-sm transition-transform active:scale-95",
          props.variant === "default" ? "bg-primary text-primary-foreground border-transparent" : "",
          props.className
        )}
      >
        {props.icon && <span className="flex items-center opacity-80">{props.icon}</span>}
        <span>{finalLabel}</span>
      </Badge>
    );
  }

  return null;
};
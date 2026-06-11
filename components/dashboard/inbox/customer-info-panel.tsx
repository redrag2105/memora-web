"use client";

import { memo, useRef } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  X,
  Mail,
  Phone,
  ShoppingBag,
  DollarSign,
  Droplets,
  BatteryMedium,
  CloudRain,
  Thermometer,
  Wifi,
  WifiOff,
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import type { InboxConversation, DeviceStatus } from "@/types/inbox-types";

// ============================================================================
// STAT ROW
// ============================================================================
function StatRow({ icon: Icon, label, value, color }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <div className="flex items-center gap-2.5">
        <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center", color || "bg-ink/4")}>
          <Icon className="h-4 w-4 text-current" />
        </div>
        <span className="text-xs text-slate-500">{label}</span>
      </div>
      <span className="text-sm font-semibold text-ink">{value}</span>
    </div>
  );
}

// ============================================================================
// DEVICE GAUGE BAR
// ============================================================================
function DeviceGauge({ label, value, unit, icon: Icon, color }: {
  label: string;
  value: number;
  unit: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  const barRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!barRef.current) return;
    gsap.fromTo(barRef.current,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.6, ease: "power3.out", delay: 0.2 }
    );
  }, { scope: barRef });

  const percent = Math.min(100, Math.max(0, value));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className={cn("h-3.5 w-3.5", color)} />
          <span className="text-xs text-slate-500">{label}</span>
        </div>
        <span className="text-xs font-semibold text-ink">
          {value}{unit}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-ink/4 overflow-hidden">
        <div
          ref={barRef}
          className={cn("h-full rounded-full origin-left", color.replace("text-", "bg-"))}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

// ============================================================================
// INFO PANEL
// ============================================================================
interface CustomerInfoPanelProps {
  conversation: InboxConversation | null;
  deviceStatus: DeviceStatus | null;
  isOpen: boolean;
  onClose: () => void;
}

export const CustomerInfoPanel = memo(function CustomerInfoPanel({
  conversation,
  deviceStatus,
  isOpen,
  onClose,
}: CustomerInfoPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Slide in/out animation
  useGSAP(() => {
    if (!panelRef.current) return;
    gsap.to(panelRef.current, {
      x: isOpen ? 0 : "100%",
      duration: 0.35,
      ease: isOpen ? "power3.out" : "power3.in",
    });
  }, { dependencies: [isOpen] });

  if (!conversation) return null;

  return (
    <div
      ref={panelRef}
      style={{ transform: "translateX(100%)" }}
      className={cn(
        "fixed top-0 right-0 h-full w-[320px] z-50",
        "bg-white/90 backdrop-blur-xl border-l border-ink/6",
        "shadow-[-8px_0_30px_-12px_rgba(20,40,29,0.08)]",
        "rounded-r-2xl overflow-hidden flex flex-col"
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <h3 className="text-sm font-bold text-ink tracking-tight font-serif">Customer Info</h3>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-ink" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1" hideScrollbar>
        <div className="px-5 pb-6 space-y-5">
          {/* Profile */}
          <div className="flex flex-col items-center text-center pt-2 pb-3">
            <Avatar className="h-16 w-16 border-2 border-white shadow-md mb-3">
              <AvatarImage src={conversation.customerAvatar} alt={conversation.customerName} />
              <AvatarFallback className="bg-orchid-main/10 text-orchid-main text-base font-bold">
                {conversation.customerName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <p className="text-base font-bold text-ink">{conversation.customerName}</p>
            <p className="text-xs text-slate-400 mt-0.5">{conversation.customerEmail}</p>
            <span className={cn(
              "mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide",
              conversation.customerStatus === "active"
                ? "bg-emerald-100 text-emerald-700"
                : conversation.customerStatus === "inactive"
                  ? "bg-slate-100 text-slate-500"
                  : "bg-red-100 text-red-600"
            )}>
              {conversation.customerStatus}
            </span>
          </div>

          <Separator className="bg-ink/4" />

          {/* Quick Stats */}
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Details
            </p>
            <StatRow
              icon={Mail}
              label="Email"
              value={conversation.customerEmail}
              color="bg-blue-50 text-blue-500"
            />
            <StatRow
              icon={Phone}
              label="Phone"
              value="+1 (555) 012-3456"
              color="bg-green-50 text-green-600"
            />
            <StatRow
              icon={DollarSign}
              label="Total Spent"
              value="$2,450.00"
              color="bg-amber-50 text-amber-600"
            />
            <StatRow
              icon={ShoppingBag}
              label="Orders"
              value="12"
              color="bg-orchid-main/8 text-orchid-main"
            />
          </div>

          {/* Device Status */}
          {deviceStatus && (
            <>
              <Separator className="bg-ink/4" />
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    GrowPal Device
                  </p>
                  {deviceStatus.isOnline ? (
                    <div className="flex items-center gap-1">
                      <Wifi className="h-3 w-3 text-emerald-500" />
                      <span className="text-[10px] text-emerald-600 font-medium">Connected</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <WifiOff className="h-3 w-3 text-slate-400" />
                      <span className="text-[10px] text-slate-400 font-medium">Offline</span>
                    </div>
                  )}
                </div>
                <p className="text-xs font-medium text-ink">{deviceStatus.name}</p>

                <div className="space-y-3">
                  <DeviceGauge
                    label="Water Level"
                    value={deviceStatus.waterLevel}
                    unit="%"
                    icon={Droplets}
                    color="text-blue-500"
                  />
                  <DeviceGauge
                    label="Battery"
                    value={deviceStatus.battery}
                    unit="%"
                    icon={BatteryMedium}
                    color="text-emerald-500"
                  />
                  <DeviceGauge
                    label="Humidity"
                    value={deviceStatus.humidity}
                    unit="%"
                    icon={CloudRain}
                    color="text-cyan-500"
                  />
                  <DeviceGauge
                    label="Temperature"
                    value={deviceStatus.temperature}
                    unit="°C"
                    icon={Thermometer}
                    color="text-orange-500"
                  />
                </div>

                <p className="text-[10px] text-slate-400">
                  Last synced: {new Date(deviceStatus.lastSync).toLocaleString("en-US", {
                    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                  })}
                </p>
              </div>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
});

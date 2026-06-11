"use client";

import { useRef, useMemo, useCallback, useEffect } from "react";
import { Filter, ShieldCheck, Wifi, Activity, X, Cpu } from "lucide-react";
import { cn } from "@/lib/utils";
import { SearchBar } from "@/components/shared/search-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomPagination } from "@/components/shared/custom-pagination";
import { BulkActionBar } from "@/components/dashboard/products";
import { StatCard } from "@/components/shared/dashboard/stat-card";
import { WorkspaceBadge } from "@/components/shared/workspace-badge";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDeviceFleet } from "../hooks/use-device-fleet";
import { DeviceSidePanel } from "../components/device-side-panel";
import { DeviceDetailBody } from "../components/device-detail-body";

export function DeviceFleetScreen() {
  const p = useDeviceFleet();

  const containerRef = useRef<HTMLDivElement>(null);
  const listAreaRef = useRef<HTMLDivElement>(null);
  const panelWrapperRef = useRef<HTMLDivElement>(null);
  const panelContentRef = useRef<HTMLDivElement>(null);
  const prevPanelModeRef = useRef(p.panelMode);
  const isAnimatingRef = useRef(false);

  useGSAP(
    () => {
      const panels = containerRef.current?.querySelectorAll("[data-staff-panel]");
      if (!panels?.length) return;
      gsap.fromTo(
        panels,
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.08, ease: "power2.out" }
      );
    },
    { scope: containerRef, dependencies: [] }
  );

  // -- Side-panel slide animation --------------------------------------------
  useEffect(() => {
    const prev = prevPanelModeRef.current;
    const curr = p.panelMode;
    prevPanelModeRef.current = curr;

    const wrapper = panelWrapperRef.current;
    const content = panelContentRef.current;
    if (!wrapper || !content) return;

    const wasOpen = prev !== null;
    const isOpen = curr !== null;

    gsap.killTweensOf([wrapper, content]);

    if (isOpen && !wasOpen) {
      gsap.fromTo(wrapper, { width: 0 }, { width: 460, duration: 0.52, ease: "expo.out" });
      gsap.fromTo(
        content,
        { autoAlpha: 0, x: 14, y: 8, scale: 0.985 },
        { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: 0.42, delay: 0.08, ease: "power3.out" },
      );
    } else if (!isOpen && wasOpen) {
      gsap.to(content, { autoAlpha: 0, x: 10, y: 6, duration: 0.24, ease: "power2.in" });
      gsap.to(wrapper, { width: 0, duration: 0.34, ease: "power2.inOut", delay: 0.14 });
    }
    // Content swap animation removed from here to prevent Header/Footer from jumping

    return () => {
      gsap.killTweensOf([wrapper, content]);
    };
  }, [p.panelMode]);

  // (panel mount/animation handled via wrapperRef/contentRef like Expert)

  const filteredDevices = p.filteredDevices;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "online": return <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 bg-emerald-50">Online</Badge>;
      case "offline": return <Badge variant="outline" className="border-red-500/30 text-red-600 bg-red-50">Offline</Badge>;
      case "warning": return <Badge variant="outline" className="border-amber-500/30 text-amber-600 bg-amber-50">Warning</Badge>;
      default: return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const getRssiColor = (rssi: number) => {
    if (rssi > -60) return "text-emerald-500";
    if (rssi > -80) return "text-amber-500";
    return "text-red-500";
  };

  const handleEdit = useCallback(() => p.selectedDevice && p.openEdit(p.selectedDevice), [p]);
  const handleDelete = useCallback(() => p.selectedDevice && p.handleDelete(p.selectedDevice), [p]);
  const handleCancelEdit = useCallback(() => p.selectedDevice ? p.openDetail(p.selectedDevice) : p.closePanel(), [p]);

  return (
    <div ref={containerRef} className="space-y-6 relative">
      <WorkspaceBadge badgeLabel="Device Fleet" title="Device Fleet" description="Monitor and manage all deployed hardware devices." />
      
      <div data-staff-panel className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <StatCard title="Total Active" value="1,248" icon={<Activity className="h-4 w-4" />} />
        <StatCard title="Needs Update" value="42" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard title="Offline" value="18" icon={<Wifi className="h-4 w-4" />} />
      </div>

      <div data-staff-panel className="flex items-start gap-5 pb-8">
        <div ref={listAreaRef} className="min-w-0 flex-1 space-y-4">
          <div className="flex items-center justify-between">
            <SearchBar 
              placeholder="Search devices..." 
              className="max-w-sm flex-1"
              value={p.searchQuery}
              onChange={p.setSearchQuery}
            />
            <Button variant="outline" className="h-9 gap-2 shrink-0 text-ink-light">
              <Filter className="h-4 w-4" />
              <span className="hidden sm:inline-block">Filter</span>
            </Button>
          </div>

          <Card className="border-ink/6 shadow-sm overflow-hidden bg-white/70">
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="border-b-ink/5 hover:bg-transparent">
                    <TableHead className="w-12 text-center pl-4">
                      <Checkbox 
                        checked={p.allRowsSelected && filteredDevices.length > 0} 
                        onCheckedChange={p.toggleAllRows} 
                      />
                    </TableHead>
                    <TableHead className="font-semibold text-ink-light/80 uppercase tracking-wider text-[11px]">Device ID</TableHead>
                    <TableHead className="font-semibold text-ink-light/80 uppercase tracking-wider text-[11px]">Model</TableHead>
                    <TableHead className="font-semibold text-ink-light/80 uppercase tracking-wider text-[11px]">Firmware</TableHead>
                    <TableHead className="font-semibold text-ink-light/80 uppercase tracking-wider text-[11px]">Status</TableHead>
                    <TableHead className="font-semibold text-ink-light/80 uppercase tracking-wider text-[11px]">Signal (RSSI)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {p.paginatedDevices.map((device) => (
                    <TableRow 
                      key={device.id} 
                      onClick={() => p.openDetail(device)}
                      className={cn(
                        "cursor-pointer transition-colors border-b-ink/5",
                        p.selectedRowIds.has(device.id) ? "bg-orchid-main/5" : "hover:bg-slate-50/50",
                        p.panelMode !== null && p.selectedDevice?.id === device.id && "bg-slate-100"
                      )}
                    >
                      <TableCell className="pl-4" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={p.selectedRowIds.has(device.id)} onCheckedChange={() => p.toggleRow(device.id)} />
                      </TableCell>
                      <TableCell className="font-medium text-ink text-[13px]">{device.id}</TableCell>
                      <TableCell className="text-[13px]">{device.model}</TableCell>
                      <TableCell className="text-[13px] text-ink-light">{device.firmware}</TableCell>
                      <TableCell>{getStatusBadge(device.status)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Wifi className={`h-4 w-4 ${getRssiColor(device.rssi)}`} />
                          <span className="text-[13px] text-ink-light">{device.rssi} dBm</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredDevices.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-16 text-ink-light">
                        No devices found matching your criteria.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          
          {filteredDevices.length > 0 && (
            <div className="mt-5 border-t border-ink/6 pt-4">
              <CustomPagination
                currentPage={p.currentPage}
                totalPages={p.totalPages}
                onPageChange={p.setCurrentPage}
              />
            </div>
          )}
        </div>

        {/* --- DEVICE SIDE PANEL --- */}
        <DeviceSidePanel
          wrapperRef={panelWrapperRef}
          contentRef={panelContentRef}
          panelMode={p.panelMode}
          isSaving={p.isSaving}
          onClose={p.closePanel}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onSave={p.handleSave}
          onCancelEdit={handleCancelEdit}
        >
          {useMemo(() => (
            <>
              {p.panelMode === "detail" && <DeviceDetailBody item={p.selectedDevice} />}
              {p.panelMode === "edit" && (
                <div className="p-4 text-center text-ink-light italic">
                  Edit form for {p.selectedDevice?.id} goes here.
                </div>
              )}
            </>
          ), [p.panelMode, p.selectedDevice, p.isSaving])}
        </DeviceSidePanel>
      </div>

      <AlertDialog
        open={Boolean(p.devicePendingDelete)}
        onOpenChange={(open: boolean) => !open && p.setDevicePendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete device?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove{" "}
              <strong>{p.devicePendingDelete?.id}</strong> from
              the workspace. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={p.confirmDelete}
            >
              Delete device
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      

      <BulkActionBar
        selectedCount={p.selectedRowIds.size}
        onClearSelection={() => p.clearSelectedRows()}
        onBulkDelete={() => {}}
        onBulkEdit={() => {}}
        showStatusChange={false}
        editLabel="Diagnostics"
      />
    </div>
  );
}

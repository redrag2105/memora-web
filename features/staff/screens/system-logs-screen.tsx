"use client";

import { useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ScrollText, AlertTriangle, Shield, Activity, RefreshCw, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkspaceBadge } from "@/components/shared/workspace-badge";
import { StatCard } from "@/components/shared/dashboard/stat-card";
import { gsap, useGSAP } from "@/lib/gsap-setup";

const mockIncidents = [
  { id: "INC-2041", severity: "High", device: "DEV-8922", description: "Unexpected connectivity drop during OTA update.", time: "10:24 AM" },
  { id: "INC-2040", severity: "Medium", device: "DEV-1104", description: "Sensor calibration failed after manual override.", time: "09:15 AM" },
  { id: "INC-2039", severity: "Low", device: "DEV-0992", description: "Slight latency spike detected on MQTT broker.", time: "08:42 AM" },
];

const mockActivity = [
  { staff: "Admin User", action: "Triggered OTA Update", target: "DEV-8924", time: "11:45 AM" },
  { staff: "Tech Staff 1", action: "Unbound Device", target: "DEV-1104", time: "11:30 AM" },
  { staff: "Tech Staff 1", action: "Provisioned License", target: "ORCH-XXXX-1234", time: "10:15 AM" },
  { staff: "System", action: "Auto-Scaled Backend", target: "Cluster-A", time: "09:00 AM" },
];

export function SystemLogsScreen() {
  const jsonStream = `[12:00:04] {"event":"keepalive","device":"DEV-8924","latency":12}
[12:00:05] {"event":"telemetry","device":"DEV-8924","temp":24.5,"humid":68.2}
[12:00:06] {"event":"auth","status":"success","ip":"192.168.1.45"}
[12:00:10] {"event":"keepalive","device":"DEV-1104","latency":18}
[12:00:12] {"event":"telemetry","device":"DEV-1104","temp":26.1,"humid":65.0}
[12:00:15] {"event":"ota_status","device":"DEV-8922","status":"failed"}
[12:00:16] {"event":"alert","level":"high","msg":"OTA failure on DEV-8922"}
`;
  const containerRef = useRef<HTMLDivElement>(null);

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
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className="space-y-6">
      <WorkspaceBadge badgeLabel="System Logs" title="System Logs & Security" description="System transparency, alerts, and audit tracking." />
      <div className="space-y-6">
        {/* Top Stats */}
        <div data-staff-panel className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-0">
          <StatCard title="System Health" value="99.9%" icon={<Activity className="h-4 w-4 text-emerald-600" />} iconBg="bg-emerald-100" />
          <StatCard title="Active Incidents" value="3" icon={<AlertTriangle className="h-4 w-4 text-amber-600" />} iconBg="bg-amber-100" />
          <StatCard title="Security Events" value="0" icon={<Shield className="h-4 w-4 text-blue-600" />} iconBg="bg-blue-100" />
        </div>

        <div data-staff-panel className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
          {/* Incident Reports */}
          <Card className="flex flex-col">
            <CardHeader className="pb-4 border-b border-ink/5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  Incident Reports
                </CardTitle>
                <CardDescription>Hardware and network anomalies</CardDescription>
              </div>
              <Button variant="ghost" size="sm" className="text-orchid-main hover:text-orchid-deep hover:bg-orchid-main/5 rounded-xl gap-1.5 text-xs font-semibold">
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="w-25">ID</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockIncidents.map((incident) => (
                    <TableRow key={incident.id}>
                      <TableCell className="font-medium text-xs">{incident.id}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={
                          incident.severity === "High" ? "border-red-500/30 text-red-600 bg-red-50" :
                          incident.severity === "Medium" ? "border-amber-500/30 text-amber-600 bg-amber-50" :
                          "border-blue-500/30 text-blue-600 bg-blue-50"
                        }>
                          {incident.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{incident.description}</TableCell>
                      <TableCell className="text-right text-xs text-ink-light whitespace-nowrap">{incident.time}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Staff Activity Logs */}
          <Card className="flex flex-col">
            <CardHeader className="pb-4 border-b border-ink/5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Shield className="h-5 w-5 text-indigo-500" />
                  Staff Activity
                </CardTitle>
                <CardDescription>Audit trail for staff operations</CardDescription>
              </div>
              <Button variant="ghost" size="sm" className="h-8 text-ink-light">Export CSV</Button>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead className="text-right">Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockActivity.map((log, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium text-xs">{log.staff}</TableCell>
                      <TableCell className="text-xs">{log.action}</TableCell>
                      <TableCell className="text-xs font-mono">{log.target}</TableCell>
                      <TableCell className="text-right text-xs text-ink-light whitespace-nowrap">{log.time}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Raw Data Stream */}
          <Card data-staff-panel className="lg:col-span-2">
            <CardHeader className="pb-4 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ScrollText className="h-5 w-5 text-emerald-500" />
                  Raw Data Stream
                </CardTitle>
                <CardDescription>Live telemetry and system events (JSON)</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="h-8 gap-2">
                  <RefreshCw className="h-3 w-3" /> Auto-scroll
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="bg-slate-950 rounded-lg p-4 font-mono text-sm leading-relaxed overflow-hidden">
                <ScrollArea className="h-64">
                  <pre className="text-slate-300">
                    {jsonStream}
                    <span className="animate-pulse">_</span>
                  </pre>
                </ScrollArea>
              </div>
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  );
}

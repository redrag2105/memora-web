"use client";

import { Fragment, useMemo, useState } from "react";
import { Ellipsis, FileJson, RefreshCcw } from "lucide-react";
import { format, startOfDay, endOfDay, startOfMonth } from "date-fns";
import type { DateRange } from "react-day-picker";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { SearchBar } from "@/components/shared/search-bar";
import { Badge } from "@/components/ui/badge";
import { UnifiedBadge } from "@/components/shared/UnifiedBadge";
import { WorkspaceBadge } from "@/components/shared/workspace-badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { auditLogs, type AuditLog } from "../admin-workspace-data";

export function AdminAuditLogsScreen() {
  const [query, setQuery] = useState("");
  const [resourceFilter, setResourceFilter] = useState<AuditLog["resourceType"] | "all">("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: startOfMonth(new Date()),
    to: new Date(),
  });
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const filteredAuditLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rangeStart = dateRange?.from ? startOfDay(dateRange.from) : null;
    const rangeEnd = dateRange?.to ? endOfDay(dateRange.to) : null;

    return auditLogs.filter((item) => {
      const itemDate = new Date(item.timestamp.replace(" ", "T"));
      const byResource = resourceFilter === "all" || item.resourceType === resourceFilter;
      const bySearch =
        !q ||
        item.actor.toLowerCase().includes(q) ||
        item.action.toLowerCase().includes(q) ||
        item.resource.toLowerCase().includes(q);
      const byDate =
        !rangeStart ||
        !rangeEnd ||
        (itemDate >= rangeStart && itemDate <= rangeEnd);
      return byResource && bySearch && byDate;
    });
  }, [dateRange, query, resourceFilter]);

  return (
    <div className="space-y-6">
      <WorkspaceBadge
        badgeLabel="Admin Workspace"
        title="Audit Logs"
        description="Timeline visibility across users, system events, and security-critical operations."
        className="rounded-2xl"
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search actor, action, resource..."
          className="max-w-sm flex-1"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-10 rounded-xl border-ink/8 bg-white/80 text-sm">
                {dateRange?.from
                  ? `${format(dateRange.from, "MMM d")} - ${format(dateRange.to ?? dateRange.from, "MMM d, yyyy")}`
                  : "Pick date range"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-3" align="end">
              <Calendar
                mode="range"
                selected={dateRange}
                onSelect={setDateRange}
                numberOfMonths={2}
                disabled={{ after: new Date() }}
              />
            </PopoverContent>
          </Popover>

          <Select value={resourceFilter} onValueChange={(value) => setResourceFilter(value as AuditLog["resourceType"] | "all")}>
            <SelectTrigger className="h-10 w-56 bg-white/80">
              <SelectValue placeholder="Filter by resource" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Resources</SelectItem>
              <SelectItem value="license">License Key</SelectItem>
              <SelectItem value="orchid">Orchid Species</SelectItem>
              <SelectItem value="account">Account</SelectItem>
              <SelectItem value="role">Role</SelectItem>
              <SelectItem value="iot">IoT Device</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="border-ink/6 bg-white/75 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">System Event Timeline</CardTitle>
          <CardDescription>Who did what, when, and with what result</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-300 text-sm">
            <thead>
              <tr className="border-b border-ink/8 text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                <th className="px-3 py-3">Timestamp</th>
                <th className="px-3 py-3">Actor</th>
                <th className="px-3 py-3">Action</th>
                <th className="px-3 py-3">Target Resource</th>
                <th className="px-3 py-3">Changes / Description</th>
                <th className="px-3 py-3">Result</th>
                <th className="px-3 py-3">IP Address / Device</th>
                <th className="px-3 py-3 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAuditLogs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                return (
                  <Fragment key={log.id}>
                    <tr className="border-b border-ink/6 align-top">
                      <td className="px-3 py-3 text-xs text-slate-500">{log.timestamp}</td>
                      <td className="px-3 py-3 font-semibold text-ink">{log.actor}</td>
                      <td className="px-3 py-3 text-slate-700">{log.action}</td>
                      <td className="px-3 py-3 text-slate-600">{log.resource}</td>
                      <td className="px-3 py-3 text-slate-600">{log.description}</td>
                      <td className="px-3 py-3">
                        <UnifiedBadge kind="status" value={log.result}>{log.result}</UnifiedBadge>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">
                        <div>{log.ipAddress}</div>
                        <div className="text-slate-500">{log.device}</div>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                              <Ellipsis className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-50">
                            <DropdownMenuItem
                              onClick={() => setExpandedLogId((prev) => (prev === log.id ? null : log.id))}
                            >
                              <FileJson className="mr-2 h-4 w-4" />
                              {isExpanded ? "Hide metadata" : "View metadata"}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toast.info(`Replay event ${log.id} queued.`)}>
                              <RefreshCcw className="mr-2 h-4 w-4" />
                              Replay event
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="border-b border-ink/6 bg-slate-950/95">
                        <td colSpan={8} className="px-3 py-3">
                          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-slate-300">Event Metadata JSON</p>
                          <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                            {JSON.stringify(log.raw, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

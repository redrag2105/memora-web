"use client";

import { useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, Upload, Link as LinkIcon, Unlink, FileDown } from "lucide-react";
import { WorkspaceBadge } from "@/components/shared/workspace-badge";
import { gsap, useGSAP } from "@/lib/gsap-setup";

const firmwareRepo = [
  { version: "v3.0.1", releaseDate: "2024-03-01", type: "Stable", target: "Sensor Kit v3", size: "2.4 MB" },
  { version: "v2.1.4", releaseDate: "2024-02-15", type: "Stable", target: "IoT Hub Pro", size: "4.1 MB" },
  { version: "v3.1.0-beta", releaseDate: "2024-03-10", type: "Beta", target: "Sensor Kit v3", size: "2.5 MB" },
  { version: "v1.9.8", releaseDate: "2023-11-20", type: "Legacy", target: "IoT Hub Starter", size: "1.8 MB" },
];

export function MappingProvisioningScreen() {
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
      <WorkspaceBadge badgeLabel="Provisioning" title="Mapping & Provisioning" description="Manage hardware-device ownership and firmware activation." />
      <div className="space-y-6">
        <div data-staff-panel className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
          {/* License Mapping Tool */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LinkIcon className="h-5 w-5 text-blue-500" />
                License Mapping Tool
              </CardTitle>
              <CardDescription>Bind a new hardware device to a customer license key</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="license-key">License Key</Label>
                <Input id="license-key" placeholder="XXXX-XXXX-XXXX-XXXX" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="device-serial">Device Serial (MAC / ID)</Label>
                <Input id="device-serial" placeholder="e.g. 00:1A:2B:3C:4D:5E" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="device-model">Model</Label>
                <Select>
                  <SelectTrigger id="device-model">
                    <SelectValue placeholder="Select device model" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hub-pro">IoT Hub Pro</SelectItem>
                    <SelectItem value="hub-starter">IoT Hub Starter</SelectItem>
                    <SelectItem value="sensor-v3">Sensor Kit v3</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full mt-2 gap-2">
                <LinkIcon className="h-4 w-4" />
                Provision Device
              </Button>
            </CardContent>
          </Card>

          {/* Quick Actions & Logs */}
          <div className="space-y-6">
            <Card className="border-red-100 bg-red-50/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-red-600 text-lg">
                  <Unlink className="h-5 w-5" />
                  Quick Action: Unbind Device
                </CardTitle>
                <CardDescription>Force release a device from its current owner</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Input placeholder="Enter Device ID..." className="bg-white" />
                  <Button variant="destructive" className="whitespace-nowrap">
                    Force Unbind
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Recent Activations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center text-sm border-b pb-2">
                  <div className="flex gap-2 items-center">
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-600">Success</Badge>
                    <span className="font-medium text-ink">DEV-8925</span>
                  </div>
                  <span className="text-ink-light">10 mins ago</span>
                </div>
                <div className="flex justify-between items-center text-sm border-b pb-2">
                  <div className="flex gap-2 items-center">
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-600">Success</Badge>
                    <span className="font-medium text-ink">DEV-8924</span>
                  </div>
                  <span className="text-ink-light">2 hours ago</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <div className="flex gap-2 items-center">
                    <Badge variant="outline" className="bg-red-50 text-red-600">Failed</Badge>
                    <span className="font-medium text-ink">DEV-8926</span>
                  </div>
                  <span className="text-ink-light">5 hours ago</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Firmware Repository */}
        <Card data-staff-panel>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileDown className="h-5 w-5 text-indigo-500" />
                Firmware Repository
              </CardTitle>
              <CardDescription>Available OTA firmware packages for deployment</CardDescription>
            </div>
            <Button variant="outline" className="gap-2">
              <Upload className="h-4 w-4" />
              Upload Package
            </Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Version</TableHead>
                  <TableHead>Target Device</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Release Date</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {firmwareRepo.map((fw) => (
                  <TableRow key={fw.version}>
                    <TableCell className="font-medium">{fw.version}</TableCell>
                    <TableCell>{fw.target}</TableCell>
                    <TableCell>
                      <Badge variant={fw.type === "Stable" ? "default" : fw.type === "Beta" ? "secondary" : "outline"}>
                        {fw.type}
                      </Badge>
                    </TableCell>
                    <TableCell>{fw.releaseDate}</TableCell>
                    <TableCell>{fw.size}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <Download className="h-4 w-4 text-ink-light hover:text-ink" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

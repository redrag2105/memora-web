"use client";

import { useState, useRef } from "react";
import { Terminal as TerminalIcon, Activity, Zap, Server, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { WorkspaceBadge } from "@/components/shared/workspace-badge";
import { gsap, useGSAP } from "@/lib/gsap-setup";

export function RemoteOperationsScreen() {
  const [consoleOutput, setConsoleOutput] = useState([
    "Connecting to device broker...",
    "[SUCCESS] Authenticated securely.",
    "Target: DEV-8924 (IoT Hub Pro)",
    "> Waiting for commands..."
  ]);
  const [command, setCommand] = useState("");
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

  const handleCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;
    setConsoleOutput([...consoleOutput, `> ${command}`, `[OK] Command executed: ${command}`]);
    setCommand("");
  };

  return (
    <div ref={containerRef} className="space-y-6">
      <WorkspaceBadge badgeLabel="Remote Operations" title="Remote Operations" description="Remotely diagnose and command hardware devices." />
      <div className="space-y-6">
        {/* Device Selection Context */}
        <div data-staff-panel className="flex items-center justify-between p-4 bg-paper/60 border border-ink/10 rounded-xl">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orchid-100 text-orchid-600 rounded-lg">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink">Active Session: DEV-8924</h2>
              <p className="text-xs text-ink-light">IoT Hub Pro � Firmware v2.1.4</p>
            </div>
          </div>
          <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 bg-emerald-50">Connected</Badge>
        </div>

        <div data-staff-panel className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-0">
          
          {/* Left Column: Overrides & Debugger */}
          <div className="lg:col-span-1 space-y-6">
            {/* Manual Overrides */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Zap className="h-5 w-5 text-amber-500" />
                  Manual Overrides
                </CardTitle>
                <CardDescription>Directly toggle hardware relays</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-2 border-b border-ink/5">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Water Pump (Relay 1)</Label>
                    <p className="text-xs text-ink-light">Forces irrigation override</p>
                  </div>
                  <Switch id="pump-override" />
                </div>
                <div className="flex items-center justify-between py-2 border-b border-ink/5">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Grow Light (Relay 2)</Label>
                    <p className="text-xs text-ink-light">Bypass lighting schedule</p>
                  </div>
                  <Switch id="light-override" defaultChecked />
                </div>
                <div className="flex items-center justify-between py-2 border-b border-ink/5">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Fan / Vent (Relay 3)</Label>
                    <p className="text-xs text-ink-light">Manual climate control</p>
                  </div>
                  <Switch id="fan-override" />
                </div>
                <div className="flex items-center justify-between py-2">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium text-red-600 flex items-center gap-1">
                      <ShieldAlert className="h-4 w-4" /> Service Mode
                    </Label>
                    <p className="text-xs text-ink-light">Suspend all automated rules</p>
                  </div>
                  <Switch id="service-mode" />
                </div>
              </CardContent>
            </Card>

            {/* Signal Debugger */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Activity className="h-5 w-5 text-emerald-500" />
                  Signal Debugger
                </CardTitle>
                <CardDescription>Real-time sensor payload</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="bg-slate-950 rounded-xl p-4 font-mono text-xs text-emerald-400 space-y-1">
                  <div className="flex justify-between"><span>Temp:</span><span>24.5 �C</span></div>
                  <div className="flex justify-between"><span>Humid:</span><span>68.2 %</span></div>
                  <div className="flex justify-between"><span>Soil M:</span><span>450 raw</span></div>
                  <div className="flex justify-between"><span>Light:</span><span>1240 lux</span></div>
                  <div className="mt-2 pt-2 border-t border-slate-800 text-slate-500 text-[10px]">
                    Last updated: 2s ago
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Command Console */}
          <div className="lg:col-span-2 h-[calc(100vh-280px)] min-h-[500px]">
            <Card className="h-full flex flex-col bg-slate-950 border-ink/10">
              <CardHeader className="border-b border-slate-800 pb-4 shrink-0">
                <CardTitle className="text-lg flex items-center gap-2 text-slate-200">
                  <TerminalIcon className="h-5 w-5" />
                  Command Console
                </CardTitle>
                <CardDescription className="text-slate-400">Secure SSH tunnel to DEV-8924</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 font-mono text-sm text-slate-300 space-y-1.5 scrollbar-thin scrollbar-thumb-slate-700">
                  {consoleOutput.map((line, i) => (
                    <div key={i} className={`${line.startsWith('>') ? 'text-emerald-400' : line.startsWith('[ERR]') ? 'text-red-400' : 'text-slate-300'}`}>
                      {line}
                    </div>
                  ))}
                </div>
                <div className="p-4 border-t border-slate-800 shrink-0 bg-slate-900/50">
                  <form onSubmit={handleCommand} className="flex gap-2">
                    <div className="flex-1 relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono">{'>'}</span>
                      <Input 
                        value={command}
                        onChange={(e) => setCommand(e.target.value)}
                        placeholder="Type 'help' for commands..." 
                        className="pl-8 bg-slate-950 border-slate-700 text-slate-200 placeholder:text-slate-600 font-mono h-10"
                      />
                    </div>
                    <Button type="submit" variant="secondary" className="bg-slate-800 hover:bg-slate-700 text-slate-200">
                      Send
                    </Button>
                  </form>
                </div>
              </CardContent>
            </Card>
          </div>

        </div>
      </div>
    </div>
  );
}

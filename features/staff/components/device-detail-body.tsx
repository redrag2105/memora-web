import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Cpu, Activity, Wifi, ShieldCheck, HardDrive, Clock } from 'lucide-react';
import { UnifiedBadge } from '@/components/shared/UnifiedBadge';
import { gsap } from '@/lib/gsap-setup';
import type { Device } from '../hooks/use-device-fleet';

interface DeviceDetailBodyProps {
  item: Device | null;
}

// ── MEMOIZED STATIC COMPONENTS ──────────────────────────────────────────────

const InfoLabel = React.memo(({ icon: Icon, text }: { icon: any, text: string }) => (
  <div className='flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-ink-light/75'>
    <Icon className='h-3.5 w-3.5' />
    {text}
  </div>
));

const ResourceLabel = React.memo(({ text }: { text: string }) => (
  <div className='text-xs text-ink-light mb-1'>{text}</div>
));

const ConnectionRowLabel = React.memo(({ icon: Icon, text }: { icon: any, text: string }) => (
  <span className='text-ink-light flex items-center gap-1.5'>
    <Icon className='w-4 h-4' />
    {text}
  </span>
));

// ── ANIMATED DATA VALUE (ONLY ANIMATES THE VALUE) ───────────────────────────

const DataValue = ({ children, trigger }: { children: React.ReactNode, trigger: any }) => {
  const valueRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!valueRef.current) return;
    gsap.fromTo(valueRef.current,
      { autoAlpha: 0.5, y: 4 },
      { autoAlpha: 1, y: 0, duration: 0.2, ease: "power2.out" }
    );
  }, [trigger]);

  return <div ref={valueRef}>{children}</div>;
};

export function DeviceDetailBody({ item }: DeviceDetailBodyProps) {
  // Static labels (never re-animate)
  const labels = useMemo(() => ({
    signal: <InfoLabel icon={Wifi} text="Signal Strength" />,
    firmware: <InfoLabel icon={ShieldCheck} text="Firmware" />,
    system: <InfoLabel icon={Activity} text="System Resources" />,
    connection: <InfoLabel icon={HardDrive} text="Connection State" />,
    cpu: <ResourceLabel text="CPU Usage" />,
    memory: <ResourceLabel text="Memory Usage" />,
    uptime: <ConnectionRowLabel icon={Clock} text="Uptime" />,
    lastSeen: <ConnectionRowLabel icon={Wifi} text="Last Seen" />,
  }), []);

  if (!item) {
    return (
      <div className='flex h-full items-center justify-center text-ink-light italic'>
        No device selected
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'online':
        return (
          <UnifiedBadge kind="status">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              <span>Online</span>
            </span>
          </UnifiedBadge>
        );
      case 'offline':
        return (
          <UnifiedBadge kind="status">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-rose-600" />
              <span>Offline</span>
            </span>
          </UnifiedBadge>
        );
      case 'warning':
        return (
          <UnifiedBadge kind="status">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-600" />
              <span>Warning</span>
            </span>
          </UnifiedBadge>
        );
      default:
        return <UnifiedBadge kind="status">Unknown</UnifiedBadge>;
    }
  };

  return (
    <div className='space-y-6'>
      <div className='flex items-start justify-between gap-4'>
        <div>
          <DataValue trigger={item.id}>
            <div className='text-2xl font-semibold tracking-tight text-ink'>
              {item.id}
            </div>
          </DataValue>
          <div className='mt-1 text-sm font-medium text-ink-light flex items-center gap-2'>
            <Cpu className='h-4 w-4' />
            <DataValue trigger={item.model}>{item.model}</DataValue>
          </div>
        </div>
        <DataValue trigger={item.status}>
          {getStatusBadge(item.status)}
        </DataValue>
      </div>

      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='rounded-2xl border border-ink/6 bg-paper/60 p-4'>
          {labels.signal}
          <DataValue trigger={item.rssi}>
            <div className='mt-2 text-lg font-semibold tracking-tight text-ink'>
              {item.rssi} dBm
            </div>
          </DataValue>
        </div>
        <div className='rounded-2xl border border-ink/6 bg-paper/60 p-4'>
          {labels.firmware}
          <DataValue trigger={item.firmware}>
            <div className='mt-2 text-lg font-semibold tracking-tight text-ink'>
              {item.firmware}
            </div>
          </DataValue>
        </div>
      </div>

      <div className='rounded-3xl border border-ink/6 bg-paper/60 p-5'>
        <div className='mb-4'>
          {labels.system}
        </div>
        <div className='grid grid-cols-2 gap-4'>
          <div>
            {labels.cpu}
            <DataValue trigger={item.cpu}>
              <div className='font-semibold text-ink'>{item.cpu}</div>
            </DataValue>
          </div>
          <div>
            {labels.memory}
            <DataValue trigger={item.memory}>
              <div className='font-semibold text-ink'>{item.memory}</div>
            </DataValue>
          </div>
        </div>
      </div>

      <div className='rounded-3xl border border-ink/6 bg-paper/60 p-5'>
        <div className='mb-4'>
          {labels.connection}
        </div>
        <div className='space-y-3 text-sm text-ink'>
          <div className='flex justify-between items-center py-1 border-b border-ink/5'>
            {labels.uptime}
            <DataValue trigger={item.uptime}>
              <span className='font-medium'>{item.uptime}</span>
            </DataValue>
          </div>
          <div className='flex justify-between items-center py-1'>
            {labels.lastSeen}
            <DataValue trigger={item.lastSeen}>
              <span className='font-medium'>{item.lastSeen}</span>
            </DataValue>
          </div>
        </div>
      </div>
    </div>
  );
}
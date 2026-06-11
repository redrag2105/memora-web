import React, { type RefObject } from 'react';
import { X, Pencil, Trash2, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle, CardDescription } from '@/components/ui/card';
import type { PanelMode } from '../hooks/use-device-fleet';

interface DeviceSidePanelProps {
  wrapperRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  panelMode: PanelMode;
  isSaving: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSave: () => void;
  onCancelEdit: () => void;
  children: React.ReactNode;
}

export const DeviceSidePanel = React.memo(function DeviceSidePanel({
  wrapperRef,
  contentRef,
  panelMode,
  isSaving,
  onClose,
  onEdit,
  onDelete,
  onSave,
  onCancelEdit,
  children,
}: DeviceSidePanelProps) {
  return (
    <div
      ref={wrapperRef}
      className='sticky top-24 h-[calc(100vh-110px)] w-0 shrink-0 self-start overflow-hidden pb-6'
    >
      <div ref={contentRef} className='h-full w-115 opacity-0'>
        <Card className='flex h-full flex-col border-ink/6 bg-white/95 shadow-lg'>
          <div className='flex items-start justify-between gap-4 border-b border-ink/6 px-6 py-5'>
            <div>
              <CardTitle className='text-[22px] leading-tight tracking-tight text-ink sm:text-2xl'>
                {panelMode === 'detail' && 'Device detail'}
                {panelMode === 'edit' && 'Edit device'}
              </CardTitle>
              <CardDescription className='mt-1 text-sm text-ink-light/80'>
                {panelMode === 'detail' && 'Inspect the device status · click Edit to modify'}
                {panelMode === 'edit' && 'Modify device configuration and properties'}
              </CardDescription>
            </div>
            <Button variant='ghost' size='icon' className='h-8 w-8 shrink-0 rounded-xl text-ink-light hover:text-ink' onClick={onClose}>
              <X className='h-4 w-4' />
            </Button>
          </div>

          <CardContent className='min-h-0 flex-1 overflow-y-auto p-6'>
            {children}
          </CardContent>

          {panelMode === 'detail' && (
            <div className='shrink-0 border-t border-ink/6 bg-white/95 px-6 py-4'>
              <div className='grid gap-3'>
                <Button className='rounded-xl bg-orchid-main text-white hover:bg-orchid-deep' onClick={onEdit}>
                  <Pencil className='mr-2 h-4 w-4' />
                  Edit device settings
                </Button>
                <Button variant='outline' className='rounded-xl text-red-600 hover:border-red-200 hover:bg-red-50' onClick={onDelete}>
                  <Trash2 className='mr-2 h-4 w-4' />
                  Delete device
                </Button>
              </div>
            </div>
          )}

          {panelMode === 'edit' && (
            <div className='shrink-0 border-t border-ink/6 bg-white/95 px-6 py-4'>
              <div className='flex gap-3'>
                <Button variant='outline' className='flex-1 rounded-xl' onClick={onCancelEdit}>
                  Cancel
                </Button>
                <Button className='flex-1 rounded-xl bg-orchid-main text-white hover:bg-orchid-deep' onClick={onSave} disabled={isSaving}>
                  {isSaving ? <Loader2 className='mr-2 h-4 w-4 animate-spin' /> : <Sparkles className='mr-2 h-4 w-4' />}
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
});
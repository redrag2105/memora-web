import React from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Kind = 'status' | 'role' | 'method' | 'sku' | 'category' | 'change' | 'default';

export interface UnifiedBadgeProps {
  kind?: Kind;
  value?: string | number;
  children?: React.ReactNode;
  className?: string;
}

function classesFor(kind: Kind, value?: string | number) {
  // base: outline variant look used across manager pages
  const base = 'text-[10px] px-2 py-0.5 rounded-4xl font-medium inline-flex items-center';

  switch (kind) {
    case 'status':
      switch (String(value)) {
        case 'paid':
        case 'delivered':
        case 'success':
          return cn(base, 'bg-emerald-50 text-emerald-700 border-emerald-100');
        case 'processing':
        case 'pending':
          return cn(base, 'bg-amber-50 text-amber-700 border-amber-100');
        case 'shipped':
          return cn(base, 'bg-sky-50 text-sky-700 border-sky-100');
        case 'cancelled':
        case 'failed':
          return cn(base, 'bg-rose-50 text-rose-700 border-rose-100');
        // Customer-specific statuses
        case 'active':
          return cn(base, 'bg-emerald-50 text-emerald-700 border-emerald-100');
        case 'inactive':
          return cn(base, 'bg-slate-50 text-slate-700 border-slate-100');
        case 'banned':
          return cn(base, 'bg-rose-50 text-rose-700 border-rose-100');
        default:
          return cn(base, 'bg-slate-50 text-slate-700 border-slate-100');
      }
    case 'role':
      switch (String(value)) {
        case 'admin':
          return cn(base, 'bg-orchid-main/10 text-orchid-main border-orchid-main/20');
        case 'expert':
          return cn(base, 'bg-sky-50 text-sky-700 border-sky-100');
        case 'manager':
          return cn(base, 'bg-emerald-50 text-emerald-700 border-emerald-100');
        default:
          return cn(base, 'bg-slate-50 text-slate-700 border-slate-100');
      }
    case 'method':
      switch (String(value)) {
        case 'credit_card':
        case 'card':
          return cn(base, 'bg-sky-50 text-sky-700 border-sky-100');
        case 'paypal':
          return cn(base, 'bg-indigo-50 text-indigo-700 border-indigo-100');
        case 'bank_transfer':
          return cn(base, 'bg-amber-50 text-amber-700 border-amber-100');
        default:
          return cn(base, 'bg-slate-50 text-slate-700 border-slate-100');
      }
    case 'sku':
      return cn(base, 'font-mono bg-sky-50 text-sky-700 border-sky-100');
    case 'category':
      return cn(base, 'bg-violet-50 text-violet-700 border-violet-100');
    case 'change':
      return cn(base, typeof value === 'number' && value >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700');
    default:
      return cn(base, 'bg-slate-50 text-slate-700 border-slate-100');
  }
}

export const UnifiedBadge: React.FC<UnifiedBadgeProps> = ({ kind = 'default', value, children, className }) => {
  const inner = children ?? String(value ?? '');
  return (
    <Badge variant="outline" className={cn(classesFor(kind, value), className)}>
      {inner}
    </Badge>
  );
};

export default UnifiedBadge;

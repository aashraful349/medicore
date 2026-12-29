import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

type StatAccent = 'teal' | 'emerald' | 'sky' | 'amber' | 'rose' | 'slate';

const ICON_BG: Record<StatAccent, string> = {
  teal: 'bg-teal-50 text-teal-700 ring-1 ring-teal-100',
  emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  sky: 'bg-sky-50 text-sky-700 ring-1 ring-sky-100',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-1 ring-rose-100',
  slate: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = 'teal',
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  accent?: StatAccent;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300/80 hover:shadow-card-hover',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-2 truncate font-display text-[26px] leading-tight font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
          {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
        </div>
        {icon && (
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105',
              ICON_BG[accent],
            )}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

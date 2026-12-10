import React from 'react';

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  accent?: 'blue' | 'teal' | 'navy' | 'amber' | 'rose';
}

const ACCENT_BAR: Record<NonNullable<KpiCardProps['accent']>, string> = {
  blue: 'bg-blue-600',
  teal: 'bg-teal-600',
  navy: 'bg-slate-800',
  amber: 'bg-amber-500',
  rose: 'bg-rose-600',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  accent = 'blue',
}) => {
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className={`absolute inset-x-0 top-0 h-1 ${ACCENT_BAR[accent]}`} />
      <div className="text-xs font-medium text-slate-500">{title}</div>
      <div className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
        {value}
      </div>
      {subtitle && <div className="mt-1 text-[11px] text-slate-500">{subtitle}</div>}
    </div>
  );
};

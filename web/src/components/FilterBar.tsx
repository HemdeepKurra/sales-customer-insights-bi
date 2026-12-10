import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import type { FilterState } from '../types/dashboard';

interface FilterBarProps {
  filters: FilterState;
  options: {
    years: number[];
    year_months: string[];
    states: string[];
    categories: string[];
    statuses: string[];
    payment_types: string[];
  };
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  options,
  onChange,
  onReset,
}) => {
  const update = (key: keyof FilterState, value: string) => {
    onChange({ ...filters, [key]: value });
  };

  const hasActiveFilter =
    filters.year !== 'ALL' ||
    filters.startMonth !== options.year_months[0] ||
    filters.endMonth !== options.year_months[options.year_months.length - 1] ||
    filters.category !== 'ALL' ||
    filters.state !== 'ALL' ||
    filters.status !== 'ALL' ||
    filters.paymentType !== 'ALL';

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <Filter className="h-3.5 w-3.5 text-blue-600" />
          <span>Interactive Slicers</span>
        </div>
        {hasActiveFilter && (
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">Year</label>
          <select
            value={filters.year}
            onChange={(e) => update('year', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Years</option>
            {options.years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">From Month</label>
          <select
            value={filters.startMonth}
            onChange={(e) => update('startMonth', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {options.year_months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">To Month</label>
          <select
            value={filters.endMonth}
            onChange={(e) => update('endMonth', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {options.year_months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Product Category
          </label>
          <select
            value={filters.category}
            onChange={(e) => update('category', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {options.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            Customer State
          </label>
          <select
            value={filters.state}
            onChange={(e) => update('state', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All States</option>
            {options.states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">Order Status</label>
          <select
            value={filters.status}
            onChange={(e) => update('status', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            {options.statuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">Payment Type</label>
          <select
            value={filters.paymentType}
            onChange={(e) => update('paymentType', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Payments</option>
            {options.payment_types.map((pt) => (
              <option key={pt} value={pt}>
                {pt}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
};

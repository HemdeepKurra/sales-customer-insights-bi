import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import { DataTable } from '../components/DataTable';
import type { ComputedOverview } from '../utils/aggregations';
import type { DashboardPayload } from '../types/dashboard';
import { formatBRL, formatNumber } from '../utils/exportUtils';

interface RegionalAnalyticsProps {
  overview: ComputedOverview;
  data: DashboardPayload;
}

export const RegionalAnalytics: React.FC<RegionalAnalyticsProps> = ({ overview, data }) => {
  const sellerMap = new Map<string, number>();
  for (const s of data.seller_states) sellerMap.set(s.seller_state, s.seller_count);

  const mergedStates = overview.stateSeries.map((s) => ({
    ...s,
    seller_count: sellerMap.get(s.state) ?? 0,
  }));

  const regionMap = new Map<string, { revenue: number; orders: number }>();
  for (const s of overview.stateSeries) {
    const r = regionMap.get(s.region) ?? { revenue: 0, orders: 0 };
    r.revenue += s.revenue;
    r.orders += s.orders;
    regionMap.set(s.region, r);
  }
  const regionSeries = Array.from(regionMap.entries())
    .map(([region, v]) => ({ region, revenue: Number(v.revenue.toFixed(2)), orders: v.orders }))
    .sort((a, b) => b.revenue - a.revenue);

  const topState = mergedStates[0];
  const spSellers = sellerMap.get('SP') ?? 0;
  const totalSellers = data.seller_states.reduce((acc, s) => acc + s.seller_count, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title="States Served"
          value={String(mergedStates.length)}
          subtitle="All 27 Brazilian UFs"
          accent="navy"
        />
        <KpiCard
          title="Top Revenue State"
          value={topState ? topState.state : '—'}
          subtitle={topState ? formatBRL(topState.revenue) : ''}
          accent="blue"
        />
        <KpiCard
          title="Total Marketplace Sellers"
          value={formatNumber(totalSellers)}
          subtitle={`${((spSellers / totalSellers) * 100).toFixed(1)}% located in SP`}
          accent="teal"
        />
        <KpiCard
          title="Top Macro-Region"
          value={regionSeries[0]?.region ?? '—'}
          subtitle={regionSeries[0] ? formatBRL(regionSeries[0].revenue) : ''}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Revenue by Macro-Region
          </h2>
          <p className="mb-4 text-xs text-slate-500">Southeast dominates national e-commerce share</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="region" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis
                  tickFormatter={(v) => `R$ ${(Number(v) / 1000000).toFixed(1)}M`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip formatter={(val: unknown) => [formatBRL(Number(val)), 'Revenue']} />
                <Bar dataKey="revenue" fill="#0F172A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Customer Orders vs Seller Supply (Top 10 States)
          </h2>
          <p className="mb-4 text-xs text-slate-500">Supply concentration vs regional demand</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mergedStates.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="state" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="left" dataKey="orders" name="Orders" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="right" dataKey="seller_count" name="Sellers" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <DataTable
        title="State-Level Revenue, Sellers & Delivery SLA Table"
        rows={mergedStates as unknown as Record<string, unknown>[]}
        exportName="olist_state_regional_analytics"
        initialSortKey="revenue"
        pageSize={15}
        columns={[
          { key: 'state', label: 'State' },
          { key: 'region', label: 'Region' },
          { key: 'orders', label: 'Orders', align: 'right', render: (r) => formatNumber(Number(r.orders)) },
          { key: 'seller_count', label: 'Sellers', align: 'right', render: (r) => formatNumber(Number(r.seller_count)) },
          { key: 'revenue', label: 'Revenue (GMV)', align: 'right', render: (r) => formatBRL(Number(r.revenue)) },
          { key: 'avg_delivery_days', label: 'Avg Delivery (d)', align: 'right' },
          { key: 'late_pct', label: 'Late %', align: 'right', render: (r) => `${Number(r.late_pct).toFixed(2)}%` },
        ]}
      />
    </div>
  );
};

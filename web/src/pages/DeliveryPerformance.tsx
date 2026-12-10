import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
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

interface DeliveryPerformanceProps {
  overview: ComputedOverview;
  data: DashboardPayload;
}

export const DeliveryPerformance: React.FC<DeliveryPerformanceProps> = ({ overview, data }) => {
  const slowestStates = [...overview.stateSeries]
    .filter((s) => s.orders >= 30)
    .sort((a, b) => b.late_pct - a.late_pct)
    .slice(0, 12);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title="On-Time Delivery Rate"
          value={`${overview.onTimeDeliveryPct.toFixed(2)}%`}
          subtitle="Delivered <= estimated date"
          accent="teal"
        />
        <KpiCard
          title="Late Delivery Rate"
          value={`${overview.lateDeliveryPct.toFixed(2)}%`}
          subtitle="Delivered after estimated SLA"
          accent="rose"
        />
        <KpiCard
          title="Average Delivery Time"
          value={`${overview.avgDeliveryDays.toFixed(2)} days`}
          subtitle={`Avg ${data.kpis.avg_delay_days.toFixed(2)}d vs estimate`}
          accent="blue"
        />
        <KpiCard
          title="Order Cancellation Rate"
          value={`${data.kpis.cancellation_rate.toFixed(2)}%`}
          subtitle={`${formatNumber(data.kpis.canceled_orders)} canceled orders`}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Highest Late Delivery % by State (min 30 orders)
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            North/Northeast &amp; Rio de Janeiro face elevated carrier delays
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={slowestStates} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis type="category" dataKey="state" width={45} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip formatter={(val: unknown) => [`${Number(val).toFixed(2)}%`, 'Late Delivery %']} />
                <Bar dataKey="late_pct" fill="#DC2626" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Monthly Late Delivery % &amp; Canceled Orders Trend
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Notice Q1 2018 carrier strike / seasonal congestion spike in late deliveries
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overview.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="year_month" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis yAxisId="left" unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="late_pct"
                  name="Late Delivery %"
                  stroke="#DC2626"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="canceled_orders"
                  name="Canceled Orders"
                  stroke="#D97706"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <DataTable
        title="Top 30 Sellers Operational & Delivery SLA Performance"
        rows={data.top_sellers as unknown as Record<string, unknown>[]}
        exportName="olist_top_sellers_sla"
        initialSortKey="revenue"
        pageSize={10}
        columns={[
          {
            key: 'seller_id',
            label: 'Seller ID',
            render: (r) => <span className="font-mono text-[11px]">{String(r.seller_id).slice(0, 12)}…</span>,
          },
          { key: 'seller_city', label: 'City' },
          { key: 'seller_state', label: 'State' },
          { key: 'orders', label: 'Orders', align: 'right', render: (r) => formatNumber(Number(r.orders)) },
          { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => formatBRL(Number(r.revenue)) },
          {
            key: 'avg_delivery_days',
            label: 'Avg Delivery (d)',
            align: 'right',
            render: (r) => (r.avg_delivery_days !== null ? Number(r.avg_delivery_days).toFixed(2) : '—'),
          },
          {
            key: 'late_rate_pct',
            label: 'Late %',
            align: 'right',
            render: (r) => `${Number(r.late_rate_pct).toFixed(2)}%`,
          },
        ]}
      />
    </div>
  );
};

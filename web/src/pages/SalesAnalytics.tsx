import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
import { formatBRL, formatCompactBRL, formatNumber } from '../utils/exportUtils';

interface SalesAnalyticsProps {
  overview: ComputedOverview;
  data: DashboardPayload;
}

export const SalesAnalytics: React.FC<SalesAnalyticsProps> = ({ overview, data }) => {
  const freightRatio =
    overview.totalRevenue > 0
      ? ((overview.freightRevenue / overview.totalRevenue) * 100).toFixed(2)
      : '0.00';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title="Gross Revenue (GMV)"
          value={formatCompactBRL(overview.totalRevenue)}
          subtitle="Product Price + Freight"
          accent="blue"
        />
        <KpiCard
          title="Product Revenue (Net)"
          value={formatCompactBRL(overview.productRevenue)}
          subtitle="Excludes shipping fees"
          accent="navy"
        />
        <KpiCard
          title="Freight Revenue"
          value={formatCompactBRL(overview.freightRevenue)}
          subtitle={`${freightRatio}% of total GMV`}
          accent="teal"
        />
        <KpiCard
          title="Total Payment Value"
          value={formatCompactBRL(data.kpis.total_payment_value)}
          subtitle="Across 103,886 payment records"
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Cumulative YTD Revenue &amp; Product vs Freight Split
          </h2>
          <p className="mb-4 text-xs text-slate-500">Monthly revenue composition (R$)</p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overview.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="year_month" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  tickFormatter={(v) => `R$ ${(Number(v) / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip formatter={(val: unknown) => formatBRL(Number(val))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="product_revenue"
                  name="Product Revenue"
                  stackId="1"
                  stroke="#0F172A"
                  fill="#0F172A"
                  fillOpacity={0.8}
                />
                <Area
                  type="monotone"
                  dataKey="freight_revenue"
                  name="Freight Revenue"
                  stackId="1"
                  stroke="#0D9488"
                  fill="#0D9488"
                  fillOpacity={0.7}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Payment Method Volume &amp; Average Installments
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            FactPayments breakdown (Credit card averages 3.51 installments)
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.payment_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="payment_type" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis
                  tickFormatter={(v) => `R$ ${(Number(v) / 1000000).toFixed(1)}M`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip
                  formatter={(val: unknown, name: string) =>
                    name === 'Total Value' ? formatBRL(Number(val)) : formatNumber(Number(val))
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="total_value" name="Total Value" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <DataTable
        title="Monthly Revenue, MoM Growth & Running YTD Table"
        rows={overview.monthlySeries as unknown as Record<string, unknown>[]}
        exportName="olist_monthly_sales_analytics"
        initialSortKey="year_month"
        pageSize={12}
        columns={[
          { key: 'year_month', label: 'Year-Month' },
          { key: 'orders', label: 'Orders', align: 'right', render: (r) => formatNumber(Number(r.orders)) },
          { key: 'quantity', label: 'Units', align: 'right', render: (r) => formatNumber(Number(r.quantity)) },
          { key: 'revenue', label: 'Revenue (GMV)', align: 'right', render: (r) => formatBRL(Number(r.revenue)) },
          { key: 'aov', label: 'AOV', align: 'right', render: (r) => formatBRL(Number(r.aov)) },
          {
            key: 'mom_growth_pct',
            label: 'MoM %',
            align: 'right',
            render: (r) =>
              r.mom_growth_pct === null ? (
                <span className="text-slate-400">—</span>
              ) : (
                <span
                  className={
                    Number(r.mom_growth_pct) >= 0 ? 'text-teal-700' : 'text-rose-600'
                  }
                >
                  {Number(r.mom_growth_pct) >= 0 ? '+' : ''}
                  {Number(r.mom_growth_pct).toFixed(2)}%
                </span>
              ),
          },
          { key: 'ytd_revenue', label: 'YTD Revenue', align: 'right', render: (r) => formatBRL(Number(r.ytd_revenue)) },
        ]}
      />
    </div>
  );
};

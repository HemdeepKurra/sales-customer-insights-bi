import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Download } from 'lucide-react';
import { KpiCard } from '../components/KpiCard';
import { DataTable } from '../components/DataTable';
import type { ComputedOverview } from '../utils/aggregations';
import type { DashboardPayload } from '../types/dashboard';
import {
  exportRowsToCSV,
  exportRowsToExcel,
  formatBRL,
  formatCompactBRL,
  formatNumber,
} from '../utils/exportUtils';

const NAVY_PALETTE = ['#0F172A', '#2563EB', '#0D9488', '#D97706', '#64748B', '#DC2626'];

interface ExecutiveOverviewProps {
  overview: ComputedOverview;
  data: DashboardPayload;
}

export const ExecutiveOverview: React.FC<ExecutiveOverviewProps> = ({ overview, data }) => {
  const topCategories = overview.categorySeries.slice(0, 10);
  const topStates = overview.stateSeries.slice(0, 10);
  const top10Products = data.top_products.slice(0, 10);

  const exportSummaryRows = [
    {
      Metric: 'Total Revenue (GMV)',
      Value: overview.totalRevenue,
      Formatted: formatBRL(overview.totalRevenue),
    },
    { Metric: 'Total Orders (With Items)', Value: overview.totalOrders, Formatted: formatNumber(overview.totalOrders) },
    { Metric: 'Total Placed Orders', Value: overview.totalPlacedOrders, Formatted: formatNumber(overview.totalPlacedOrders) },
    { Metric: 'Total Customers', Value: overview.totalCustomers, Formatted: formatNumber(overview.totalCustomers) },
    { Metric: 'Average Order Value', Value: overview.avgOrderValue, Formatted: formatBRL(overview.avgOrderValue) },
    { Metric: 'Total Products Sold', Value: overview.totalQuantity, Formatted: formatNumber(overview.totalQuantity) },
    { Metric: 'Average Review Score', Value: overview.avgReviewScore, Formatted: `${overview.avgReviewScore.toFixed(2)} / 5.0` },
    { Metric: 'Repeat Customer Rate (%)', Value: overview.repeatCustomerRate, Formatted: `${overview.repeatCustomerRate.toFixed(2)}%` },
    { Metric: 'On-Time Delivery Rate (%)', Value: overview.onTimeDeliveryPct, Formatted: `${overview.onTimeDeliveryPct.toFixed(2)}%` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-500">
          {overview.isFiltered ? (
            <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
              Filtered Slice Active
            </span>
          ) : (
            <span>Full Dataset View (Sept 2016 – Oct 2018)</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => exportRowsToCSV(exportSummaryRows, 'olist_executive_kpis')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export KPIs CSV
          </button>
          <button
            onClick={() =>
              exportRowsToExcel(exportSummaryRows, 'olist_executive_kpis', 'ExecutiveKPIs')
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export KPIs Excel
          </button>
        </div>
      </div>

      {/* 8 Executive KPI Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title="Total Revenue (GMV)"
          value={formatCompactBRL(overview.totalRevenue)}
          subtitle={formatBRL(overview.totalRevenue)}
          accent="blue"
        />
        <KpiCard
          title="Total Orders"
          value={formatNumber(overview.totalOrders)}
          subtitle={`${formatNumber(overview.totalPlacedOrders)} placed orders`}
          accent="navy"
        />
        <KpiCard
          title="Total Customers"
          value={formatNumber(overview.totalCustomers)}
          subtitle="Unique customer_unique_id"
          accent="teal"
        />
        <KpiCard
          title="Average Order Value"
          value={formatBRL(overview.avgOrderValue)}
          subtitle="Revenue / Orders with items"
          accent="blue"
        />
        <KpiCard
          title="Total Products Sold"
          value={formatNumber(overview.totalQuantity)}
          subtitle="Line-item units"
          accent="navy"
        />
        <KpiCard
          title="Average Review Score"
          value={`${overview.avgReviewScore.toFixed(2)} / 5.0`}
          subtitle={`${overview.negativeReviewPct.toFixed(2)}% negative (1–2★)`}
          accent="amber"
        />
        <KpiCard
          title="Repeat Customer Rate"
          value={`${overview.repeatCustomerRate.toFixed(2)}%`}
          subtitle="2+ orders in 2016–2018"
          accent="teal"
        />
        <KpiCard
          title="Latest MoM Growth"
          value={
            overview.latestMomGrowthPct !== null
              ? `${overview.latestMomGrowthPct >= 0 ? '+' : ''}${overview.latestMomGrowthPct.toFixed(1)}%`
              : 'N/A'
          }
          subtitle="Full-month run-rate change"
          accent={
            overview.latestMomGrowthPct !== null && overview.latestMomGrowthPct < 0
              ? 'rose'
              : 'teal'
          }
        />
      </div>

      {/* Monthly Revenue & Order Volume */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Monthly Revenue &amp; Order Volume Trend
            </h2>
            <p className="text-xs text-slate-500">
              GMV (R$) and Order Count by purchase month (note partial boundary months 2016-09..12 &amp; 2018-09..10)
            </p>
          </div>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={overview.monthlySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="year_month" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis
                yAxisId="left"
                tickFormatter={(v) => `R$ ${(Number(v) / 1000).toFixed(0)}k`}
                tick={{ fontSize: 11, fill: '#475569' }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: '#475569' }}
              />
              <Tooltip
                formatter={(val: unknown, name: string) =>
                  name === 'Revenue (GMV)'
                    ? [formatBRL(Number(val)), name]
                    : [formatNumber(Number(val)), name]
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                yAxisId="right"
                dataKey="orders"
                name="Orders"
                fill="#CBD5E1"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="revenue"
                name="Revenue (GMV)"
                stroke="#2563EB"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sales by Category + Revenue by State */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Top 10 Product Categories by Revenue
          </h2>
          <p className="mb-4 text-xs text-slate-500">Gross Merchandise Value (R$)</p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCategories} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `R$ ${(Number(v) / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={130}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip formatter={(val: unknown) => [formatBRL(Number(val)), 'Revenue']} />
                <Bar dataKey="revenue" fill="#0F172A" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Top 10 States by Revenue
          </h2>
          <p className="mb-4 text-xs text-slate-500">Customer State concentration (SP, RJ, MG lead)</p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topStates}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="state" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis
                  tickFormatter={(v) => `R$ ${(Number(v) / 1000000).toFixed(1)}M`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip formatter={(val: unknown) => [formatBRL(Number(val)), 'Revenue']} />
                <Bar dataKey="revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Payment Method + Order Status + Top 10 Products */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Payment Method Distribution
          </h2>
          <p className="mb-4 text-xs text-slate-500">Share of GMV across payment types</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overview.paymentSeries}
                  dataKey="revenue"
                  nameKey="payment_type"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={2}
                >
                  {overview.paymentSeries.map((_, idx) => (
                    <Cell key={idx} fill={NAVY_PALETTE[idx % NAVY_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: unknown) => [formatBRL(Number(val)), 'Revenue']} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Order Status Distribution
          </h2>
          <p className="mb-4 text-xs text-slate-500">Placed orders by fulfillment lifecycle status</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.statusSeries} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  type="category"
                  dataKey="order_status"
                  width={95}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip formatter={(val: unknown) => [formatNumber(Number(val)), 'Orders']} />
                <Bar dataKey="orders" fill="#0D9488" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <DataTable
        title="Top 10 Products by Gross Revenue"
        rows={top10Products as unknown as Record<string, unknown>[]}
        exportName="olist_top_10_products"
        initialSortKey="revenue"
        pageSize={10}
        columns={[
          {
            key: 'product_id',
            label: 'Product ID',
            render: (r) => (
              <span className="font-mono text-[11px]">{String(r.product_id).slice(0, 14)}…</span>
            ),
          },
          { key: 'product_category_label', label: 'Category' },
          { key: 'units_sold', label: 'Units Sold', align: 'right' },
          { key: 'orders', label: 'Orders', align: 'right' },
          {
            key: 'avg_price',
            label: 'Avg Price',
            align: 'right',
            render: (r) => formatBRL(Number(r.avg_price)),
          },
          {
            key: 'revenue',
            label: 'Total Revenue',
            align: 'right',
            render: (r) => formatBRL(Number(r.revenue)),
          },
        ]}
      />
    </div>
  );
};

import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import { DataTable } from '../components/DataTable';
import type { ComputedOverview } from '../utils/aggregations';
import type { DashboardPayload } from '../types/dashboard';
import { formatBRL, formatNumber } from '../utils/exportUtils';

interface ProductAnalyticsProps {
  overview: ComputedOverview;
  data: DashboardPayload;
}

export const ProductAnalytics: React.FC<ProductAnalyticsProps> = ({ overview, data }) => {
  const [showLowest, setShowLowest] = useState(false);

  const sourceCats = overview.isFiltered
    ? overview.categorySeries.map((c) => ({
        product_category_label: c.category,
        units_sold: c.quantity,
        orders: c.orders,
        revenue: c.revenue,
        revenue_share_pct: c.share_pct,
      }))
    : data.categories;

  const displayedCats = showLowest
    ? [...sourceCats].sort((a, b) => a.revenue - b.revenue).slice(0, 12)
    : sourceCats.slice(0, 12);

  const topCat = sourceCats[0];
  const avgSellingPrice =
    overview.totalQuantity > 0 ? overview.productRevenue / overview.totalQuantity : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title="Product Categories"
          value={String(sourceCats.length)}
          subtitle={overview.isFiltered ? 'Active in filtered slice' : '73 translated + uncategorized'}
          accent="navy"
        />
        <KpiCard
          title="Top Category Share"
          value={`${topCat?.revenue_share_pct ?? 0}%`}
          subtitle={topCat?.product_category_label}
          accent="blue"
        />
        <KpiCard
          title="Average Selling Price"
          value={formatBRL(avgSellingPrice)}
          subtitle="Product price per unit sold"
          accent="teal"
        />
        <KpiCard
          title="Total Units Sold"
          value={formatNumber(overview.totalQuantity)}
          subtitle="Across 32,951 catalog SKUs"
          accent="amber"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {showLowest
                ? 'Lowest-Performing 12 Categories by Revenue'
                : 'Top 12 Product Categories by Revenue'}
            </h2>
            <p className="text-xs text-slate-500">
              Toggle between top revenue drivers and long-tail underperformers
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              onClick={() => setShowLowest(false)}
              className={`rounded-md px-3 py-1 font-medium ${
                !showLowest ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              Top 12
            </button>
            <button
              onClick={() => setShowLowest(true)}
              className={`rounded-md px-3 py-1 font-medium ${
                showLowest ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              Lowest 12
            </button>
          </div>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={displayedCats} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                type="number"
                tickFormatter={(v) => formatBRL(Number(v))}
                tick={{ fontSize: 10, fill: '#475569' }}
              />
              <YAxis
                type="category"
                dataKey="product_category_label"
                width={150}
                tick={{ fontSize: 11, fill: '#334155' }}
              />
              <Tooltip formatter={(val: unknown) => [formatBRL(Number(val)), 'Revenue']} />
              <Bar
                dataKey="revenue"
                fill={showLowest ? '#D97706' : '#2563EB'}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <DataTable
        title="All Product Categories Performance & Satisfaction Matrix"
        rows={data.categories as unknown as Record<string, unknown>[]}
        exportName="olist_category_performance"
        initialSortKey="revenue"
        pageSize={12}
        columns={[
          { key: 'product_category_label', label: 'Category' },
          {
            key: 'units_sold',
            label: 'Units Sold',
            align: 'right',
            render: (r) => formatNumber(Number(r.units_sold)),
          },
          {
            key: 'revenue',
            label: 'Revenue (GMV)',
            align: 'right',
            render: (r) => formatBRL(Number(r.revenue)),
          },
          {
            key: 'revenue_share_pct',
            label: 'Share %',
            align: 'right',
            render: (r) => `${Number(r.revenue_share_pct).toFixed(2)}%`,
          },
          {
            key: 'avg_price',
            label: 'Avg Price',
            align: 'right',
            render: (r) => formatBRL(Number(r.avg_price)),
          },
          {
            key: 'avg_review_score',
            label: 'Avg Score',
            align: 'right',
            render: (r) =>
              r.avg_review_score !== null ? Number(r.avg_review_score).toFixed(2) : '—',
          },
        ]}
      />

      <DataTable
        title="Top 50 Best-Selling Products"
        rows={data.top_products as unknown as Record<string, unknown>[]}
        exportName="olist_top_50_products"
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

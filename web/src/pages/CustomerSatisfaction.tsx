import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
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
import { formatNumber } from '../utils/exportUtils';

interface CustomerSatisfactionProps {
  overview: ComputedOverview;
  data: DashboardPayload;
}

export const CustomerSatisfaction: React.FC<CustomerSatisfactionProps> = ({ overview, data }) => {
  const fiveStar = data.review_distribution.find((r) => r.review_score === 5)?.share_pct ?? 0;
  const totalReviews = data.review_distribution.reduce((a, b) => a + b.count, 0);

  const orderedDelayBuckets = [...data.delay_vs_review].sort((a, b) => {
    const order = [
      'Early (>7d early)',
      'On-Time (0-7d early)',
      'Slightly Late (1-7d)',
      'Severely Late (>7d)',
    ];
    return order.indexOf(a.delay_bucket) - order.indexOf(b.delay_bucket);
  });

  const sortedByScore = [...data.categories]
    .filter((c) => (c.review_count ?? 0) >= 20 && c.avg_review_score !== null)
    .sort((a, b) => (a.avg_review_score ?? 0) - (b.avg_review_score ?? 0));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title="Average Review Score"
          value={`${overview.avgReviewScore.toFixed(2)} / 5.0`}
          subtitle={overview.isFiltered ? 'Filtered slice order reviews' : 'Across 99,224 order reviews'}
          accent="blue"
        />
        <KpiCard
          title="5-Star Share"
          value={`${fiveStar.toFixed(2)}%`}
          subtitle="Overall 5-star review share"
          accent="teal"
        />
        <KpiCard
          title="Negative Review % (1–2★)"
          value={`${overview.negativeReviewPct.toFixed(2)}%`}
          subtitle={overview.isFiltered ? 'Filtered slice 1–2★ share' : '14,575 dissatisfied reviews'}
          accent="rose"
        />
        <KpiCard
          title="Total Reviews Analyzed"
          value={formatNumber(totalReviews)}
          subtitle="Composite (review_id, order_id)"
          accent="navy"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Delivery Delay vs Review Score Impact
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Severely late orders (&gt;7d) average 1.70 stars with 79.2% negative reviews
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={orderedDelayBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="delay_bucket" tick={{ fontSize: 10, fill: '#334155' }} />
                <YAxis yAxisId="left" domain={[0, 5]} tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis yAxisId="right" orientation="right" unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  yAxisId="right"
                  dataKey="negative_review_pct"
                  name="Negative Review %"
                  fill="#DC2626"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="avg_review_score"
                  name="Avg Review Score"
                  stroke="#0F172A"
                  strokeWidth={2.5}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Review Score Distribution (1–5 Stars)
          </h2>
          <p className="mb-4 text-xs text-slate-500">Bimodal pattern: 5-star majority vs 1-star dissatisfaction tail</p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.review_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="review_score" tickFormatter={(v) => `${v} ★`} tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(val: unknown) => [formatNumber(Number(val)), 'Reviews']} />
                <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-1 text-sm font-semibold text-slate-900">
          Monthly Review Score &amp; Negative Review % Trend
        </h2>
        <p className="mb-4 text-xs text-slate-500">Tracks sentiment stability across 2016–2018</p>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.review_monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="year_month" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis yAxisId="left" domain={[1, 5]} tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis yAxisId="right" orientation="right" unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="right" dataKey="negative_review_pct" name="Negative %" fill="#FCA5A5" />
              <Line yAxisId="left" type="monotone" dataKey="avg_review_score" name="Avg Score" stroke="#0F172A" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <DataTable
        title="Category Satisfaction Analysis (min 20 reviews)"
        rows={sortedByScore as unknown as Record<string, unknown>[]}
        exportName="olist_category_satisfaction"
        initialSortKey="avg_review_score"
        pageSize={12}
        columns={[
          { key: 'product_category_label', label: 'Category' },
          { key: 'review_count', label: 'Reviews', align: 'right', render: (r) => formatNumber(Number(r.review_count)) },
          {
            key: 'avg_review_score',
            label: 'Avg Score',
            align: 'right',
            render: (r) => Number(r.avg_review_score).toFixed(2),
          },
          {
            key: 'negative_review_pct',
            label: 'Negative % (1–2★)',
            align: 'right',
            render: (r) => `${Number(r.negative_review_pct).toFixed(2)}%`,
          },
          { key: 'units_sold', label: 'Units Sold', align: 'right', render: (r) => formatNumber(Number(r.units_sold)) },
        ]}
      />
    </div>
  );
};

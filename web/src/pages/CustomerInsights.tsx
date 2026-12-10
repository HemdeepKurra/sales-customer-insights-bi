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
import type { DashboardPayload } from '../types/dashboard';
import { formatBRL, formatNumber } from '../utils/exportUtils';

interface CustomerInsightsProps {
  data: DashboardPayload;
}

const RFM_RECOMMENDATIONS: Record<string, string> = {
  Champions: 'Early access to new launches, VIP concierge support, referral incentives',
  'Loyal Customers': 'Cross-category loyalty points and tiered free-shipping perks',
  'Potential Loyalists': '30-day second-order activation voucher & personalized bundles',
  'New Customers': 'Onboarding drip sequence and post-delivery replenishment reminder',
  'At Risk': 'Targeted win-back discount campaigns before 12-month churn threshold',
  'Lost Customers': 'Low-cost seasonal reactivation email / high-margin clearance promos',
};

export const CustomerInsights: React.FC<CustomerInsightsProps> = ({ data }) => {
  const oneTime = data.kpis.total_customers - data.kpis.repeat_customers;
  const clvProxy = data.kpis.total_revenue / data.kpis.total_customers;

  // Build compact Cohort Retention matrix for top cohorts (2017-01 to 2018-06, indexes 0..6)
  const cohortMonths = Array.from(
    new Set(data.cohort_retention.map((c) => c.cohort_month)),
  )
    .filter((m) => m >= '2017-01' && m <= '2018-06')
    .sort();
  const cohortLookup = new Map<string, number>();
  const cohortSizeLookup = new Map<string, number>();
  for (const row of data.cohort_retention) {
    cohortLookup.set(`${row.cohort_month}|${row.cohort_index}`, row.retention_rate_pct);
    if (row.cohort_index === 0) cohortSizeLookup.set(row.cohort_month, row.cohort_size);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title="Total Unique Customers"
          value={formatNumber(data.kpis.total_customers)}
          subtitle="Distinct customer_unique_id"
          accent="navy"
        />
        <KpiCard
          title="New / One-Time Buyers"
          value={formatNumber(oneTime)}
          subtitle={`${(100 - data.kpis.repeat_customer_rate).toFixed(2)}% single-order`}
          accent="blue"
        />
        <KpiCard
          title="Repeat Customers (2+)"
          value={formatNumber(data.kpis.repeat_customers)}
          subtitle={`${data.kpis.repeat_customer_rate.toFixed(2)}% repeat rate`}
          accent="teal"
        />
        <KpiCard
          title="CLV Proxy (2016–2018)"
          value={formatBRL(clvProxy)}
          subtitle="Observed historical spend / customer"
          accent="amber"
        />
      </div>

      {/* RFM Segment Distribution + Frequency Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            RFM Customer Segmentation (Revenue &amp; Headcount)
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Evaluated across 96,096 unique customers (ref date: 2018-10-18)
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.rfm_summary} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `R$ ${(Number(v) / 1000000).toFixed(1)}M`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <YAxis
                  type="category"
                  dataKey="rfm_segment"
                  width={120}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip formatter={(val: unknown) => formatBRL(Number(val))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="total_revenue" name="Total Revenue" fill="#0F172A" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Customer Purchase Frequency Distribution
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            96.88% placed 1 order within the 2016–2018 observation window
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.frequency_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="order_bucket" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(val: unknown) => [formatNumber(Number(val)), 'Customers']} />
                <Bar dataKey="customer_count" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* RFM Segment Table with Retention Action Playbook */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          RFM Segments &amp; Retention Recommendations
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Segment</th>
                <th className="px-3 py-2.5 text-right">Customers</th>
                <th className="px-3 py-2.5 text-right">Cust %</th>
                <th className="px-3 py-2.5 text-right">Avg Recency (d)</th>
                <th className="px-3 py-2.5 text-right">Avg Spend</th>
                <th className="px-3 py-2.5 text-right">Revenue Share</th>
                <th className="px-3 py-2.5">Recommended Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rfm_summary.map((s) => (
                <tr key={s.rfm_segment} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{s.rfm_segment}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{formatNumber(s.customer_count)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{s.customer_share_pct}%</td>
                  <td className="px-3 py-2.5 text-right font-mono">{s.avg_recency_days}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{formatBRL(s.avg_monetary)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{s.revenue_share_pct}%</td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {RFM_RECOMMENDATIONS[s.rfm_segment] ?? ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cohort Retention Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-1 text-sm font-semibold text-slate-900">
          Monthly Customer Cohort Retention Matrix (%)
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          Percentage of cohort buyers returning in Month +1 through Month +6
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-center text-[11px]">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-2.5 py-2 text-left">Cohort</th>
                <th className="px-2.5 py-2 text-right">Size</th>
                {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                  <th key={idx} className="px-2.5 py-2">
                    M+{idx}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cohortMonths.map((cm) => (
                <tr key={cm}>
                  <td className="px-2.5 py-1.5 text-left font-mono font-medium text-slate-800">
                    {cm}
                  </td>
                  <td className="px-2.5 py-1.5 text-right font-mono text-slate-600">
                    {formatNumber(cohortSizeLookup.get(cm) ?? 0)}
                  </td>
                  {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
                    const val = cohortLookup.get(`${cm}|${idx}`);
                    const bg =
                      idx === 0
                        ? 'bg-slate-900 text-white'
                        : val && val >= 0.5
                          ? 'bg-blue-100 text-blue-900 font-semibold'
                          : val && val > 0
                            ? 'bg-blue-50 text-blue-800'
                            : 'text-slate-300';
                    return (
                      <td key={idx} className={`px-2.5 py-1.5 font-mono ${bg}`}>
                        {val !== undefined ? `${val.toFixed(2)}%` : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DataTable
        title="Top 50 High-Value Customers (RFM)"
        rows={data.top_customers as unknown as Record<string, unknown>[]}
        exportName="olist_top_50_customers_rfm"
        initialSortKey="monetary_value"
        pageSize={10}
        columns={[
          {
            key: 'customer_unique_id',
            label: 'Customer Unique ID',
            render: (r) => (
              <span className="font-mono text-[11px]">
                {String(r.customer_unique_id).slice(0, 14)}…
              </span>
            ),
          },
          { key: 'customer_state', label: 'State' },
          { key: 'rfm_segment', label: 'Segment' },
          { key: 'frequency_orders', label: 'Orders', align: 'right' },
          { key: 'recency_days', label: 'Recency (d)', align: 'right' },
          {
            key: 'monetary_value',
            label: 'Total Spend',
            align: 'right',
            render: (r) => formatBRL(Number(r.monetary_value)),
          },
        ]}
      />
    </div>
  );
};

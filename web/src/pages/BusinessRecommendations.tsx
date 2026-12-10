import React from 'react';
import { AlertCircle, CheckCircle2, TrendingUp } from 'lucide-react';

interface InsightItem {
  id: number;
  title: string;
  problem: string;
  evidence: string;
  kpi: string;
  explanation: string;
  action: string;
}

const INSIGHTS: InsightItem[] = [
  {
    id: 1,
    title: 'Severe Customer Retention Deficit (96.88% Single-Order Buyers)',
    problem: 'Marketplace growth depends almost entirely on costly new-customer acquisition.',
    evidence: 'Only 2,997 of 96,096 unique customers (3.12%) placed 2+ orders during Sept 2016 – Oct 2018.',
    kpi: 'Repeat Customer Rate (3.12%) & Cohort Retention Matrix',
    explanation: 'Durable categories (watches, furniture, electronics) naturally have longer purchase cycles, combined with limited cross-seller loyalty incentives.',
    action: 'Launch an automated 14-to-30 day post-delivery second-order incentive (free freight threshold or cross-category coupon).',
  },
  {
    id: 2,
    title: 'Potential Loyalists Represent R$ 4.50M (28.41%) of Revenue',
    problem: 'High-value recent first-time buyers are churning before making a second purchase.',
    evidence: '14,876 Potential Loyalists average R$ 302.56 spend (28.41% of GMV), while 37,211 At Risk buyers hold R$ 5.83M.',
    kpi: 'RFM Segment Revenue Share & Customer Count',
    explanation: 'High-ticket buyers show strong initial intent but lack structured onboarding or replenishment triggers after delivery.',
    action: 'Deploy VIP early-access alerts to Potential Loyalists and targeted win-back vouchers to high-monetary At Risk cohorts.',
  },
  {
    id: 3,
    title: 'Severely Late Deliveries Correlate with 79.2% Negative Reviews',
    problem: 'A small 8.11% late-delivery tail generates a disproportionate share of 1-star complaints.',
    evidence: 'Early deliveries (>7d early) average 4.31 stars (9.0% negative), whereas >7d late deliveries drop to 1.70 stars (79.2% negative).',
    kpi: 'Delivery Delay Bucket vs Average Review Score',
    explanation: 'Missing estimated SLAs erodes trust rapidly; concurrent stock/carrier issues may also contribute (association, not sole causation).',
    action: 'Trigger proactive delay alerts at carrier handoff >48h and auto-issue apology freight credits prior to SLA breach.',
  },
  {
    id: 4,
    title: 'Extreme Seller Concentration in SP Hurts RJ & Northeast SLAs',
    problem: 'Long-haul cross-state shipping inflates delivery times and late rates outside São Paulo.',
    evidence: 'SP holds 59.7% of sellers (1,849/3,095) and 5.89% late rate; RJ (13.44% of GMV) suffers 13.47% late, and AL reaches 23.93% late.',
    kpi: 'Seller vs Customer Density & Late Delivery % by State',
    explanation: 'Reliance on SP-originated linehaul creates multi-carrier bottlenecks in RJ and coastal Northeast states.',
    action: 'Onboard regional sellers and establish fulfillment cross-docking hubs in RJ, MG, BA, and PE.',
  },
  {
    id: 5,
    title: 'Bed Bath Table Drives High Volume but Elevated Dissatisfaction',
    problem: 'One of the top 3 revenue categories has below-average customer satisfaction.',
    evidence: 'Bed Bath Table generated R$ 1.24M across 11,115 units (3.97 avg score, 16.83% negative vs 12.67% for Health Beauty).',
    kpi: 'Category Revenue vs Average Review Score Matrix',
    explanation: 'High multi-item order rates and lower ASP (R$ 93.30) increase split-shipment or sizing/description mismatch risks.',
    action: 'Audit top Bed Bath Table sellers for standardized sizing charts, photo accuracy, and bundle packaging.',
  },
  {
    id: 6,
    title: 'Credit Card Installments Power 78.34% of Payment Volume',
    problem: 'Upfront payment methods carry higher friction for mid-to-high ticket baskets.',
    evidence: 'Credit cards process R$ 12.54M (78.34% share) at an average of 3.51 installments; Boleto represents 17.92%.',
    kpi: 'Payment Method Distribution & Average Installments',
    explanation: 'Brazilian e-commerce shoppers rely on interest-free parcelamento for purchases exceeding R$ 100.',
    action: 'Feature 3x–6x installment badges prominently on R$ 150+ SKUs and send automated 24h Boleto payment reminders.',
  },
];

export const BusinessRecommendations: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <div className="font-semibold">Historical Observation Window &amp; Causal Caveat</div>
          <p className="mt-1 text-amber-900">
            Insights reflect historical transactions from <strong>September 2016 – October 2018</strong>. Observed relationships (such as late deliveries and review drops) indicate strong correlation; causal impact should be validated through A/B tests and operational pilots.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {INSIGHTS.map((ins) => (
          <div
            key={ins.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-600">
                <TrendingUp className="h-4 w-4" />
                <span>INSIGHT #{ins.id}</span>
              </div>
              <h3 className="mt-1.5 text-base font-semibold text-slate-900">{ins.title}</h3>

              <dl className="mt-4 space-y-2.5 text-xs">
                <div>
                  <dt className="font-semibold text-slate-700">1. Business Problem</dt>
                  <dd className="text-slate-600">{ins.problem}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-700">2. Actual Supporting Data</dt>
                  <dd className="rounded-md bg-slate-50 p-2 font-medium text-slate-800">
                    {ins.evidence}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-700">3. KPI / Visualization</dt>
                  <dd className="text-slate-600">{ins.kpi}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-700">4. Possible Explanation</dt>
                  <dd className="text-slate-600">{ins.explanation}</dd>
                </div>
              </dl>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-950">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
              <div>
                <span className="font-semibold">5. Recommended Action: </span>
                <span>{ins.action}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

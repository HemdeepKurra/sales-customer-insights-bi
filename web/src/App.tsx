import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
import { Layout } from './components/Layout';
import { FilterBar } from './components/FilterBar';
import { ExecutiveOverview } from './pages/ExecutiveOverview';
import { SalesAnalytics } from './pages/SalesAnalytics';
import { CustomerInsights } from './pages/CustomerInsights';
import { ProductAnalytics } from './pages/ProductAnalytics';
import { RegionalAnalytics } from './pages/RegionalAnalytics';
import { DeliveryPerformance } from './pages/DeliveryPerformance';
import { CustomerSatisfaction } from './pages/CustomerSatisfaction';
import { DataQualityPage } from './pages/DataQualityPage';
import { BusinessRecommendations } from './pages/BusinessRecommendations';
import { computeFilteredOverview } from './utils/aggregations';
import type { DashboardPayload, FilterState, PageId } from './types/dashboard';

export function App() {
  const [activePage, setActivePage] = useState<PageId>('executive');
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>({
    year: 'ALL',
    startMonth: '2016-09',
    endMonth: '2018-10',
    category: 'ALL',
    state: 'ALL',
    status: 'ALL',
    paymentType: 'ALL',
  });

  useEffect(() => {
    let active = true;
    fetch(`${import.meta.env.BASE_URL}data/dashboard_data.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading dashboard dataset`);
        return res.json() as Promise<DashboardPayload>;
      })
      .then((rawPayload) => {
        if (!active) return;
        let payload = rawPayload;
        if (rawPayload.dicts && rawPayload.sales_packed && rawPayload.order_packed) {
          const d = rawPayload.dicts;
          payload = {
            ...rawPayload,
            sales_cube: rawPayload.sales_packed.map((r) => ({
              year_month: d.year_months[r[0]],
              year: r[1],
              customer_state: d.states[r[2]],
              customer_region: d.regions[r[3]],
              order_status: d.statuses[r[4]],
              product_category_label: d.categories[r[5]],
              payment_type: d.payment_types[r[6]],
              revenue: r[7],
              price_sum: r[8],
              freight_sum: r[9],
              quantity: r[10],
              orders: r[11],
              customers: r[12],
              delivery_days_sum: 0,
              delivery_days_cnt: 0,
              late_items: 0,
            })),
            order_cube: rawPayload.order_packed.map((r) => ({
              year_month: d.year_months[r[0]],
              year: r[1],
              customer_state: d.states[r[2]],
              customer_region: d.regions[r[3]],
              order_status: d.statuses[r[4]],
              payment_type: d.payment_types[r[5]],
              placed_orders: r[6],
              unique_customers: r[7],
              repeat_orders: r[8],
              delivered_orders: r[9],
              delivery_days_sum: r[10],
              est_days_sum: 0,
              delay_days_sum: r[11],
              late_orders: r[12],
              review_score_sum: r[13],
              reviewed_orders: r[14],
              negative_reviews: r[15],
            })),
          };
        }
        setData(payload);
        const months = payload.filter_options.year_months;
        if (months.length > 0) {
          setFilters((f) => ({
            ...f,
            startMonth: months[0],
            endMonth: months[months.length - 1],
          }));
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load analytical dataset.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const resetFilters = () => {
    if (!data) return;
    const months = data.filter_options.year_months;
    setFilters({
      year: 'ALL',
      startMonth: months[0] ?? '2016-09',
      endMonth: months[months.length - 1] ?? '2018-10',
      category: 'ALL',
      state: 'ALL',
      status: 'ALL',
      paymentType: 'ALL',
    });
  };

  const overview = useMemo(() => {
    if (!data) return null;
    return computeFilteredOverview(data, filters);
  }, [data, filters]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-slate-700">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <p className="mt-3 text-sm font-medium">Loading cleaned Olist BI Star Schema metrics...</p>
      </div>
    );
  }

  if (error || !data || !overview) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <AlertTriangle className="h-10 w-10 text-rose-600" />
        <h2 className="mt-3 text-base font-semibold text-slate-900">Unable to Load Dashboard Data</h2>
        <p className="mt-1 text-xs text-slate-600">{error ?? 'Dataset unavailable'}</p>
      </div>
    );
  }

  const showSlicers = [
    'executive',
    'sales',
    'products',
    'regional',
    'delivery',
    'satisfaction',
  ].includes(activePage);
  const isEmptySlice = showSlicers && overview.totalQuantity === 0 && overview.totalPlacedOrders === 0;

  return (
    <Layout
      activePage={activePage}
      onSelectPage={setActivePage}
      timeframe={data.metadata.timeframe}
    >
      {showSlicers && (
        <FilterBar
          filters={filters}
          options={data.filter_options}
          onChange={setFilters}
          onReset={resetFilters}
        />
      )}

      {isEmptySlice ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <AlertTriangle className="h-8 w-8 text-amber-500" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900">
            No transactions match the selected slicer combination
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Try widening your date range or resetting one or more dimension filters.
          </p>
          <button
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          {activePage === 'executive' && <ExecutiveOverview overview={overview} data={data} />}
          {activePage === 'sales' && <SalesAnalytics overview={overview} data={data} />}
          {activePage === 'customers' && <CustomerInsights data={data} />}
          {activePage === 'products' && <ProductAnalytics overview={overview} data={data} />}
          {activePage === 'regional' && <RegionalAnalytics overview={overview} data={data} />}
          {activePage === 'delivery' && <DeliveryPerformance overview={overview} data={data} />}
          {activePage === 'satisfaction' && <CustomerSatisfaction overview={overview} data={data} />}
          {activePage === 'quality' && <DataQualityPage data={data} />}
          {activePage === 'recommendations' && <BusinessRecommendations />}
        </>
      )}
    </Layout>
  );
}

export default App;

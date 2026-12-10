import type { DashboardPayload, FilterState, OrderCubeRow, SalesCubeRow } from '../types/dashboard';

export interface ComputedOverview {
  isFiltered: boolean;
  totalRevenue: number;
  productRevenue: number;
  freightRevenue: number;
  totalOrders: number;
  totalPlacedOrders: number;
  totalCustomers: number;
  totalQuantity: number;
  avgOrderValue: number;
  avgReviewScore: number;
  negativeReviewPct: number;
  repeatCustomerRate: number;
  latestMomGrowthPct: number | null;
  avgDeliveryDays: number;
  lateDeliveryPct: number;
  onTimeDeliveryPct: number;
  monthlySeries: {
    year_month: string;
    year: number;
    revenue: number;
    product_revenue: number;
    freight_revenue: number;
    orders: number;
    quantity: number;
    aov: number;
    prev_month_revenue: number | null;
    mom_growth_pct: number | null;
    ytd_revenue: number;
    canceled_orders: number;
    avg_delivery_days: number;
    late_pct: number;
  }[];
  categorySeries: {
    category: string;
    revenue: number;
    orders: number;
    quantity: number;
    share_pct: number;
  }[];
  stateSeries: {
    state: string;
    region: string;
    revenue: number;
    orders: number;
    customers: number;
    avg_delivery_days: number;
    late_pct: number;
  }[];
  paymentSeries: {
    payment_type: string;
    revenue: number;
    orders: number;
    share_pct: number;
  }[];
  statusSeries: {
    order_status: string;
    orders: number;
    revenue: number;
    share_pct: number;
  }[];
}

export function isFilterDefault(filters: FilterState, months: string[]): boolean {
  if (!months.length) return true;
  return (
    filters.year === 'ALL' &&
    filters.startMonth === months[0] &&
    filters.endMonth === months[months.length - 1] &&
    filters.category === 'ALL' &&
    filters.state === 'ALL' &&
    filters.status === 'ALL' &&
    filters.paymentType === 'ALL'
  );
}

export function computeFilteredOverview(
  data: DashboardPayload,
  filters: FilterState,
): ComputedOverview {
  const months = data.filter_options.year_months;
  const filteredFlag = !isFilterDefault(filters, months);

  const matchSales = (r: SalesCubeRow) => {
    if (filters.year !== 'ALL' && String(r.year) !== filters.year) return false;
    if (r.year_month < filters.startMonth || r.year_month > filters.endMonth) return false;
    if (filters.category !== 'ALL' && r.product_category_label !== filters.category) return false;
    if (filters.state !== 'ALL' && r.customer_state !== filters.state) return false;
    if (filters.status !== 'ALL' && r.order_status !== filters.status) return false;
    if (filters.paymentType !== 'ALL' && r.payment_type !== filters.paymentType) return false;
    return true;
  };

  const matchOrder = (r: OrderCubeRow) => {
    if (filters.year !== 'ALL' && String(r.year) !== filters.year) return false;
    if (r.year_month < filters.startMonth || r.year_month > filters.endMonth) return false;
    if (filters.state !== 'ALL' && r.customer_state !== filters.state) return false;
    if (filters.status !== 'ALL' && r.order_status !== filters.status) return false;
    if (filters.paymentType !== 'ALL' && r.payment_type !== filters.paymentType) return false;
    return true;
  };

  const salesRows = data.sales_cube.filter(matchSales);
  const orderRows = data.order_cube.filter(matchOrder);

  // Totals
  let totalRevenue = 0;
  let productRevenue = 0;
  let freightRevenue = 0;
  let totalQuantity = 0;
  let salesOrdersSum = 0;

  const monthMap = new Map<
    string,
    {
      year: number;
      revenue: number;
      product_revenue: number;
      freight_revenue: number;
      orders: number;
      quantity: number;
      canceled_orders: number;
      delivered_orders: number;
      delivery_days_sum: number;
      late_orders: number;
    }
  >();

  const catMap = new Map<string, { revenue: number; orders: number; quantity: number }>();
  const stateMap = new Map<
    string,
    {
      region: string;
      revenue: number;
      orders: number;
      customers: number;
      delivered_orders: number;
      delivery_days_sum: number;
      late_orders: number;
    }
  >();
  const payMap = new Map<string, { revenue: number; orders: number }>();
  const statusMap = new Map<string, { orders: number; revenue: number }>();

  for (const r of salesRows) {
    totalRevenue += r.revenue;
    productRevenue += r.price_sum;
    freightRevenue += r.freight_sum;
    totalQuantity += r.quantity;
    salesOrdersSum += r.orders;

    const m = monthMap.get(r.year_month) ?? {
      year: r.year,
      revenue: 0,
      product_revenue: 0,
      freight_revenue: 0,
      orders: 0,
      quantity: 0,
      canceled_orders: 0,
      delivered_orders: 0,
      delivery_days_sum: 0,
      late_orders: 0,
    };
    m.revenue += r.revenue;
    m.product_revenue += r.price_sum;
    m.freight_revenue += r.freight_sum;
    m.orders += r.orders;
    m.quantity += r.quantity;
    monthMap.set(r.year_month, m);

    const c = catMap.get(r.product_category_label) ?? { revenue: 0, orders: 0, quantity: 0 };
    c.revenue += r.revenue;
    c.orders += r.orders;
    c.quantity += r.quantity;
    catMap.set(r.product_category_label, c);

    const st = stateMap.get(r.customer_state) ?? {
      region: r.customer_region,
      revenue: 0,
      orders: 0,
      customers: 0,
      delivered_orders: 0,
      delivery_days_sum: 0,
      late_orders: 0,
    };
    st.revenue += r.revenue;
    st.orders += r.orders;
    stateMap.set(r.customer_state, st);

    const p = payMap.get(r.payment_type) ?? { revenue: 0, orders: 0 };
    p.revenue += r.revenue;
    p.orders += r.orders;
    payMap.set(r.payment_type, p);

    const os = statusMap.get(r.order_status) ?? { orders: 0, revenue: 0 };
    os.revenue += r.revenue;
    statusMap.set(r.order_status, os);
  }

  // Order-level exact metrics (placed orders, cancellations, reviews, delivery SLA)
  let placedOrders = 0;
  let uniqueCustApprox = 0;
  let repeatOrders = 0;
  let deliveredOrders = 0;
  let deliveryDaysSum = 0;
  let lateOrders = 0;
  let reviewScoreSum = 0;
  let reviewedOrders = 0;
  let negativeReviews = 0;

  for (const r of orderRows) {
    placedOrders += r.placed_orders;
    uniqueCustApprox += r.unique_customers;
    repeatOrders += r.repeat_orders;
    deliveredOrders += r.delivered_orders;
    deliveryDaysSum += r.delivery_days_sum;
    lateOrders += r.late_orders;
    reviewScoreSum += r.review_score_sum;
    reviewedOrders += r.reviewed_orders;
    negativeReviews += r.negative_reviews;

    const m = monthMap.get(r.year_month);
    if (m) {
      if (r.order_status === 'canceled') m.canceled_orders += r.placed_orders;
      m.delivered_orders += r.delivered_orders;
      m.delivery_days_sum += r.delivery_days_sum;
      m.late_orders += r.late_orders;
    }

    const st = stateMap.get(r.customer_state);
    if (st) {
      st.customers += r.unique_customers;
      st.delivered_orders += r.delivered_orders;
      st.delivery_days_sum += r.delivery_days_sum;
      st.late_orders += r.late_orders;
    }

    const os = statusMap.get(r.order_status) ?? { orders: 0, revenue: 0 };
    os.orders += r.placed_orders;
    statusMap.set(r.order_status, os);
  }

  // Sort monthly series & compute MoM growth + YTD revenue
  const sortedMonths = Array.from(monthMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  let currentYear = -1;
  let runningYtd = 0;
  let prevRev: number | null = null;

  const monthlySeries = sortedMonths.map(([ym, m]) => {
    if (m.year !== currentYear) {
      currentYear = m.year;
      runningYtd = 0;
    }
    runningYtd += m.revenue;
    const mom =
      prevRev !== null && prevRev > 0 ? ((m.revenue - prevRev) / prevRev) * 100 : null;
    const prevSnapshot = prevRev;
    prevRev = m.revenue;

    return {
      year_month: ym,
      year: m.year,
      revenue: Number(m.revenue.toFixed(2)),
      product_revenue: Number(m.product_revenue.toFixed(2)),
      freight_revenue: Number(m.freight_revenue.toFixed(2)),
      orders: m.orders,
      quantity: m.quantity,
      aov: m.orders > 0 ? Number((m.revenue / m.orders).toFixed(2)) : 0,
      prev_month_revenue: prevSnapshot !== null ? Number(prevSnapshot.toFixed(2)) : null,
      mom_growth_pct: mom !== null ? Number(mom.toFixed(2)) : null,
      ytd_revenue: Number(runningYtd.toFixed(2)),
      canceled_orders: m.canceled_orders,
      avg_delivery_days:
        m.delivered_orders > 0 ? Number((m.delivery_days_sum / m.delivered_orders).toFixed(2)) : 0,
      late_pct:
        m.delivered_orders > 0 ? Number(((m.late_orders / m.delivered_orders) * 100).toFixed(2)) : 0,
    };
  });

  // Compute latest full-month MoM (ignore sparse 2018-09 / 2018-10 when unfiltered)
  let latestMomGrowthPct: number | null = null;
  const nonSparse = monthlySeries.filter((m) => m.orders >= 100 && m.mom_growth_pct !== null);
  if (nonSparse.length > 0) {
    latestMomGrowthPct = nonSparse[nonSparse.length - 1].mom_growth_pct;
  } else if (monthlySeries.length > 0) {
    latestMomGrowthPct = monthlySeries[monthlySeries.length - 1].mom_growth_pct;
  }

  const categorySeries = Array.from(catMap.entries())
    .map(([category, c]) => ({
      category,
      revenue: Number(c.revenue.toFixed(2)),
      orders: c.orders,
      quantity: c.quantity,
      share_pct: totalRevenue > 0 ? Number(((c.revenue / totalRevenue) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const stateSeries = Array.from(stateMap.entries())
    .map(([state, s]) => ({
      state,
      region: s.region,
      revenue: Number(s.revenue.toFixed(2)),
      orders: s.orders,
      customers: s.customers,
      avg_delivery_days:
        s.delivered_orders > 0 ? Number((s.delivery_days_sum / s.delivered_orders).toFixed(2)) : 0,
      late_pct:
        s.delivered_orders > 0 ? Number(((s.late_orders / s.delivered_orders) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const paymentSeries = Array.from(payMap.entries())
    .map(([payment_type, p]) => ({
      payment_type,
      revenue: Number(p.revenue.toFixed(2)),
      orders: p.orders,
      share_pct: totalRevenue > 0 ? Number(((p.revenue / totalRevenue) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const totalStatusOrders = Array.from(statusMap.values()).reduce((acc, v) => acc + v.orders, 0);
  const statusSeries = Array.from(statusMap.entries())
    .map(([order_status, s]) => ({
      order_status,
      orders: s.orders,
      revenue: Number(s.revenue.toFixed(2)),
      share_pct: totalStatusOrders > 0 ? Number(((s.orders / totalStatusOrders) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.orders - a.orders);

  const finalOrders = filteredFlag ? salesOrdersSum : data.kpis.orders_with_items;
  const finalCustomers = filteredFlag ? uniqueCustApprox : data.kpis.total_customers;
  const finalRevenue = filteredFlag ? Number(totalRevenue.toFixed(2)) : data.kpis.total_revenue;
  const finalAvgReview = filteredFlag
    ? reviewedOrders > 0
      ? Number((reviewScoreSum / reviewedOrders).toFixed(2))
      : 0
    : Number(data.kpis.avg_review_score.toFixed(2));
  const finalNegRevPct = filteredFlag
    ? reviewedOrders > 0
      ? Number(((negativeReviews / reviewedOrders) * 100).toFixed(2))
      : 0
    : data.kpis.negative_review_pct;
  const finalRepeatRate = filteredFlag
    ? uniqueCustApprox > 0
      ? Number(((repeatOrders / uniqueCustApprox) * 100).toFixed(2))
      : 0
    : data.kpis.repeat_customer_rate;
  const finalAvgDeliv = filteredFlag
    ? deliveredOrders > 0
      ? Number((deliveryDaysSum / deliveredOrders).toFixed(2))
      : 0
    : data.kpis.avg_delivery_days;
  const finalLatePct = filteredFlag
    ? deliveredOrders > 0
      ? Number(((lateOrders / deliveredOrders) * 100).toFixed(2))
      : 0
    : data.kpis.late_delivery_rate;

  return {
    isFiltered: filteredFlag,
    totalRevenue: finalRevenue,
    productRevenue: Number(productRevenue.toFixed(2)),
    freightRevenue: Number(freightRevenue.toFixed(2)),
    totalOrders: finalOrders,
    totalPlacedOrders: filteredFlag ? placedOrders : data.kpis.total_placed_orders,
    totalCustomers: finalCustomers,
    totalQuantity: filteredFlag ? totalQuantity : data.kpis.total_quantity_sold,
    avgOrderValue: finalOrders > 0 ? Number((finalRevenue / finalOrders).toFixed(2)) : 0,
    avgReviewScore: finalAvgReview,
    negativeReviewPct: finalNegRevPct,
    repeatCustomerRate: finalRepeatRate,
    latestMomGrowthPct,
    avgDeliveryDays: finalAvgDeliv,
    lateDeliveryPct: finalLatePct,
    onTimeDeliveryPct: Number((100 - finalLatePct).toFixed(2)),
    monthlySeries,
    categorySeries,
    stateSeries,
    paymentSeries,
    statusSeries,
  };
}

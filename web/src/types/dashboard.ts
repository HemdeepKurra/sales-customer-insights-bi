export type PageId =
  | 'executive'
  | 'sales'
  | 'customers'
  | 'products'
  | 'regional'
  | 'delivery'
  | 'satisfaction'
  | 'quality'
  | 'recommendations';

export interface FilterState {
  year: string;
  startMonth: string;
  endMonth: string;
  category: string;
  state: string;
  status: string;
  paymentType: string;
}

export interface SalesCubeRow {
  year_month: string;
  year: number;
  customer_state: string;
  customer_region: string;
  order_status: string;
  product_category_label: string;
  payment_type: string;
  revenue: number;
  price_sum: number;
  freight_sum: number;
  quantity: number;
  orders: number;
  customers: number;
  delivery_days_sum: number;
  delivery_days_cnt: number;
  late_items: number;
}

export interface OrderCubeRow {
  year_month: string;
  year: number;
  customer_state: string;
  customer_region: string;
  order_status: string;
  payment_type: string;
  placed_orders: number;
  unique_customers: number;
  repeat_orders: number;
  delivered_orders: number;
  delivery_days_sum: number;
  est_days_sum: number;
  delay_days_sum: number;
  late_orders: number;
  review_score_sum: number;
  reviewed_orders: number;
  negative_reviews: number;
}

export interface CategoryRow {
  product_category_label: string;
  units_sold: number;
  orders: number;
  revenue: number;
  product_revenue: number;
  avg_price: number;
  avg_review_score: number | null;
  review_count: number | null;
  negative_review_pct: number | null;
  revenue_share_pct: number;
}

export interface ProductRow {
  product_id: string;
  product_category_label: string;
  units_sold: number;
  orders: number;
  revenue: number;
  avg_price: number;
}

export interface CustomerRfmRow {
  customer_unique_id: string;
  customer_state: string;
  customer_region: string;
  first_purchase_date: string;
  last_purchase_date: string;
  recency_days: number;
  frequency_orders: number;
  monetary_value: number;
  r_score: number;
  f_score: number;
  m_score: number;
  rfm_score: number;
  rfm_segment: string;
}

export interface RfmSummaryRow {
  rfm_segment: string;
  customer_count: number;
  avg_recency_days: number;
  avg_frequency: number;
  avg_monetary: number;
  total_revenue: number;
  customer_share_pct: number;
  revenue_share_pct: number;
}

export interface CohortRow {
  cohort_month: string;
  cohort_index: number;
  active_customers: number;
  cohort_size: number;
  retention_rate_pct: number;
}

export interface SellerRow {
  seller_id: string;
  seller_city: string;
  seller_state: string;
  items_sold: number;
  orders: number;
  revenue: number;
  avg_delivery_days: number | null;
  late_rate_pct: number;
}

export interface DashboardPayload {
  metadata: {
    dataset: string;
    timeframe: string;
    currency: string;
    limitation_note: string;
  };
  kpis: Record<string, number>;
  filter_options: {
    years: number[];
    year_months: string[];
    states: string[];
    categories: string[];
    statuses: string[];
    payment_types: string[];
  };
  sales_cube: SalesCubeRow[];
  order_cube: OrderCubeRow[];
  dicts?: {
    year_months: string[];
    states: string[];
    regions: string[];
    statuses: string[];
    categories: string[];
    payment_types: string[];
  };
  sales_packed?: number[][];
  order_packed?: number[][];
  categories: CategoryRow[];
  top_products: ProductRow[];
  top_customers: CustomerRfmRow[];
  rfm_summary: RfmSummaryRow[];
  frequency_distribution: { order_bucket: string; customer_count: number }[];
  cohort_retention: CohortRow[];
  seller_states: { seller_state: string; seller_count: number }[];
  top_sellers: SellerRow[];
  delay_vs_review: {
    delay_bucket: string;
    review_count: number;
    avg_review_score: number;
    negative_review_pct: number;
  }[];
  review_distribution: { review_score: number; count: number; share_pct: number }[];
  review_monthly: {
    year_month: string;
    review_count: number;
    avg_review_score: number;
    negative_review_pct: number;
  }[];
  payment_distribution: {
    payment_type: string;
    transactions: number;
    orders: number;
    total_value: number;
    avg_installments: number;
    share_pct: number;
  }[];
  data_quality: {
    dataset_timeframe: string;
    raw_dataset_profiles: {
      dataset: string;
      total_rows: number;
      total_columns: number;
      primary_key: string;
      pk_duplicate_count: number;
      exact_duplicate_rows: number;
      total_missing_cells: number;
      invalid_record_count: number;
      invalid_record_note: string;
      cleaning_action: string;
    }[];
    star_schema_validation: {
      all_pk_valid: boolean;
      all_fk_valid: boolean;
      table_row_counts: Record<string, number>;
      foreign_key_orphans: Record<string, number>;
    };
  };
}

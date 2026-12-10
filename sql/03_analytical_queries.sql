-- =============================================================================
-- Analytical SQL Queries - Sales & Customer Insights BI Project
-- Demonstrates JOINs, CTEs, Subqueries, Window Functions, Aggregations, and Views
-- =============================================================================

USE olist_bi_dw;

-- Q1: Executive KPI Snapshot (Validated against Python & DAX)
SELECT
    ROUND(SUM(fs.total_item_value), 2)              AS total_revenue_gmv,
    ROUND(SUM(fs.price), 2)                         AS product_revenue,
    ROUND(SUM(fs.freight_value), 2)                 AS freight_revenue,
    COUNT(*)                                        AS total_quantity_sold,
    COUNT(DISTINCT fs.order_id)                     AS orders_with_items,
    (SELECT COUNT(*) FROM FactOrders)               AS total_placed_orders,
    (SELECT COUNT(DISTINCT customer_unique_id) FROM DimCustomer) AS total_unique_customers,
    ROUND(SUM(fs.total_item_value) / COUNT(DISTINCT fs.order_id), 2) AS avg_order_value,
    (SELECT ROUND(AVG(review_score), 4) FROM FactReviews) AS avg_review_score
FROM FactSales fs;

-- Q2: True Repeat Customer Rate (computed on customer_unique_id, NOT customer_id)
WITH customer_orders AS (
    SELECT
        dc.customer_unique_id,
        COUNT(DISTINCT fo.order_id) AS order_count
    FROM FactOrders fo
    JOIN DimCustomer dc ON fo.customer_id = dc.customer_id
    GROUP BY dc.customer_unique_id
)
SELECT
    COUNT(*)                                                      AS total_unique_customers,
    SUM(CASE WHEN order_count >= 2 THEN 1 ELSE 0 END)             AS repeat_customers,
    ROUND(SUM(CASE WHEN order_count >= 2 THEN 1 ELSE 0 END) / COUNT(*) * 100, 2) AS repeat_customer_rate_pct
FROM customer_orders;

-- Q3: Monthly Revenue Trend, MoM Growth %, and Running YTD Revenue (from View + Window Functions)
SELECT
    year_month,
    total_revenue,
    total_orders,
    unique_customers,
    avg_order_value,
    prev_month_revenue,
    mom_growth_pct,
    ytd_revenue
FROM vw_monthly_executive_kpis
ORDER BY year_month;

-- Q4: Top 10 Revenue-Generating Products with Category & Dense Rank
WITH product_perf AS (
    SELECT
        fs.product_id,
        dp.product_category_label,
        COUNT(*)                    AS units_sold,
        COUNT(DISTINCT fs.order_id) AS order_count,
        ROUND(SUM(fs.total_item_value), 2) AS total_revenue,
        ROUND(AVG(fs.price), 2)     AS avg_selling_price
    FROM FactSales fs
    JOIN DimProduct dp ON fs.product_id = dp.product_id
    GROUP BY fs.product_id, dp.product_category_label
)
SELECT
    DENSE_RANK() OVER (ORDER BY total_revenue DESC) AS revenue_rank,
    product_id,
    product_category_label,
    units_sold,
    order_count,
    total_revenue,
    avg_selling_price
FROM product_perf
ORDER BY revenue_rank
LIMIT 10;

-- Q5: Category Contribution & Satisfaction Matrix (Top & Bottom Categories)
SELECT
    product_category_label,
    quantity_sold,
    order_count,
    total_revenue,
    revenue_share_pct,
    avg_selling_price,
    avg_review_score
FROM vw_category_performance
ORDER BY total_revenue DESC;

-- Q6: Payment Method Distribution & Average Installments
SELECT
    payment_type,
    COUNT(*)                                                AS payment_transactions,
    COUNT(DISTINCT order_id)                                AS orders_covered,
    ROUND(SUM(payment_value), 2)                            AS total_payment_value,
    ROUND(SUM(payment_value) / SUM(SUM(payment_value)) OVER () * 100, 2) AS share_pct,
    ROUND(AVG(payment_installments), 2)                     AS avg_installments
FROM FactPayments
GROUP BY payment_type
ORDER BY total_payment_value DESC;

-- Q7: Order Status Distribution & Cancellation Funnel
SELECT
    os.order_status,
    os.status_group,
    COUNT(*) AS total_orders,
    ROUND(COUNT(*) / SUM(COUNT(*)) OVER () * 100, 2) AS order_share_pct,
    SUM(CASE WHEN fo.has_line_items THEN 1 ELSE 0 END) AS orders_with_items
FROM FactOrders fo
JOIN DimOrderStatus os ON fo.order_status_key = os.order_status_key
GROUP BY os.order_status, os.status_group
ORDER BY total_orders DESC;

-- Q8: Delivery Delay Impact on Customer Review Score (SLA Bucket Analysis)
WITH order_delivery_reviews AS (
    SELECT
        fo.order_id,
        fo.delivery_delay_days,
        CASE
            WHEN fo.delivery_delay_days <= -7 THEN '1. Early (>7 days early)'
            WHEN fo.delivery_delay_days <= 0  THEN '2. On-Time (0-7 days early)'
            WHEN fo.delivery_delay_days <= 7  THEN '3. Slightly Late (1-7 days)'
            ELSE '4. Severely Late (>7 days)'
        END AS delivery_sla_bucket,
        fr.review_score,
        fr.is_negative_review
    FROM FactOrders fo
    JOIN FactReviews fr ON fo.order_id = fr.order_id
    WHERE fo.order_status = 'delivered'
      AND fo.delivery_delay_days IS NOT NULL
)
SELECT
    delivery_sla_bucket,
    COUNT(*)                                                     AS review_count,
    ROUND(AVG(review_score), 3)                                  AS avg_review_score,
    ROUND(SUM(is_negative_review) / COUNT(*) * 100, 2)           AS negative_review_pct
FROM order_delivery_reviews
GROUP BY delivery_sla_bucket
ORDER BY delivery_sla_bucket;

-- Q9: State-Level Delivery SLA vs Revenue & Seller Density
WITH state_orders AS (
    SELECT
        dc.customer_state,
        COUNT(*) AS delivered_orders,
        ROUND(AVG(fo.delivery_days), 2) AS avg_delivery_days,
        ROUND(SUM(CASE WHEN fo.is_late_delivery = 1 THEN 1 ELSE 0 END) / COUNT(*) * 100, 2) AS late_delivery_pct
    FROM FactOrders fo
    JOIN DimCustomer dc ON fo.customer_id = dc.customer_id
    WHERE fo.order_status = 'delivered' AND fo.delivery_days IS NOT NULL
    GROUP BY dc.customer_state
)
SELECT
    v.customer_state,
    v.customer_region,
    v.total_revenue,
    v.total_orders,
    v.unique_customers,
    v.seller_count,
    so.avg_delivery_days,
    so.late_delivery_pct
FROM vw_state_operational_sla v
JOIN state_orders so ON v.customer_state = so.customer_state
ORDER BY v.total_revenue DESC;

-- Q10: Top 15 Sellers by Revenue with Rank & Late Shipment Rate
WITH seller_perf AS (
    SELECT
        fs.seller_id,
        ds.seller_city,
        ds.seller_state,
        COUNT(*)                    AS items_sold,
        COUNT(DISTINCT fs.order_id) AS orders_fulfilled,
        ROUND(SUM(fs.total_item_value), 2) AS total_revenue,
        ROUND(AVG(fs.delivery_days), 2)    AS avg_delivery_days,
        ROUND(SUM(CASE WHEN fs.is_late_delivery = 1 THEN 1 ELSE 0 END) / NULLIF(COUNT(fs.is_late_delivery), 0) * 100, 2) AS late_rate_pct
    FROM FactSales fs
    JOIN DimSeller ds ON fs.seller_id = ds.seller_id
    GROUP BY fs.seller_id, ds.seller_city, ds.seller_state
)
SELECT
    RANK() OVER (ORDER BY total_revenue DESC) AS seller_rank,
    seller_id,
    seller_city,
    seller_state,
    items_sold,
    orders_fulfilled,
    total_revenue,
    avg_delivery_days,
    late_rate_pct
FROM seller_perf
ORDER BY seller_rank
LIMIT 15;

-- Q11: RFM Segment Distribution Summary
SELECT
    rfm_segment,
    COUNT(*)                                                    AS customer_count,
    ROUND(COUNT(*) / SUM(COUNT(*)) OVER () * 100, 2)            AS customer_share_pct,
    ROUND(AVG(recency_days), 1)                                 AS avg_recency_days,
    ROUND(AVG(frequency_orders), 2)                             AS avg_frequency,
    ROUND(AVG(monetary_value), 2)                               AS avg_monetary_value,
    ROUND(SUM(monetary_value), 2)                               AS segment_total_revenue,
    ROUND(SUM(monetary_value) / SUM(SUM(monetary_value)) OVER () * 100, 2) AS revenue_share_pct
FROM CustomerRFM
GROUP BY rfm_segment
ORDER BY segment_total_revenue DESC;

-- Q12: Monthly Customer Cohort Retention Matrix (Months Since First Purchase)
WITH customer_first_month AS (
    SELECT
        dc.customer_unique_id,
        MIN(DATE_FORMAT(fo.order_purchase_timestamp, '%Y-%m-01')) AS cohort_month
    FROM FactOrders fo
    JOIN DimCustomer dc ON fo.customer_id = dc.customer_id
    GROUP BY dc.customer_unique_id
),
customer_activity AS (
    SELECT DISTINCT
        dc.customer_unique_id,
        DATE_FORMAT(fo.order_purchase_timestamp, '%Y-%m-01') AS order_month
    FROM FactOrders fo
    JOIN DimCustomer dc ON fo.customer_id = dc.customer_id
)
SELECT
    cfm.cohort_month,
    TIMESTAMPDIFF(MONTH, cfm.cohort_month, ca.order_month) AS cohort_index,
    COUNT(DISTINCT ca.customer_unique_id) AS active_customers
FROM customer_first_month cfm
JOIN customer_activity ca ON cfm.customer_unique_id = ca.customer_unique_id
GROUP BY cfm.cohort_month, cohort_index
ORDER BY cfm.cohort_month, cohort_index;

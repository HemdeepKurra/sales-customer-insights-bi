-- =============================================================================
-- Analytical Views for Olist BI Data Warehouse (Fan-Out Safe)
-- =============================================================================
-- Prevents double counting across FactSales (items), FactPayments (installments),
-- and FactReviews (reviews) by pre-aggregating each fact to order_id grain first.
-- =============================================================================

USE olist_bi_dw;

CREATE OR REPLACE VIEW vw_order_level_summary AS
WITH sales_agg AS (
    SELECT
        order_id,
        COUNT(*)                 AS item_count,
        SUM(price)               AS product_revenue,
        SUM(freight_value)       AS freight_revenue,
        SUM(total_item_value)    AS gross_merchandise_value
    FROM FactSales
    GROUP BY order_id
),
pay_agg AS (
    SELECT
        order_id,
        COUNT(*)                 AS payment_rows,
        MAX(payment_installments) AS max_installments,
        SUM(payment_value)       AS total_payment_value
    FROM FactPayments
    GROUP BY order_id
),
rev_agg AS (
    SELECT
        order_id,
        COUNT(*)                 AS review_count,
        AVG(review_score)        AS avg_review_score
    FROM FactReviews
    GROUP BY order_id
)
SELECT
    o.order_id,
    o.date_key,
    d.full_date,
    d.year_month,
    d.year,
    o.order_status,
    os.status_group,
    c.customer_unique_id,
    c.customer_state,
    c.customer_region,
    COALESCE(s.item_count, 0)              AS item_count,
    COALESCE(s.product_revenue, 0.00)      AS product_revenue,
    COALESCE(s.freight_revenue, 0.00)      AS freight_revenue,
    COALESCE(s.gross_merchandise_value, 0) AS gross_merchandise_value,
    COALESCE(p.total_payment_value, 0.00)  AS total_payment_value,
    COALESCE(p.max_installments, 0)        AS max_installments,
    r.avg_review_score,
    o.delivery_days,
    o.estimated_delivery_days,
    o.delivery_delay_days,
    o.is_late_delivery
FROM FactOrders o
JOIN DimDate d          ON o.date_key = d.date_key
JOIN DimOrderStatus os  ON o.order_status_key = os.order_status_key
JOIN DimCustomer c      ON o.customer_id = c.customer_id
LEFT JOIN sales_agg s   ON o.order_id = s.order_id
LEFT JOIN pay_agg p     ON o.order_id = p.order_id
LEFT JOIN rev_agg r     ON o.order_id = r.order_id;


CREATE OR REPLACE VIEW vw_monthly_executive_kpis AS
WITH monthly_base AS (
    SELECT
        d.year,
        d.month_number,
        d.year_month,
        SUM(fs.total_item_value)                AS total_revenue,
        SUM(fs.price)                           AS product_revenue,
        SUM(fs.freight_value)                   AS freight_revenue,
        COUNT(*)                                AS total_quantity_sold,
        COUNT(DISTINCT fs.order_id)             AS total_orders,
        COUNT(DISTINCT dc.customer_unique_id)   AS unique_customers
    FROM FactSales fs
    JOIN DimDate d      ON fs.date_key = d.date_key
    JOIN DimCustomer dc ON fs.customer_id = dc.customer_id
    GROUP BY d.year, d.month_number, d.year_month
)
SELECT
    year,
    month_number,
    year_month,
    total_revenue,
    product_revenue,
    freight_revenue,
    total_quantity_sold,
    total_orders,
    unique_customers,
    ROUND(total_revenue / NULLIF(total_orders, 0), 2) AS avg_order_value,
    LAG(total_revenue) OVER (ORDER BY year, month_number) AS prev_month_revenue,
    ROUND(
        (total_revenue - LAG(total_revenue) OVER (ORDER BY year, month_number))
        / NULLIF(LAG(total_revenue) OVER (ORDER BY year, month_number), 0) * 100,
        2
    ) AS mom_growth_pct,
    SUM(total_revenue) OVER (PARTITION BY year ORDER BY month_number) AS ytd_revenue
FROM monthly_base;


CREATE OR REPLACE VIEW vw_category_performance AS
WITH cat_sales AS (
    SELECT
        dp.product_category_name_en,
        dp.product_category_label,
        COUNT(*)                    AS quantity_sold,
        COUNT(DISTINCT fs.order_id) AS order_count,
        SUM(fs.price)               AS product_revenue,
        SUM(fs.freight_value)       AS freight_revenue,
        SUM(fs.total_item_value)    AS total_revenue,
        ROUND(AVG(fs.price), 2)     AS avg_selling_price
    FROM FactSales fs
    JOIN DimProduct dp ON fs.product_id = dp.product_id
    GROUP BY dp.product_category_name_en, dp.product_category_label
),
cat_reviews AS (
    -- Distinct (order_id, category) prevents double counting when an order has multiple items in one category
    SELECT
        oc.product_category_name_en,
        ROUND(AVG(fr.review_score), 4) AS avg_review_score,
        COUNT(*)                       AS review_count
    FROM (
        SELECT DISTINCT fs.order_id, dp.product_category_name_en
        FROM FactSales fs
        JOIN DimProduct dp ON fs.product_id = dp.product_id
    ) oc
    JOIN FactReviews fr ON oc.order_id = fr.order_id
    GROUP BY oc.product_category_name_en
)
SELECT
    cs.*,
    ROUND(cs.total_revenue / SUM(cs.total_revenue) OVER () * 100, 2) AS revenue_share_pct,
    cr.avg_review_score,
    COALESCE(cr.review_count, 0) AS review_count
FROM cat_sales cs
LEFT JOIN cat_reviews cr ON cs.product_category_name_en = cr.product_category_name_en;


CREATE OR REPLACE VIEW vw_state_operational_sla AS
WITH state_sales AS (
    SELECT
        dc.customer_state,
        dc.customer_region,
        COUNT(DISTINCT fs.order_id)             AS total_orders,
        COUNT(DISTINCT dc.customer_unique_id)   AS unique_customers,
        SUM(fs.total_item_value)                AS total_revenue,
        ROUND(AVG(fs.delivery_days), 2)         AS avg_delivery_days,
        ROUND(AVG(fs.delivery_delay_days), 2)   AS avg_delay_days,
        ROUND(
            SUM(CASE WHEN fs.is_late_delivery = 1 THEN 1 ELSE 0 END)
            / NULLIF(COUNT(fs.is_late_delivery), 0) * 100,
            2
        ) AS late_item_rate_pct
    FROM FactSales fs
    JOIN DimCustomer dc ON fs.customer_id = dc.customer_id
    GROUP BY dc.customer_state, dc.customer_region
),
state_sellers AS (
    SELECT seller_state, COUNT(*) AS seller_count
    FROM DimSeller
    GROUP BY seller_state
)
SELECT
    ss.*,
    COALESCE(sl.seller_count, 0) AS seller_count
FROM state_sales ss
LEFT JOIN state_sellers sl ON ss.customer_state = sl.seller_state;

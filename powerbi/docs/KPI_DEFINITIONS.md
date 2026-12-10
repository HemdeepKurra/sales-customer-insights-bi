# Canonical KPI Definitions

Every metric below uses identical mathematical definitions across **Python (`src/analytics/business_metrics.py`)**, **MySQL (`sql/02_views_mysql.sql`, `sql/03_analytical_queries.sql`)**, **Power BI DAX (`powerbi/dax/DAX_Measures_Library.dax`)**, and the **React Web Companion (`web/`)**.

1. **Total Revenue (GMV):** `SUM(FactSales[total_item_value])` = `SUM(price + freight_value)`. Represents gross order-item merchandise + shipping value in BRL (`R$`).
2. **Product Revenue:** `SUM(FactSales[price])`. Excludes shipping freight.
3. **Total Orders (With Line Items):** `DISTINCTCOUNT(FactSales[order_id])`. Counts distinct orders containing at least one purchased item (`98,666` overall).
4. **Total Placed Orders:** `DISTINCTCOUNT(FactOrders[order_id])`. Counts all placed orders including 775 `unavailable`/`canceled` orders without line items (`99,441` overall).
5. **Total Customers:** `DISTINCTCOUNT(DimCustomer[customer_unique_id])`. Uses `customer_unique_id` (96,096 real people) rather than `customer_id` (99,441 per-order proxies).
6. **Average Order Value (AOV):** `Total Revenue / Total Orders`.
7. **Total Quantity Sold:** `COUNTROWS(FactSales)` (`112,650` item units overall).
8. **Average Review Score:** `AVERAGE(FactReviews[review_score])` on 1–5 scale (`4.09` overall).
9. **Negative Review Percentage:** `% of FactReviews rows where review_score IN (1, 2)`.
10. **Repeat Customer Rate:** `% of unique customers (customer_unique_id) with >= 2 placed orders`.
11. **On-Time Delivery Rate:** `% of delivered orders with valid timestamps where order_delivered_customer_date <= order_estimated_delivery_date`.
12. **Delivery Delay Days:** Mean calendar days between `order_delivered_customer_date` and `order_estimated_delivery_date` (positive = late; negative/zero = early or on-time).
13. **Customer Lifetime Value Proxy:** `Total Revenue / Total Customers` within the observed 2016–2018 historical window (explicitly noted as a 2-year observation proxy, not infinite-horizon CLV).

# Technical Architecture & Analytical Methodology

## 1. End-to-End Solution Architecture

```mermaid
flowchart TB
    RAW["Raw Kaggle CSVs (9 Files | 1.55M+ Raw Rows)"] --> PY["Python Pandas ETL Pipeline (src/etl/pipeline.py)"]
    RAW --> PQ["Power Query M Scripts (powerbi/power_query_m/*.pq)"]
    PY --> DQ["Data Quality Reports (JSON, CSV, Markdown)"]
    PY --> CLEAN["Cleaned Star Schema CSVs & Excel (data/processed/)"]
    CLEAN --> RFM["RFM & Cohort Engine (src/analytics/rfm_cohort.py)"]
    CLEAN --> SQL["MySQL 8.0 Data Warehouse (sql/01..03.sql)"]
    RFM --> SQL
    CLEAN --> PBI["Power BI Desktop Star Model + DAX Measures"]
    RFM --> PBI
    CLEAN --> WEB["Interactive React + TypeScript + Recharts Companion"]
    RFM --> WEB
    PY --> TEST["Pytest Automated Validation Suite (tests/)"]
    SQL --> TEST
```

## 2. Historical Observation Window Limitation (2016–2018)
The Brazilian E-Commerce Public Dataset by Olist contains real anonymized transactions from **September 4, 2016 through October 17, 2018**.
- **Partial Boundary Months:** `2016-09` (4 orders), `2016-12` (1 order), `2018-09` (16 orders), and `2018-10` (4 orders) represent partial/sparse periods in the public release.
- **Retention & CLV Interpretation:** Repeat purchase rate (**3.12%**) and Customer Lifetime Value Proxy (**R$ 164.87**) are strictly bounded by this 25-month window; customers acquired near August 2018 have limited post-purchase observation time.

## 3. RFM Scoring Methodology
- **Entity Grain:** Computed on `customer_unique_id` (`96,096` distinct people), never `customer_id` (`99,441` order-level IDs).
- **Reference Date:** `2018-10-18` (`max(order_purchase_timestamp) + 1 day`).
- **Recency Score (1–5):** Quintiles (`qcut` rank-based) on `recency_days`; `5` = most recent buyers.
- **Frequency Score (1–5):** Because `96.88%` of customers have `1` order, quantile binning collapses; we apply an explicit rule scale (`1 order -> 1`, `2 orders -> 3`, `3 orders -> 4`, `4+ orders -> 5`).
- **Monetary Score (1–5):** Quintiles on cumulative customer spend (`price + freight_value`); `5` = highest spend.
- **Segment Rules:**
  - `Champions`: `F >= 3` and (`R >= 4 & M >= 4` or `R = 5`)
  - `Loyal Customers`: remaining `F >= 3`
  - `Potential Loyalists`: `R >= 4`, `F = 1`, `M >= 4`
  - `New Customers`: `R >= 4`, `F = 1`, `M < 4`
  - `At Risk`: `R in {2, 3}`, `F = 1`
  - `Lost Customers`: `R = 1`, `F = 1`

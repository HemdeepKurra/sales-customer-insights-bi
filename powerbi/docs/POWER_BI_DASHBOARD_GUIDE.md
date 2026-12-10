# Power BI Desktop Build & Dashboard Layout Guide

> [!NOTE]
> Native `.pbix` files are proprietary binary/ZIP archives authored by Power BI Desktop on Windows. Because Power BI Desktop is not installed in this build environment, **no fake `.pbix` file was generated**. Instead, all import-ready cleaned CSVs, the multi-sheet Excel workbook (`data/processed/olist_bi_clean.xlsx`), all 10 Power Query M scripts (`powerbi/power_query_m/`), and the complete DAX library (`powerbi/dax/DAX_Measures_Library.dax`) are provided below with exact assembly instructions.

---

## Step 1: Import Data into Power BI Desktop

### Option A (Fastest – Pre-Cleaned Star Schema CSVs)
1. Open **Power BI Desktop** -> **Get Data** -> **Text/CSV** (or **Folder** / **Excel Workbook** `data/processed/olist_bi_clean.xlsx`).
2. Import the 11 cleaned tables from `data/processed/`:
   - Dimensions: `DimCustomer`, `DimProduct`, `DimSeller`, `DimDate`, `DimGeography`, `DimOrderStatus`
   - Facts: `FactSales`, `FactPayments`, `FactReviews`, `FactOrders`
   - Analytical: `CustomerRFM`
3. Verify `geography_key`, `zip_code_prefix` stay **Text** (5-digit zero-padded), and `date_key` is **Whole Number**.

### Option B (Reproducible Raw Ingestion via Power Query M)
1. Open **Transform Data** -> **Manage Parameters** -> **New Parameter**: Name = `pRawDataFolder`, Type = `Text`, Value = path to `data/raw/`.
2. Create Blank Queries and paste each `.pq` script from `powerbi/power_query_m/` in order:
   `DimOrderStatus`, `DimDate`, `DimGeography`, `DimProduct`, `DimSeller`, `DimCustomer`, `FactSales`, `FactPayments`, `FactReviews`.

---

## Step 2: Configure Star Schema & Date Table
1. In **Model View**, verify all `*:1` Single-direction relationships per `powerbi/docs/STAR_SCHEMA_AND_RELATIONSHIPS.md`.
2. Right-click `DimDate` -> **Mark as date table** -> select `DimDate[full_date]`.
3. Sort `DimDate[month_name]` by `DimDate[month_number]`, and `DimDate[day_name]` by `DimDate[day_of_week]`.
4. Create a dedicated `_Measures` table (`Home -> Enter Data -> _Measures`) and paste the measures from `powerbi/dax/DAX_Measures_Library.dax`.

---

## Step 3: Theme & Visual Design Standard
- **Canvas Size:** 16:9 (`1280 x 720` or `1440 x 810`)
- **Color Palette:** Dark Navy (`#0F172A`), Slate (`#1E293B`), Accent Blue (`#2563EB`), Teal (`#0D9488`), Amber Warning (`#D97706`), Crimson Alert (`#DC2626`), Clean White Canvas (`#F8FAFC` background, `#FFFFFF` cards with `#E2E8F0` 1px borders).
- **Persistent Left/Top Slicer Bar:** `DimDate[year]`, `DimDate[month_name]`, `DimDate[full_date]` (between slicer), `DimProduct[product_category_label]`, `DimCustomer[customer_state]`, `DimOrderStatus[order_status]`, `FactPayments[payment_type]`.

---

## Step 4: 4-Page Report Blueprint

### Page 1: Executive Sales Overview
- **Top KPI Strip (8 Cards):** `Total Revenue`, `Total Orders`, `Total Customers`, `Average Order Value`, `Total Quantity Sold`, `Average Review Score`, `Repeat Customer Rate`, `Month-over-Month Growth`.
- **Main Visuals:**
  - *Line & Clustered Column Chart:* Monthly `Total Revenue` + `Total Orders` by `DimDate[year_month]`.
  - *Clustered Bar Chart:* Top 10 `DimProduct[product_category_label]` by `Total Revenue`.
  - *Table / Bar Chart:* Top 10 Products (`DimProduct[product_id]` + Category) using `[Product Revenue Rank] <= 10`.
  - *Filled Map / Bar Chart:* `Total Revenue` by `DimCustomer[customer_state]`.
  - *Donut Chart:* `[Total Payment Value]` by `FactPayments[payment_type]`.
  - *Clustered Bar Chart:* `[Total Placed Orders]` by `DimOrderStatus[order_status]`.

### Page 2: Customer & Product Insights
- **Customer Visuals:**
  - *Stacked Column / KPI Split:* `[New / One-Time Customers]` vs `[Repeat Customers]` & `[Repeat Customer Rate]`.
  - *Column Chart:* Customer Purchasing Frequency distribution (`DimCustomer[customer_total_orders]`).
  - *Bar Chart + Treemap:* `CustomerRFM` segment count & revenue share (`Champions`, `Loyal Customers`, `Potential Loyalists`, `New Customers`, `At Risk`, `Lost Customers`).
  - *Table:* Top 20 Customers (`customer_unique_id`, State, Orders, Monetary Value, RFM Segment).
  - *Matrix:* Monthly Cohort Retention Heatmap (`CohortRetention[cohort_month]` x `cohort_index` -> `retention_rate_pct`).
- **Product Visuals:**
  - *Scatter / Bubble Chart:* `Total Revenue` vs `[Average Review Score]` by `product_category_label` (size = `Total Quantity Sold`).
  - *Table:* Category Matrix (`Total Revenue`, `[Revenue Contribution Percentage]`, `[Average Selling Price]`, `[Average Review Score]`), sortable ascending to inspect lowest-performing categories.
  - **Drill-Through:** Configure a `Product / Category Detail` drill-through filter on `DimProduct[product_category_label]`.

### Page 3: Regional & Operational Performance
- **Visuals:**
  - *Shape Map / Bar Chart:* Revenue & Orders by `DimCustomer[customer_state]`.
  - *Clustered Bar Chart:* Customer Count vs Seller Count (`DimSeller[seller_state]`) showing geographic supply concentration.
  - *KPI Cards:* `[Average Delivery Days]`, `[Delivery Delay Days]`, `[On-Time Delivery Rate]`, `[Late Delivery Percentage]`, `[Order Cancellation Rate]`.
  - *Combo Chart:* Estimated vs Actual Delivery Days by `customer_state`.
  - *Line Chart:* Monthly `Canceled Orders` & `Order Cancellation Rate` trend.

### Page 4: Customer Satisfaction
- **Visuals:**
  - *KPI Cards:* `[Total Reviews]`, `[Average Review Score]`, `[Negative Review Percentage]`, `[Five-Star Review Percentage]`.
  - *Column Chart:* Review Score Distribution (`1` to `5` stars).
  - *Line Chart:* Monthly `[Average Review Score]` & `[Negative Review Percentage]` trend.
  - *Clustered Bar Chart:* `[Average Review Score]` & `[Negative Review Percentage]` by Delivery Delay Bucket (Early, On-Time, Slightly Late 1–7d, Severely Late >7d).
  - *Table:* Category Satisfaction Ranking (Lowest & Highest rated categories).

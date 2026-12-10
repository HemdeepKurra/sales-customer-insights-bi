# Sales & Customer Insights – Interactive Business Intelligence and Decision Support System

An enterprise-grade, end-to-end Business Intelligence and Decision Support portfolio project built on real-world Brazilian e-commerce transaction data (**Olist, 2016–2018**). Designed for **Data Analyst, SQL Analyst, and Power BI Developer** roles, this repository integrates automated Python data engineering, a MySQL 8.0 Star Schema warehouse, Power Query M scripts, a full Power BI DAX Measures Library, RFM & Cohort analytics, automated validation tests, and an interactive React + TypeScript + Recharts web companion.

---

## 1. Business Problem & Objectives

E-commerce marketplaces often struggle with disconnected operational tables (orders, line items, split payments, customer reviews, and seller locations) that cause **double counting** in BI reports and obscure actionable drivers of retention and customer satisfaction.

This project solves four core business challenges:
1. **Executive Visibility:** Unify `R$ 15.84M` GMV, `98,666` orders with items (`99,441` placed orders), `96,096` unique customers, and `99,224` reviews into one fan-out-safe Star Schema.
2. **Retention & Customer Value:** Diagnose why **96.88%** of customers buy only once (**3.12% Repeat Customer Rate**) and segment the customer base via RFM and Cohort Retention.
3. **Logistics & SLA Optimization:** Quantify how regional seller concentration (**59.7%** in São Paulo) drives late deliveries (**13.47%** in RJ, **23.93%** in AL) and severe review-score collapse (**1.70★** when >7 days late).
4. **Data Trust:** Audit 1.55M+ raw rows across 9 CSV files without silent deletions, resolving orphan zip codes, missing categories, and chronological timestamp anomalies.

> [!IMPORTANT]
> **Historical Dataset Limitation:** The public Olist dataset covers transactions from **September 4, 2016 to October 17, 2018**. Boundary periods (`2016-09`–`2016-12` and `2018-09`–`2018-10`) contain partial volume, and CLV / Repeat Rate metrics reflect this finite 25-month historical observation window.

---

## 2. Technology Stack

| Layer | Technologies Used | Purpose |
|---|---|---|
| **Data Engineering & QA** | Python 3.13, Pandas, NumPy, OpenPyXL / XlsxWriter | Automated profiling, cleaning, Star Schema generation, CSV/Excel exports |
| **Database & SQL Analytics** | MySQL 8.0, SQLAlchemy, PyMySQL, SQLite (CI mirror) | Star Schema DDL, fan-out-safe analytical views, CTEs & window-function queries |
| **BI Modeling & Reporting** | Power BI Desktop, Power Query M, DAX | Import-ready Star Schema assets, M scripts, 25+ validated DAX measures, 4-page layout guide |
| **Web Companion** | React 18, TypeScript, Tailwind CSS v4, Recharts, SheetJS (`xlsx`) | 9-page interactive analytics companion with live slicers, search/sort, and CSV/Excel export |
| **Testing & Validation** | Pytest | Automated verification of PK/FK integrity, cleaning rules, SQL/Python/Web KPI parity |

---

## 3. Repository Structure

```text
olist-sales-customer-insights-bi/
├── data/
│   ├── raw/                     # 9 original Kaggle Olist CSV files (downloaded via scripts/download_dataset.py)
│   └── processed/               # Cleaned Star Schema CSVs, multi-sheet olist_bi_clean.xlsx, CustomerRFM.csv, CohortRetention.csv, Data Quality JSON/CSV
├── docs/
│   ├── ARCHITECTURE_AND_METHODOLOGY.md
│   ├── BUSINESS_INSIGHTS_REPORT.md
│   ├── DATA_QUALITY_REPORT.md
│   └── screenshots/             # Visual dashboard captures
├── powerbi/
│   ├── dax/
│   │   ├── DAX_Measures_Library.dax
│   │   └── DAX_Measures_Reference.md
│   ├── docs/
│   │   ├── DATA_DICTIONARY.md
│   │   ├── KPI_DEFINITIONS.md
│   │   ├── POWER_BI_DASHBOARD_GUIDE.md
│   │   └── STAR_SCHEMA_AND_RELATIONSHIPS.md
│   └── power_query_m/           # Equivalent Power Query M (.pq) scripts for all tables
├── scripts/
│   └── download_dataset.py      # Automated Kaggle dataset verifier & downloader
├── sql/
│   ├── 01_schema_mysql.sql      # MySQL 8.0 Star Schema DDL (PKs, FKs, indexes)
│   ├── 02_views_mysql.sql       # Fan-out-safe analytical views
│   └── 03_analytical_queries.sql# 12 analytical queries (CTEs, window functions, RFM, cohorts)
├── src/
│   ├── analytics/
│   │   ├── business_metrics.py  # Canonical KPI definitions & Web Companion JSON builder
│   │   └── rfm_cohort.py        # RFM segmentation & monthly cohort retention
│   ├── db/
│   │   └── load_mysql.py        # MySQL 8.0 loader + SQLite test engine
│   └── etl/
│       ├── config.py            # Documented rules, Brazil bounds, translations
│       ├── pipeline.py          # Main automated ETL pipeline
│       └── profiler.py          # Raw profiling & anomaly detection
├── tests/
│   ├── test_etl_pipeline.py
│   ├── test_kpi_consistency.py
│   └── test_sql_star_schema.py
└── web/                         # React + TypeScript + Tailwind + Recharts companion app
```

---

## 4. Key Analytical Findings (Verified from Real Data)

| Metric | Verified Value | Business Context |
|---|---:|---|
| **Total Revenue (GMV)** | **R$ 15,843,553.24** | `R$ 13,591,643.70` product price + `R$ 2,251,909.54` freight |
| **Total Orders (With Items)** | **98,666** | `99,441` total placed orders (`775` canceled/unavailable with 0 items) |
| **Total Unique Customers** | **96,096** | Distinct `customer_unique_id` (`99,441` per-order `customer_id` proxies) |
| **Average Order Value (AOV)** | **R$ 160.58** | Total GMV / Orders with line items |
| **Total Products Sold** | **112,650** | Order-item line units across `32,951` products |
| **Repeat Customer Rate** | **3.12%** | `2,997` customers with 2+ orders (`96.88%` one-time buyers) |
| **Average Review Score** | **4.09 / 5.0** | `14.69%` negative reviews (`1–2★`) across `99,224` reviews |
| **On-Time Delivery Rate** | **91.89%** | `8.11%` late; >7d late orders drop to **1.70★** (`79.19%` negative) |

- **Peak Revenue Month:** November 2017 (Black Friday) reached **R$ 1,179,143.77** across `7,451` orders.
- **Top Categories:** *Health Beauty* (`R$ 1.44M`, `9.10%`), *Watches Gifts* (`R$ 1.31M`, `8.24%`), *Bed Bath Table* (`R$ 1.24M`, `7.84%`).
- **Retention Opportunity:** **14,876 Potential Loyalists** (recent high-value 1-time buyers) account for **R$ 4.50M (28.41% of GMV)** at `R$ 302.56` avg spend.
- **Regional Imbalance:** São Paulo drives `37.38%` of GMV and houses `59.74%` of sellers (`5.89%` late), while Rio de Janeiro (`13.44%` GMV) suffers `13.47%` late deliveries.

Full details: [Business Insights Report](docs/BUSINESS_INSIGHTS_REPORT.md) | [Data Quality Report](docs/DATA_QUALITY_REPORT.md)

---

## 5. Installation & Execution Instructions

### Prerequisites
- Python 3.11+ (`pandas`, `openpyxl`, `xlsxwriter`, `pymysql`, `sqlalchemy`, `pytest`)
- Node.js 20+ & npm (for Web Companion)
- MySQL Server 8.0 (optional for live DB loading; SQLite parity runs automatically in tests)
- Power BI Desktop (Windows) for opening/assembling the native `.pbix` report from the Export Center

### 1. Acquire Dataset & Install Python Dependencies
```bash
pip install -r requirements.txt
python scripts/download_dataset.py
```

### 2. Run Automated Data Engineering, RFM & Web Data Pipeline
```bash
python -m src.etl.pipeline
python -m src.analytics.rfm_cohort
python -m src.analytics.business_metrics
```
Outputs cleaned CSVs, `data/processed/olist_bi_clean.xlsx`, Data Quality reports, and `web/public/data/dashboard_data.json`.

### 3. Load MySQL 8.0 Data Warehouse
```bash
cp .env.example .env
# Edit .env with your MYSQL_PASSWORD
python -m src.db.load_mysql
```
Then run analytical queries from `sql/03_analytical_queries.sql` in MySQL Workbench or CLI.

### 4. Run Automated Validation Tests
```bash
python -m pytest -v
```

### 5. Launch Interactive Web Companion
```bash
cd web
npm install
npm run dev
```

### 6. Publish Web Companion Live (GitHub Pages / Vercel / Netlify)
The `web/` app uses relative asset paths (`base: './'`) and a compact dictionary-encoded dataset (`web/public/data/dashboard_data.json`, ~1.5 MB / ~220 KB gzipped), so it deploys anywhere as a static site with zero backend required:
- **GitHub Pages (Automatic):** Push to `main`, then in GitHub **Settings -> Pages -> Source**, choose **GitHub Actions**. `.github/workflows/deploy-pages.yml` builds and publishes automatically.
- **Vercel:** Connect the repo (or run `npx vercel` inside `web/`) — `web/vercel.json` is preconfigured.
- **Netlify:** Connect the repo — root `netlify.toml` is preconfigured (`base = "web"`, `publish = "dist"`).

### 7. Build the Native Power BI Desktop Report
Follow the step-by-step instructions in [Power BI Dashboard Guide](powerbi/docs/POWER_BI_DASHBOARD_GUIDE.md) using the cleaned tables in `data/processed/`, Power Query M scripts in `powerbi/power_query_m/`, and DAX library in `powerbi/dax/DAX_Measures_Library.dax`.

# Star Schema Data Dictionary

## 1. Dimension Tables

### `DimCustomer` (99,441 rows | Grain: 1 row per `customer_id`)
| Column | Type | Key | Description |
|---|---|---|---|
| `customer_id` | VARCHAR(64) | PK | Order-level customer proxy identifier |
| `customer_unique_id` | VARCHAR(64) | Attr | True person identifier (96,096 unique people) |
| `geography_key` | VARCHAR(5) | Attr | 5-digit zero-padded customer zip prefix |
| `customer_zip_code_prefix` | VARCHAR(5) | Attr | 5-digit zip prefix |
| `customer_city` | VARCHAR(120) | Attr | Title-cased Brazilian city |
| `customer_state` | CHAR(2) | Attr | 2-letter Brazilian UF state code |
| `customer_region` | VARCHAR(30) | Attr | Macro-region (Southeast, South, Northeast, Central-West, North) |
| `customer_total_orders` | INT | Metric | Total orders placed by `customer_unique_id` |
| `is_repeat_customer` | BOOLEAN | Flag | `TRUE` when `customer_total_orders >= 2` |

### `DimProduct` (32,951 rows | Grain: 1 row per `product_id`)
| Column | Type | Key | Description |
|---|---|---|---|
| `product_id` | VARCHAR(64) | PK | Unique product identifier |
| `product_category_name_pt` | VARCHAR(100) | Attr | Original Portuguese category (`uncategorized` if null) |
| `product_category_name_en` | VARCHAR(100) | Attr | English snake_case category (all 73 categories + uncategorized mapped) |
| `product_category_label` | VARCHAR(120) | Attr | Title-cased display label for BI visuals |
| `product_name_length` | INT | Attr | Character length of product title (typo `lenght` fixed) |
| `product_description_length` | INT | Attr | Character length of product description |
| `product_photos_qty` | INT | Attr | Number of listing photos |
| `product_weight_g` | DECIMAL(10,2) | Attr | Weight in grams (2 missing rows imputed with median) |
| `product_length_cm` | DECIMAL(10,2) | Attr | Package length in cm |
| `product_height_cm` | DECIMAL(10,2) | Attr | Package height in cm |
| `product_width_cm` | DECIMAL(10,2) | Attr | Package width in cm |
| `is_category_missing` | BOOLEAN | Flag | `TRUE` for 610 products missing raw category |
| `is_metadata_imputed` | BOOLEAN | Flag | `TRUE` for 610 products missing title/description/photos |
| `is_dimensions_imputed` | BOOLEAN | Flag | `TRUE` for 2 products with median-imputed dimensions |

### `DimSeller` (3,095 rows | Grain: 1 row per `seller_id`)
| Column | Type | Key | Description |
|---|---|---|---|
| `seller_id` | VARCHAR(64) | PK | Unique marketplace seller identifier |
| `geography_key` | VARCHAR(5) | Attr | 5-digit seller zip prefix |
| `seller_zip_code_prefix` | VARCHAR(5) | Attr | 5-digit zip prefix |
| `seller_city` | VARCHAR(120) | Attr | Title-cased seller city |
| `seller_state` | CHAR(2) | Attr | 2-letter UF state code |
| `seller_region` | VARCHAR(30) | Attr | Macro-region |

### `DimDate` (791 rows | Grain: 1 row per calendar day `2016-09-01`–`2018-10-31`)
| Column | Type | Key | Description |
|---|---|---|---|
| `date_key` | INT | PK | Surrogate integer key (`YYYYMMDD`) |
| `full_date` | DATE | Unique | Calendar date (`YYYY-MM-DD`) |
| `year` | SMALLINT | Attr | Calendar year (`2016`, `2017`, `2018`) |
| `quarter` | TINYINT | Attr | Quarter number (`1`–`4`) |
| `year_quarter` | VARCHAR(10) | Attr | `YYYY-Q#` |
| `month_number` | TINYINT | Attr | Month `1`–`12` |
| `month_name` | VARCHAR(15) | Attr | Full month name |
| `month_short` | CHAR(3) | Attr | 3-letter month abbreviation |
| `year_month` | CHAR(7) | Attr | `YYYY-MM` |
| `week_of_year` | TINYINT | Attr | ISO week number |
| `day_of_month` | TINYINT | Attr | Day `1`–`31` |
| `day_of_week` | TINYINT | Attr | `1` (Mon) – `7` (Sun) |
| `day_name` | VARCHAR(15) | Attr | Day name |
| `is_weekend` | BOOLEAN | Flag | `TRUE` for Saturday & Sunday |

### `DimGeography` (19,174 rows | Grain: 1 row per `zip_code_prefix`)
| Column | Type | Key | Description |
|---|---|---|---|
| `geography_key` | VARCHAR(5) | PK | 5-digit zero-padded zip prefix |
| `zip_code_prefix` | VARCHAR(5) | Attr | Same 5-digit zip prefix |
| `city` | VARCHAR(120) | Attr | Canonical city name |
| `state` | CHAR(2) | Attr | 2-letter UF state code |
| `state_name` | VARCHAR(60) | Attr | Full state name |
| `region` | VARCHAR(30) | Attr | Brazilian macro-region |
| `latitude` | DECIMAL(10,6) | Attr | Median latitude within Brazil bounds |
| `longitude` | DECIMAL(10,6) | Attr | Median longitude within Brazil bounds |
| `has_geo_coords` | BOOLEAN | Flag | `FALSE` for fallback zips absent from raw geolocation CSV |

### `DimOrderStatus` (8 rows | Grain: 1 row per `order_status`)
| Column | Type | Key | Description |
|---|---|---|---|
| `order_status_key` | INT | PK | Surrogate integer key (`1`–`8`) |
| `order_status` | VARCHAR(30) | Unique | Raw Olist order status |
| `status_group` | VARCHAR(40) | Attr | `Fulfilled`, `In Transit`, `Processing`, `Cancelled / Unavailable` |
| `is_revenue_eligible` | BOOLEAN | Flag | Whether status represents active/fulfilled revenue |
| `status_description` | VARCHAR(150) | Attr | Business definition |

---

## 2. Fact & Analytical Tables

### `FactSales` (112,650 rows | Grain: `(order_id, order_item_id)`)
| Column | Type | Key | Description |
|---|---|---|---|
| `sales_key` | VARCHAR(80) | PK | Composite `order_id-order_item_id` |
| `order_id` | VARCHAR(64) | Degenerate | Order identifier (98,666 distinct orders) |
| `order_item_id` | INT | Degenerate | Sequential item number within order |
| `customer_id`, `product_id`, `seller_id`, `date_key`, `geography_key`, `order_status_key` | FK | FKs | Star schema dimension foreign keys |
| `quantity` | INT | Metric | Constant `1` per item row |
| `price` | DECIMAL(12,2) | Metric | Item unit price (BRL) |
| `freight_value` | DECIMAL(12,2) | Metric | Item shipping fee (BRL) |
| `total_item_value` | DECIMAL(12,2) | Metric | `price + freight_value` (GMV) |
| `delivery_days`, `estimated_delivery_days`, `delivery_delay_days` | Numeric | Metric | Order delivery SLA durations |
| `is_late_delivery`, `is_date_sequence_anomaly` | BOOLEAN | Flags | SLA breach and timestamp anomaly flags |

### `FactPayments` (103,886 rows | Grain: `(order_id, payment_sequential)`)
| Column | Type | Key | Description |
|---|---|---|---|
| `payment_key` | VARCHAR(80) | PK | Composite `order_id-payment_sequential` |
| `order_id`, `payment_sequential` | Degenerate | Key | Order payment sequence |
| `customer_id`, `date_key`, `geography_key`, `order_status_key` | FK | FKs | Conformed dimension keys |
| `payment_type` | VARCHAR(30) | Attr | `credit_card`, `boleto`, `voucher`, `debit_card`, `not_defined` |
| `payment_installments` | INT | Metric | Number of credit installments |
| `payment_value` | DECIMAL(12,2) | Metric | Transaction amount (BRL) |
| `is_zero_payment` | BOOLEAN | Flag | Flags 9 zero-value payment rows |

### `FactReviews` (99,224 rows | Grain: `(review_id, order_id)`)
| Column | Type | Key | Description |
|---|---|---|---|
| `review_key` | VARCHAR(140) | PK | Composite `review_id-order_id` |
| `review_id`, `order_id` | Degenerate | Key | Composite review key |
| `customer_id`, `date_key`, `review_creation_date_key`, `geography_key`, `order_status_key` | FK | FKs | Conformed dimension keys |
| `review_score` | TINYINT | Metric | Customer rating (`1`–`5`) |
| `is_negative_review` | BOOLEAN | Flag | `TRUE` when `review_score IN (1, 2)` |
| `has_comment` | BOOLEAN | Flag | `TRUE` when title or message is non-empty |
| `review_response_hours` | DECIMAL(10,2) | Metric | Hours from survey creation to answer |

### `FactOrders` (99,441 rows | Grain: `order_id`)
Auxiliary order-header table preserving all 99,441 placed orders (including the 775 `unavailable`/`canceled` orders without line items) for accurate cancellation and SLA reporting.

### `CustomerRFM` (96,096 rows | Grain: `customer_unique_id`)
Customer-level RFM segmentation table containing `recency_days`, `frequency_orders`, `monetary_value`, `r_score`, `f_score`, `m_score`, `rfm_score`, and `rfm_segment`.

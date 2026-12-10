# Data Quality & Validation Report

**Source Dataset:** Brazilian E-Commerce Public Dataset by Olist (`2016-09-04 to 2018-10-17`)
**Core Principle:** No business transactions are silently deleted. All edge-case records are flagged and documented.

## 1. Raw Dataset Audit Summary

| Dataset | Rows | Cols | Missing Cells | Exact Dups | Invalid / Flagged | Cleaning Action |
|---|---:|---:|---:|---:|---:|---|
| `olist_orders_dataset.csv` | 99,441 | 8 | 4,908 | 0 | 1,382 | Parsed 5 timestamp columns; flagged chronological anomalies without dropping rows; computed delivery SLA metrics. |
| `olist_customers_dataset.csv` | 99,441 | 5 | 0 | 0 | 278 | Normalized city casing; preserved customer_unique_id (96,096 distinct people) and flagged repeat customers. |
| `olist_order_items_dataset.csv` | 112,650 | 7 | 0 | 0 | 0 | Parsed shipping_limit_date; computed total_item_value = price + freight_value; preserved valid high-value items. |
| `olist_order_payments_dataset.csv` | 103,886 | 5 | 0 | 0 | 12 | Preserved multi-installment/multi-method grain; flagged zero-value payments and not_defined payment types. |
| `olist_order_reviews_dataset.csv` | 99,224 | 7 | 145,903 | 0 | 0 | Preserved composite PK (review_id, order_id); standardized null comments; added has_comment and is_negative_review flags. |
| `olist_products_dataset.csv` | 32,951 | 9 | 2,448 | 0 | 612 | Renamed 'lenght' typos to 'length'; mapped 610 null categories to 'uncategorized' and 2 missing Portuguese translations; imputed 2 missing dimensions with category/global median. |
| `olist_sellers_dataset.csv` | 3,095 | 4 | 0 | 0 | 7 | Normalized city names and linked seller_zip_code_prefix to DimGeography. |
| `olist_geolocation_dataset.csv` | 1,000,163 | 5 | 0 | 261,831 | 29 | Removed 261,831 exact duplicates and 29 non-Brazil coordinate outliers; aggregated to 1 row per zip_code_prefix using median lat/lng. |
| `product_category_name_translation.csv` | 71 | 2 | 0 | 0 | 0 | Supplemented with 2 missing Portuguese category mappings (pc_gamer, portateis_cozinha_e_preparadores_de_alimentos) and 'uncategorized'. |

## 2. Detailed Anomaly & Missing Value Findings

### `olist_orders_dataset.csv`
- **Primary Key:** `order_id` (PK duplicates: 0)
- **Missing Values by Column:** `{'order_approved_at': 160, 'order_delivered_carrier_date': 1783, 'order_delivered_customer_date': 2965}`
- **Invalid / Edge-Case Records:** 23 delivered<carrier; 1359 carrier<approved; 775 orders without line items; 1 without payments; 768 without reviews.
- **Data Types:** `{'order_id': 'str', 'customer_id': 'str', 'order_status': 'str', 'order_purchase_timestamp': 'str', 'order_approved_at': 'str', 'order_delivered_carrier_date': 'str', 'order_delivered_customer_date': 'str', 'order_estimated_delivery_date': 'str'}`

### `olist_customers_dataset.csv`
- **Primary Key:** `customer_id` (PK duplicates: 0)
- **Missing Values by Column:** `None`
- **Invalid / Edge-Case Records:** 278 customer rows reference zip prefixes absent in geolocation CSV (resolved via fallback DimGeography rows).
- **Data Types:** `{'customer_id': 'str', 'customer_unique_id': 'str', 'customer_zip_code_prefix': 'str', 'customer_city': 'str', 'customer_state': 'str'}`

### `olist_order_items_dataset.csv`
- **Primary Key:** `order_id, order_item_id` (PK duplicates: 0)
- **Missing Values by Column:** `None`
- **Invalid / Edge-Case Records:** 0 negative prices; 383 items with 0 freight_value; 1117 items above 99th percentile (R$ 890.00).
- **Data Types:** `{'order_id': 'str', 'order_item_id': 'int64', 'product_id': 'str', 'seller_id': 'str', 'shipping_limit_date': 'str', 'price': 'float64', 'freight_value': 'float64'}`

### `olist_order_payments_dataset.csv`
- **Primary Key:** `order_id, payment_sequential` (PK duplicates: 0)
- **Missing Values by Column:** `None`
- **Invalid / Edge-Case Records:** 9 zero-value payment rows; 3 not_defined payment_type rows.
- **Data Types:** `{'order_id': 'str', 'payment_sequential': 'int64', 'payment_type': 'str', 'payment_installments': 'int64', 'payment_value': 'float64'}`

### `olist_order_reviews_dataset.csv`
- **Primary Key:** `review_id, order_id` (PK duplicates: 0)
- **Missing Values by Column:** `{'review_comment_title': 87656, 'review_comment_message': 58247}`
- **Invalid / Edge-Case Records:** 814 shared review_ids across orders and 551 multi-review orders; 0 duplicates on composite (review_id, order_id).
- **Data Types:** `{'review_id': 'str', 'order_id': 'str', 'review_score': 'int64', 'review_comment_title': 'str', 'review_comment_message': 'str', 'review_creation_date': 'str', 'review_answer_timestamp': 'str'}`

### `olist_products_dataset.csv`
- **Primary Key:** `product_id` (PK duplicates: 0)
- **Missing Values by Column:** `{'product_category_name': 610, 'product_name_lenght': 610, 'product_description_lenght': 610, 'product_photos_qty': 610, 'product_weight_g': 2, 'product_length_cm': 2, 'product_height_cm': 2, 'product_width_cm': 2}`
- **Invalid / Edge-Case Records:** 610 products missing category/metadata; 2 missing physical dimensions; untranslated categories: ['pc_gamer', 'portateis_cozinha_e_preparadores_de_alimentos'].
- **Data Types:** `{'product_id': 'str', 'product_category_name': 'str', 'product_name_lenght': 'float64', 'product_description_lenght': 'float64', 'product_photos_qty': 'float64', 'product_weight_g': 'float64', 'product_length_cm': 'float64', 'product_height_cm': 'float64', 'product_width_cm': 'float64'}`

### `olist_sellers_dataset.csv`
- **Primary Key:** `seller_id` (PK duplicates: 0)
- **Missing Values by Column:** `None`
- **Invalid / Edge-Case Records:** 7 sellers reference zip prefixes absent in geolocation CSV (resolved via fallback DimGeography rows).
- **Data Types:** `{'seller_id': 'str', 'seller_zip_code_prefix': 'str', 'seller_city': 'str', 'seller_state': 'str'}`

### `olist_geolocation_dataset.csv`
- **Primary Key:** `None (coordinate sample log)` (PK duplicates: 0)
- **Missing Values by Column:** `None`
- **Invalid / Edge-Case Records:** 29 coordinates outside Brazil bounding box; 261,831 exact duplicate rows.
- **Data Types:** `{'geolocation_zip_code_prefix': 'str', 'geolocation_lat': 'float64', 'geolocation_lng': 'float64', 'geolocation_city': 'str', 'geolocation_state': 'str'}`

### `product_category_name_translation.csv`
- **Primary Key:** `product_category_name` (PK duplicates: 0)
- **Missing Values by Column:** `None`
- **Invalid / Edge-Case Records:** All 71 base rows valid; 2 categories in products CSV missing from base mapping.
- **Data Types:** `{'product_category_name': 'str', 'product_category_name_english': 'str'}`

## 3. Post-Cleaning Star Schema Validation

- **All Primary Keys Unique:** `True`
- **All Foreign Keys Zero-Orphan:** `True`

| Star Schema Table | Cleaned Rows | PK Column | PK Unique |
|---|---:|---|---|
| `DimCustomer` | 99,441 | `customer_id` | True |
| `DimProduct` | 32,951 | `product_id` | True |
| `DimSeller` | 3,095 | `seller_id` | True |
| `DimDate` | 791 | `date_key` | True |
| `DimGeography` | 19,174 | `geography_key` | True |
| `DimOrderStatus` | 8 | `order_status_key` | True |
| `FactSales` | 112,650 | `sales_key` | True |
| `FactPayments` | 103,886 | `payment_key` | True |
| `FactReviews` | 99,224 | `review_key` | True |
| `FactOrders` | 99,441 | `order_id` | True |

### Foreign Key Referential Integrity Checks

- `FactSales.customer_id -> DimCustomer`: **0** orphan records
- `FactSales.product_id -> DimProduct`: **0** orphan records
- `FactSales.seller_id -> DimSeller`: **0** orphan records
- `FactSales.date_key -> DimDate`: **0** orphan records
- `FactSales.geography_key -> DimGeography`: **0** orphan records
- `FactSales.order_status_key -> DimOrderStatus`: **0** orphan records
- `FactPayments.customer_id -> DimCustomer`: **0** orphan records
- `FactPayments.date_key -> DimDate`: **0** orphan records
- `FactReviews.customer_id -> DimCustomer`: **0** orphan records
- `FactReviews.date_key -> DimDate`: **0** orphan records
- `FactReviews.review_creation_date_key -> DimDate`: **0** orphan records
- `DimCustomer.geography_key -> DimGeography`: **0** orphan records
- `DimSeller.geography_key -> DimGeography`: **0** orphan records
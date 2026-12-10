# Star Schema, Entity-Relationship Model & Double-Counting Prevention

## 1. Entity-Relationship (ER) Diagram (Normalized Operational Source)

```mermaid
erDiagram
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_PAYMENTS : paid_via
    ORDERS ||--o{ ORDER_REVIEWS : receives
    CUSTOMERS ||--|| ORDERS : places
    PRODUCTS ||--o{ ORDER_ITEMS : sold_in
    SELLERS ||--o{ ORDER_ITEMS : fulfills
    PRODUCT_CATEGORY_TRANSLATION ||--o{ PRODUCTS : translates
    GEOLOCATION }o--|| CUSTOMERS : locates
    GEOLOCATION }o--|| SELLERS : locates
```

## 2. Power BI Star Schema Diagram (Conformed Kimball Model)

```mermaid
flowchart LR
    DC["DimCustomer (99,441 rows | PK: customer_id)"] -->|1 : *| FS["FactSales (112,650 rows | Grain: order_item)"]
    DP["DimProduct (32,951 rows | PK: product_id)"] -->|1 : *| FS
    DS["DimSeller (3,095 rows | PK: seller_id)"] -->|1 : *| FS
    DD["DimDate (791 rows | PK: date_key)"] -->|1 : *| FS
    DG["DimGeography (19,174 rows | PK: geography_key)"] -->|1 : *| FS
    DOS["DimOrderStatus (8 rows | PK: order_status_key)"] -->|1 : *| FS

    DC -->|1 : *| FP["FactPayments (103,886 rows | Grain: order_payment)"]
    DD -->|1 : *| FP
    DG -->|1 : *| FP
    DOS -->|1 : *| FP

    DC -->|1 : *| FR["FactReviews (99,224 rows | Grain: review_order)"]
    DD -->|1 : *| FR
    DG -->|1 : *| FR
    DOS -->|1 : *| FR

    DC -->|1 : *| FO["FactOrders (99,441 rows | Grain: order_id)"]
    DD -->|1 : *| FO
    DG -->|1 : *| FO
    DOS -->|1 : *| FO
```

## 3. Relationship Matrix & Filter Propagation

| From (Many) | To (One) | Cardinality | Cross-Filter Direction | Active |
|---|---|---|---|---|
| `FactSales[customer_id]` | `DimCustomer[customer_id]` | Many-to-One (`*:1`) | Single | Yes |
| `FactSales[product_id]` | `DimProduct[product_id]` | Many-to-One (`*:1`) | Single | Yes |
| `FactSales[seller_id]` | `DimSeller[seller_id]` | Many-to-One (`*:1`) | Single | Yes |
| `FactSales[date_key]` | `DimDate[date_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactSales[geography_key]` | `DimGeography[geography_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactSales[order_status_key]` | `DimOrderStatus[order_status_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactPayments[customer_id]` | `DimCustomer[customer_id]` | Many-to-One (`*:1`) | Single | Yes |
| `FactPayments[date_key]` | `DimDate[date_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactPayments[geography_key]` | `DimGeography[geography_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactPayments[order_status_key]` | `DimOrderStatus[order_status_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactReviews[customer_id]` | `DimCustomer[customer_id]` | Many-to-One (`*:1`) | Single | Yes |
| `FactReviews[date_key]` | `DimDate[date_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactReviews[review_creation_date_key]` | `DimDate[date_key]` | Many-to-One (`*:1`) | Single | **No** (Role-playing via `USERELATIONSHIP`) |
| `FactReviews[geography_key]` | `DimGeography[geography_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactReviews[order_status_key]` | `DimOrderStatus[order_status_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactOrders[customer_id]` | `DimCustomer[customer_id]` | Many-to-One (`*:1`) | Single | Yes |
| `FactOrders[date_key]` | `DimDate[date_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactOrders[geography_key]` | `DimGeography[geography_key]` | Many-to-One (`*:1`) | Single | Yes |
| `FactOrders[order_status_key]` | `DimOrderStatus[order_status_key]` | Many-to-One (`*:1`) | Single | Yes |

> [!IMPORTANT]
> **Why `DimCustomer` and `DimSeller` do NOT have active relationships directly to `DimGeography` in Power BI:**
> Because `FactSales`, `FactPayments`, `FactReviews`, and `FactOrders` already connect directly to `DimGeography` via `geography_key`, adding an active `DimCustomer -> DimGeography` relationship would create an ambiguous filter path in Power BI. Keep `DimGeography` directly connected to the fact tables (pure Star Schema, zero snowflaking).

## 4. Preventing Double Counting (Fan-Out Trap Mitigation)

In the Olist dataset, one `order_id` can have:
- **Multiple order items** (e.g., 3 items in `FactSales`)
- **Multiple payment installments/methods** (e.g., voucher + credit card in `FactPayments`)
- **Multiple reviews** (551 orders have >1 review in `FactReviews`)

Joining these three tables directly on `order_id` produces a **Cartesian product (M x N x K fan-out)** that inflates revenue and payment totals.

**Our Architecture Eliminates Double Counting in Three Layers:**
1. **Power BI Star Schema:** Separate fact tables share conformed dimensions (`DimDate`, `DimCustomer`, `DimOrderStatus`, `DimGeography`) with single-direction (`*:1`) filtering. Facts never filter each other.
2. **MySQL Analytical Views (`sql/02_views_mysql.sql`):** Every cross-fact view (`vw_order_level_summary`, `vw_category_performance`) aggregates each fact independently in CTEs to `order_id` before joining.
3. **Product-Category Review Attribution:** When computing category review scores, distinct `(order_id, product_category)` pairs are extracted from `FactSales` before joining to `FactReviews`, preventing multi-item orders from over-weighting a review.

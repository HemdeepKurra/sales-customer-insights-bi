-- =============================================================================
-- Olist Sales & Customer Insights - Power BI Compatible Star Schema (MySQL 8.0)
-- =============================================================================
-- Granularity Rules:
--   DimGeography   : 1 row per 5-digit zip_code_prefix (19,179 rows)
--   DimOrderStatus : 1 row per order_status (8 rows)
--   DimDate        : 1 row per calendar day 2016-09-01..2018-10-31 (791 rows)
--   DimProduct     : 1 row per product_id (32,951 rows)
--   DimSeller      : 1 row per seller_id (3,095 rows)
--   DimCustomer    : 1 row per customer_id (99,441 rows; maps to 96,096 customer_unique_id)
--   FactSales      : 1 row per (order_id, order_item_id) (112,650 rows)
--   FactPayments   : 1 row per (order_id, payment_sequential) (103,886 rows)
--   FactReviews    : 1 row per (review_id, order_id) (99,224 rows)
--   FactOrders     : 1 row per order_id (99,441 rows - auxiliary lifecycle header)
--   CustomerRFM    : 1 row per customer_unique_id (96,096 rows - RFM segmentation)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS olist_bi_dw
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE olist_bi_dw;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS CustomerRFM;
DROP TABLE IF EXISTS FactReviews;
DROP TABLE IF EXISTS FactPayments;
DROP TABLE IF EXISTS FactSales;
DROP TABLE IF EXISTS FactOrders;
DROP TABLE IF EXISTS DimCustomer;
DROP TABLE IF EXISTS DimSeller;
DROP TABLE IF EXISTS DimProduct;
DROP TABLE IF EXISTS DimDate;
DROP TABLE IF EXISTS DimOrderStatus;
DROP TABLE IF EXISTS DimGeography;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- DIMENSION TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE DimGeography (
    geography_key     VARCHAR(5)    NOT NULL,
    zip_code_prefix   VARCHAR(5)    NOT NULL,
    city              VARCHAR(120)  NOT NULL,
    state             CHAR(2)       NOT NULL,
    state_name        VARCHAR(60)   NOT NULL,
    region            VARCHAR(30)   NOT NULL,
    latitude          DECIMAL(10,6) NULL,
    longitude         DECIMAL(10,6) NULL,
    has_geo_coords    BOOLEAN       NOT NULL DEFAULT TRUE,
    PRIMARY KEY (geography_key),
    INDEX idx_geo_state (state),
    INDEX idx_geo_region (region)
) ENGINE=InnoDB;

CREATE TABLE DimOrderStatus (
    order_status_key     INT          NOT NULL,
    order_status         VARCHAR(30)  NOT NULL,
    status_group         VARCHAR(40)  NOT NULL,
    is_revenue_eligible  BOOLEAN      NOT NULL,
    status_description   VARCHAR(150) NOT NULL,
    PRIMARY KEY (order_status_key),
    UNIQUE KEY uk_order_status (order_status)
) ENGINE=InnoDB;

CREATE TABLE DimDate (
    date_key      INT         NOT NULL,
    full_date     DATE        NOT NULL,
    year          SMALLINT    NOT NULL,
    quarter       TINYINT     NOT NULL,
    year_quarter  VARCHAR(10) NOT NULL,
    month_number  TINYINT     NOT NULL,
    month_name    VARCHAR(15) NOT NULL,
    month_short   CHAR(3)     NOT NULL,
    year_month    CHAR(7)     NOT NULL,
    week_of_year  TINYINT     NOT NULL,
    day_of_month  TINYINT     NOT NULL,
    day_of_week   TINYINT     NOT NULL,
    day_name      VARCHAR(15) NOT NULL,
    is_weekend    BOOLEAN     NOT NULL,
    PRIMARY KEY (date_key),
    UNIQUE KEY uk_full_date (full_date),
    INDEX idx_date_ym (year_month),
    INDEX idx_date_yq (year, quarter)
) ENGINE=InnoDB;

CREATE TABLE DimProduct (
    product_id                 VARCHAR(64)   NOT NULL,
    product_category_name_pt   VARCHAR(100)  NOT NULL,
    product_category_name_en   VARCHAR(100)  NOT NULL,
    product_category_label     VARCHAR(120)  NOT NULL,
    product_name_length        INT           NOT NULL DEFAULT 0,
    product_description_length INT           NOT NULL DEFAULT 0,
    product_photos_qty         INT           NOT NULL DEFAULT 0,
    product_weight_g           DECIMAL(10,2) NOT NULL DEFAULT 0,
    product_length_cm          DECIMAL(10,2) NOT NULL DEFAULT 0,
    product_height_cm          DECIMAL(10,2) NOT NULL DEFAULT 0,
    product_width_cm           DECIMAL(10,2) NOT NULL DEFAULT 0,
    is_category_missing        BOOLEAN       NOT NULL DEFAULT FALSE,
    is_metadata_imputed        BOOLEAN       NOT NULL DEFAULT FALSE,
    is_dimensions_imputed      BOOLEAN       NOT NULL DEFAULT FALSE,
    PRIMARY KEY (product_id),
    INDEX idx_prod_cat_en (product_category_name_en)
) ENGINE=InnoDB;

CREATE TABLE DimSeller (
    seller_id              VARCHAR(64)  NOT NULL,
    geography_key          VARCHAR(5)   NOT NULL,
    seller_zip_code_prefix VARCHAR(5)   NOT NULL,
    seller_city            VARCHAR(120) NOT NULL,
    seller_state           CHAR(2)      NOT NULL,
    seller_region          VARCHAR(30)  NOT NULL,
    PRIMARY KEY (seller_id),
    INDEX idx_seller_state (seller_state),
    CONSTRAINT fk_seller_geo FOREIGN KEY (geography_key) REFERENCES DimGeography (geography_key)
) ENGINE=InnoDB;

CREATE TABLE DimCustomer (
    customer_id              VARCHAR(64)  NOT NULL,
    customer_unique_id       VARCHAR(64)  NOT NULL,
    geography_key            VARCHAR(5)   NOT NULL,
    customer_zip_code_prefix VARCHAR(5)   NOT NULL,
    customer_city            VARCHAR(120) NOT NULL,
    customer_state           CHAR(2)      NOT NULL,
    customer_region          VARCHAR(30)  NOT NULL,
    customer_total_orders    INT          NOT NULL DEFAULT 1,
    is_repeat_customer       BOOLEAN      NOT NULL DEFAULT FALSE,
    PRIMARY KEY (customer_id),
    INDEX idx_cust_unique (customer_unique_id),
    INDEX idx_cust_state (customer_state),
    CONSTRAINT fk_cust_geo FOREIGN KEY (geography_key) REFERENCES DimGeography (geography_key)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- FACT TABLES (Conformed Star Schema - never joined directly fact-to-fact)
-- -----------------------------------------------------------------------------

CREATE TABLE FactSales (
    sales_key                 VARCHAR(80)   NOT NULL,
    order_id                  VARCHAR(64)   NOT NULL,
    order_item_id             INT           NOT NULL,
    customer_id               VARCHAR(64)   NOT NULL,
    product_id                VARCHAR(64)   NOT NULL,
    seller_id                 VARCHAR(64)   NOT NULL,
    date_key                  INT           NOT NULL,
    geography_key             VARCHAR(5)    NOT NULL,
    order_status_key          INT           NOT NULL,
    order_purchase_timestamp  DATETIME      NOT NULL,
    shipping_limit_date       DATETIME      NULL,
    quantity                  INT           NOT NULL DEFAULT 1,
    price                     DECIMAL(12,2) NOT NULL,
    freight_value             DECIMAL(12,2) NOT NULL,
    total_item_value          DECIMAL(12,2) NOT NULL,
    delivery_days             DECIMAL(8,2)  NULL,
    estimated_delivery_days   DECIMAL(8,2)  NULL,
    delivery_delay_days       INT           NULL,
    is_late_delivery          BOOLEAN       NULL,
    is_date_sequence_anomaly  BOOLEAN       NOT NULL DEFAULT FALSE,
    PRIMARY KEY (sales_key),
    UNIQUE KEY uk_sales_order_item (order_id, order_item_id),
    INDEX idx_sales_order (order_id),
    INDEX idx_sales_date (date_key),
    INDEX idx_sales_cust (customer_id),
    INDEX idx_sales_prod (product_id),
    INDEX idx_sales_seller (seller_id),
    INDEX idx_sales_status (order_status_key),
    CONSTRAINT fk_sales_cust   FOREIGN KEY (customer_id)      REFERENCES DimCustomer (customer_id),
    CONSTRAINT fk_sales_prod   FOREIGN KEY (product_id)       REFERENCES DimProduct (product_id),
    CONSTRAINT fk_sales_seller FOREIGN KEY (seller_id)        REFERENCES DimSeller (seller_id),
    CONSTRAINT fk_sales_date   FOREIGN KEY (date_key)         REFERENCES DimDate (date_key),
    CONSTRAINT fk_sales_geo    FOREIGN KEY (geography_key)    REFERENCES DimGeography (geography_key),
    CONSTRAINT fk_sales_status FOREIGN KEY (order_status_key) REFERENCES DimOrderStatus (order_status_key)
) ENGINE=InnoDB;

CREATE TABLE FactPayments (
    payment_key          VARCHAR(80)   NOT NULL,
    order_id             VARCHAR(64)   NOT NULL,
    payment_sequential   INT           NOT NULL,
    customer_id          VARCHAR(64)   NOT NULL,
    date_key             INT           NOT NULL,
    geography_key        VARCHAR(5)    NOT NULL,
    order_status_key     INT           NOT NULL,
    payment_type         VARCHAR(30)   NOT NULL,
    payment_installments INT           NOT NULL,
    payment_value        DECIMAL(12,2) NOT NULL,
    is_zero_payment      BOOLEAN       NOT NULL DEFAULT FALSE,
    PRIMARY KEY (payment_key),
    UNIQUE KEY uk_pay_order_seq (order_id, payment_sequential),
    INDEX idx_pay_order (order_id),
    INDEX idx_pay_date (date_key),
    INDEX idx_pay_type (payment_type),
    CONSTRAINT fk_pay_cust   FOREIGN KEY (customer_id)      REFERENCES DimCustomer (customer_id),
    CONSTRAINT fk_pay_date   FOREIGN KEY (date_key)         REFERENCES DimDate (date_key),
    CONSTRAINT fk_pay_geo    FOREIGN KEY (geography_key)    REFERENCES DimGeography (geography_key),
    CONSTRAINT fk_pay_status FOREIGN KEY (order_status_key) REFERENCES DimOrderStatus (order_status_key)
) ENGINE=InnoDB;

CREATE TABLE FactReviews (
    review_key               VARCHAR(140) NOT NULL,
    review_id                VARCHAR(64)  NOT NULL,
    order_id                 VARCHAR(64)  NOT NULL,
    customer_id              VARCHAR(64)  NOT NULL,
    date_key                 INT          NOT NULL,
    review_creation_date_key INT          NOT NULL,
    geography_key            VARCHAR(5)   NOT NULL,
    order_status_key         INT          NOT NULL,
    review_score             TINYINT      NOT NULL,
    is_negative_review       BOOLEAN      NOT NULL,
    has_comment              BOOLEAN      NOT NULL,
    review_comment_title     TEXT         NULL,
    review_comment_message   TEXT         NULL,
    review_creation_date     DATETIME     NULL,
    review_answer_timestamp  DATETIME     NULL,
    review_response_hours    DECIMAL(10,2) NULL,
    delivery_delay_days      INT          NULL,
    is_late_delivery         BOOLEAN      NULL,
    PRIMARY KEY (review_key),
    UNIQUE KEY uk_rev_order (review_id, order_id),
    INDEX idx_rev_order (order_id),
    INDEX idx_rev_date (date_key),
    INDEX idx_rev_cdate (review_creation_date_key),
    INDEX idx_rev_score (review_score),
    CONSTRAINT fk_rev_cust   FOREIGN KEY (customer_id)              REFERENCES DimCustomer (customer_id),
    CONSTRAINT fk_rev_date   FOREIGN KEY (date_key)                 REFERENCES DimDate (date_key),
    CONSTRAINT fk_rev_cdate  FOREIGN KEY (review_creation_date_key) REFERENCES DimDate (date_key),
    CONSTRAINT fk_rev_geo    FOREIGN KEY (geography_key)            REFERENCES DimGeography (geography_key),
    CONSTRAINT fk_rev_status FOREIGN KEY (order_status_key)         REFERENCES DimOrderStatus (order_status_key)
) ENGINE=InnoDB;

-- Auxiliary Order-Header Fact (preserves all 99,441 placed orders incl. 775 without items)
CREATE TABLE FactOrders (
    order_id                       VARCHAR(64)  NOT NULL,
    customer_id                    VARCHAR(64)  NOT NULL,
    date_key                       INT          NOT NULL,
    geography_key                  VARCHAR(5)   NOT NULL,
    order_status_key               INT          NOT NULL,
    order_status                   VARCHAR(30)  NOT NULL,
    has_line_items                 BOOLEAN      NOT NULL,
    order_purchase_timestamp       DATETIME     NOT NULL,
    order_approved_at              DATETIME     NULL,
    order_delivered_carrier_date   DATETIME     NULL,
    order_delivered_customer_date  DATETIME     NULL,
    order_estimated_delivery_date  DATETIME     NULL,
    delivery_days                  DECIMAL(8,2) NULL,
    estimated_delivery_days        DECIMAL(8,2) NULL,
    delivery_delay_days            INT          NULL,
    is_late_delivery               BOOLEAN      NULL,
    is_date_sequence_anomaly       BOOLEAN      NOT NULL DEFAULT FALSE,
    PRIMARY KEY (order_id),
    INDEX idx_ord_date (date_key),
    INDEX idx_ord_cust (customer_id),
    INDEX idx_ord_status (order_status_key),
    CONSTRAINT fk_ord_cust   FOREIGN KEY (customer_id)      REFERENCES DimCustomer (customer_id),
    CONSTRAINT fk_ord_date   FOREIGN KEY (date_key)         REFERENCES DimDate (date_key),
    CONSTRAINT fk_ord_geo    FOREIGN KEY (geography_key)    REFERENCES DimGeography (geography_key),
    CONSTRAINT fk_ord_status FOREIGN KEY (order_status_key) REFERENCES DimOrderStatus (order_status_key)
) ENGINE=InnoDB;

-- Analytical RFM Table (Customer-Unique Grain)
CREATE TABLE CustomerRFM (
    customer_unique_id   VARCHAR(64)   NOT NULL,
    customer_state       CHAR(2)       NOT NULL,
    customer_region      VARCHAR(30)   NOT NULL,
    first_purchase_date  DATE          NOT NULL,
    last_purchase_date   DATE          NOT NULL,
    recency_days         INT           NOT NULL,
    frequency_orders     INT           NOT NULL,
    monetary_value       DECIMAL(12,2) NOT NULL,
    r_score              TINYINT       NOT NULL,
    f_score              TINYINT       NOT NULL,
    m_score              TINYINT       NOT NULL,
    rfm_score            SMALLINT      NOT NULL,
    rfm_segment          VARCHAR(40)   NOT NULL,
    PRIMARY KEY (customer_unique_id),
    INDEX idx_rfm_segment (rfm_segment),
    INDEX idx_rfm_state (customer_state)
) ENGINE=InnoDB;

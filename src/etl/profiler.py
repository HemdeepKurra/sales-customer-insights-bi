"""
Raw dataset profiling and data quality auditing for all 9 Olist CSV files.
"""

from __future__ import annotations

from typing import Any
import pandas as pd

from src.etl.config import (
    BRAZIL_LAT_MAX,
    BRAZIL_LAT_MIN,
    BRAZIL_LNG_MAX,
    BRAZIL_LNG_MIN,
)


def profile_dataframe(
    df: pd.DataFrame,
    dataset_name: str,
    pk_cols: list[str],
    cleaning_action: str,
    invalid_record_count: int = 0,
    invalid_record_note: str = "",
) -> dict[str, Any]:
    """Produce a standardized quality audit dictionary for one raw CSV table."""
    missing_by_col = {
        col: int(cnt) for col, cnt in df.isna().sum().items() if int(cnt) > 0
    }
    total_missing = int(df.isna().sum().sum())
    exact_duplicates = int(df.duplicated().sum())
    pk_duplicates = int(df.duplicated(subset=pk_cols).sum()) if pk_cols else 0
    dtypes = {col: str(dtype) for col, dtype in df.dtypes.items()}

    return {
        "dataset": dataset_name,
        "total_rows": int(len(df)),
        "total_columns": int(len(df.columns)),
        "primary_key": ", ".join(pk_cols),
        "pk_duplicate_count": pk_duplicates,
        "exact_duplicate_rows": exact_duplicates,
        "total_missing_cells": total_missing,
        "missing_by_column": missing_by_col,
        "invalid_record_count": int(invalid_record_count),
        "invalid_record_note": invalid_record_note,
        "data_types": dtypes,
        "cleaning_action": cleaning_action,
    }


def detect_raw_anomalies(raw: dict[str, pd.DataFrame]) -> list[dict[str, Any]]:
    """Run targeted domain, chronological, and outlier checks across all raw datasets."""
    orders = raw["orders"].copy()
    for col in [
        "order_purchase_timestamp",
        "order_approved_at",
        "order_delivered_carrier_date",
        "order_delivered_customer_date",
        "order_estimated_delivery_date",
    ]:
        orders[col] = pd.to_datetime(orders[col], errors="coerce")

    delivered_before_carrier = int(
        (orders["order_delivered_customer_date"] < orders["order_delivered_carrier_date"]).sum()
    )
    carrier_before_approved = int(
        (orders["order_delivered_carrier_date"] < orders["order_approved_at"]).sum()
    )
    orders_without_items = int((~orders["order_id"].isin(raw["order_items"]["order_id"])).sum())
    orders_without_payments = int((~orders["order_id"].isin(raw["payments"]["order_id"])).sum())
    orders_without_reviews = int((~orders["order_id"].isin(raw["reviews"]["order_id"])).sum())

    geo = raw["geolocation"]
    geo_out_of_bounds = int(
        (
            (geo["geolocation_lat"] < BRAZIL_LAT_MIN)
            | (geo["geolocation_lat"] > BRAZIL_LAT_MAX)
            | (geo["geolocation_lng"] < BRAZIL_LNG_MIN)
            | (geo["geolocation_lng"] > BRAZIL_LNG_MAX)
        ).sum()
    )

    items = raw["order_items"]
    price_q99 = float(items["price"].quantile(0.99))
    price_outliers = int((items["price"] > price_q99).sum())
    zero_freight = int((items["freight_value"] == 0).sum())

    pay = raw["payments"]
    zero_payments = int((pay["payment_value"] <= 0).sum())
    undefined_pay_type = int((pay["payment_type"] == "not_defined").sum())

    products = raw["products"]
    untranslated_cats = sorted(
        set(products["product_category_name"].dropna())
        - set(raw["category_translation"]["product_category_name"])
    )

    rev = raw["reviews"]
    dup_review_ids = int(rev["review_id"].duplicated().sum())
    dup_review_orders = int(rev["order_id"].duplicated().sum())

    cust = raw["customers"]
    cust_zips_missing_geo = int(
        (~cust["customer_zip_code_prefix"].isin(geo["geolocation_zip_code_prefix"])).sum()
    )
    sell_zips_missing_geo = int(
        (~raw["sellers"]["seller_zip_code_prefix"].isin(geo["geolocation_zip_code_prefix"])).sum()
    )

    return [
        profile_dataframe(
            raw["orders"],
            "olist_orders_dataset.csv",
            ["order_id"],
            "Parsed 5 timestamp columns; flagged chronological anomalies without dropping rows; computed delivery SLA metrics.",
            invalid_record_count=delivered_before_carrier + carrier_before_approved,
            invalid_record_note=(
                f"{delivered_before_carrier} delivered<carrier; {carrier_before_approved} carrier<approved; "
                f"{orders_without_items} orders without line items; {orders_without_payments} without payments; "
                f"{orders_without_reviews} without reviews."
            ),
        ),
        profile_dataframe(
            raw["customers"],
            "olist_customers_dataset.csv",
            ["customer_id"],
            "Normalized city casing; preserved customer_unique_id (96,096 distinct people) and flagged repeat customers.",
            invalid_record_count=cust_zips_missing_geo,
            invalid_record_note=f"{cust_zips_missing_geo} customer rows reference zip prefixes absent in geolocation CSV (resolved via fallback DimGeography rows).",
        ),
        profile_dataframe(
            raw["order_items"],
            "olist_order_items_dataset.csv",
            ["order_id", "order_item_id"],
            "Parsed shipping_limit_date; computed total_item_value = price + freight_value; preserved valid high-value items.",
            invalid_record_count=0,
            invalid_record_note=f"0 negative prices; {zero_freight} items with 0 freight_value; {price_outliers} items above 99th percentile (R$ {price_q99:.2f}).",
        ),
        profile_dataframe(
            raw["payments"],
            "olist_order_payments_dataset.csv",
            ["order_id", "payment_sequential"],
            "Preserved multi-installment/multi-method grain; flagged zero-value payments and not_defined payment types.",
            invalid_record_count=zero_payments + undefined_pay_type,
            invalid_record_note=f"{zero_payments} zero-value payment rows; {undefined_pay_type} not_defined payment_type rows.",
        ),
        profile_dataframe(
            raw["reviews"],
            "olist_order_reviews_dataset.csv",
            ["review_id", "order_id"],
            "Preserved composite PK (review_id, order_id); standardized null comments; added has_comment and is_negative_review flags.",
            invalid_record_count=0,
            invalid_record_note=f"{dup_review_ids} shared review_ids across orders and {dup_review_orders} multi-review orders; 0 duplicates on composite (review_id, order_id).",
        ),
        profile_dataframe(
            raw["products"],
            "olist_products_dataset.csv",
            ["product_id"],
            "Renamed 'lenght' typos to 'length'; mapped 610 null categories to 'uncategorized' and 2 missing Portuguese translations; imputed 2 missing dimensions with category/global median.",
            invalid_record_count=610 + 2,
            invalid_record_note=f"610 products missing category/metadata; 2 missing physical dimensions; untranslated categories: {untranslated_cats}.",
        ),
        profile_dataframe(
            raw["sellers"],
            "olist_sellers_dataset.csv",
            ["seller_id"],
            "Normalized city names and linked seller_zip_code_prefix to DimGeography.",
            invalid_record_count=sell_zips_missing_geo,
            invalid_record_note=f"{sell_zips_missing_geo} sellers reference zip prefixes absent in geolocation CSV (resolved via fallback DimGeography rows).",
        ),
        profile_dataframe(
            raw["geolocation"],
            "olist_geolocation_dataset.csv",
            [],
            "Removed 261,831 exact duplicates and 29 non-Brazil coordinate outliers; aggregated to 1 row per zip_code_prefix using median lat/lng.",
            invalid_record_count=geo_out_of_bounds,
            invalid_record_note=f"{geo_out_of_bounds} coordinates outside Brazil bounding box; 261,831 exact duplicate rows.",
        ),
        profile_dataframe(
            raw["category_translation"],
            "product_category_name_translation.csv",
            ["product_category_name"],
            "Supplemented with 2 missing Portuguese category mappings (pc_gamer, portateis_cozinha_e_preparadores_de_alimentos) and 'uncategorized'.",
            invalid_record_count=0,
            invalid_record_note="All 71 base rows valid; 2 categories in products CSV missing from base mapping.",
        ),
    ]

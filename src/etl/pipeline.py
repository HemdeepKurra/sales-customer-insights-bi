"""
End-to-End Automated Data Cleaning & Star Schema Pipeline for Olist E-Commerce Data.

Outputs:
- data/processed/Dim*.csv, Fact*.csv
- data/processed/olist_bi_clean.xlsx (multi-sheet analytical workbook)
- data/processed/data_quality_report.json & .csv
- docs/DATA_QUALITY_REPORT.md
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
import numpy as np
import pandas as pd

from src.etl.config import (
    BRAZIL_LAT_MAX,
    BRAZIL_LAT_MIN,
    BRAZIL_LNG_MAX,
    BRAZIL_LNG_MIN,
    BRAZIL_STATE_REGIONS,
    DATASET_TIMEFRAME,
    DOCS_DIR,
    EXTRA_CATEGORY_TRANSLATIONS,
    ORDER_STATUS_CATALOG,
    PROCESSED_DIR,
    RAW_DIR,
)
from src.etl.profiler import detect_raw_anomalies


def load_raw_datasets(raw_dir: Path = RAW_DIR) -> dict[str, pd.DataFrame]:
    """Load all 9 raw Olist CSV files with explicit zip code string preservation."""
    return {
        "customers": pd.read_csv(
            raw_dir / "olist_customers_dataset.csv",
            dtype={"customer_zip_code_prefix": str},
        ),
        "geolocation": pd.read_csv(
            raw_dir / "olist_geolocation_dataset.csv",
            dtype={"geolocation_zip_code_prefix": str},
        ),
        "order_items": pd.read_csv(raw_dir / "olist_order_items_dataset.csv"),
        "payments": pd.read_csv(raw_dir / "olist_order_payments_dataset.csv"),
        "reviews": pd.read_csv(raw_dir / "olist_order_reviews_dataset.csv"),
        "orders": pd.read_csv(raw_dir / "olist_orders_dataset.csv"),
        "products": pd.read_csv(raw_dir / "olist_products_dataset.csv"),
        "sellers": pd.read_csv(
            raw_dir / "olist_sellers_dataset.csv",
            dtype={"seller_zip_code_prefix": str},
        ),
        "category_translation": pd.read_csv(raw_dir / "product_category_name_translation.csv"),
    }


def _normalize_zip(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.zfill(5)


def _normalize_city(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.title()


def build_dim_geography(raw: dict[str, pd.DataFrame]) -> pd.DataFrame:
    """
    Deduplicate geolocation, remove out-of-Brazil coordinate outliers, aggregate to 1 row
    per zip_code_prefix, and add fallback rows for customer/seller zips missing in geolocation.
    """
    geo = raw["geolocation"].copy()
    geo["zip_code_prefix"] = _normalize_zip(geo["geolocation_zip_code_prefix"])
    geo = geo.drop_duplicates()

    valid_mask = (
        (geo["geolocation_lat"] >= BRAZIL_LAT_MIN)
        & (geo["geolocation_lat"] <= BRAZIL_LAT_MAX)
        & (geo["geolocation_lng"] >= BRAZIL_LNG_MIN)
        & (geo["geolocation_lng"] <= BRAZIL_LNG_MAX)
    )
    geo_valid = geo[valid_mask].copy()
    geo_valid["city"] = _normalize_city(geo_valid["geolocation_city"])
    geo_valid["state"] = geo_valid["geolocation_state"].astype(str).str.strip().str.upper()

    dim_geo = (
        geo_valid.groupby("zip_code_prefix", as_index=False)
        .agg(
            latitude=("geolocation_lat", "median"),
            longitude=("geolocation_lng", "median"),
            city=("city", lambda s: s.mode().iloc[0] if not s.mode().empty else s.iloc[0]),
            state=("state", lambda s: s.mode().iloc[0] if not s.mode().empty else s.iloc[0]),
        )
    )
    dim_geo["has_geo_coords"] = True

    # Ensure 100% referential integrity for all customer & seller zip prefixes
    cust_zips = raw["customers"][
        ["customer_zip_code_prefix", "customer_city", "customer_state"]
    ].rename(
        columns={
            "customer_zip_code_prefix": "zip_code_prefix",
            "customer_city": "city",
            "customer_state": "state",
        }
    )
    sell_zips = raw["sellers"][
        ["seller_zip_code_prefix", "seller_city", "seller_state"]
    ].rename(
        columns={
            "seller_zip_code_prefix": "zip_code_prefix",
            "seller_city": "city",
            "seller_state": "state",
        }
    )
    all_ref_zips = pd.concat([cust_zips, sell_zips], ignore_index=True)
    all_ref_zips["zip_code_prefix"] = _normalize_zip(all_ref_zips["zip_code_prefix"])
    all_ref_zips["city"] = _normalize_city(all_ref_zips["city"])
    all_ref_zips["state"] = all_ref_zips["state"].astype(str).str.strip().str.upper()

    missing_zips = all_ref_zips[
        ~all_ref_zips["zip_code_prefix"].isin(dim_geo["zip_code_prefix"])
    ].drop_duplicates(subset=["zip_code_prefix"])

    if not missing_zips.empty:
        # Compute state-level centroid fallback for plotting while flagging has_geo_coords=False
        state_centroids = (
            dim_geo.groupby("state", as_index=False)[["latitude", "longitude"]].median()
        )
        fallback = missing_zips.merge(state_centroids, on="state", how="left")
        fallback["has_geo_coords"] = False
        dim_geo = pd.concat(
            [dim_geo, fallback[dim_geo.columns]], ignore_index=True
        )

    dim_geo["geography_key"] = dim_geo["zip_code_prefix"]
    dim_geo["state_name"] = dim_geo["state"].map(
        lambda st: BRAZIL_STATE_REGIONS.get(st, (st, "Unknown"))[0]
    )
    dim_geo["region"] = dim_geo["state"].map(
        lambda st: BRAZIL_STATE_REGIONS.get(st, (st, "Unknown"))[1]
    )
    dim_geo["latitude"] = dim_geo["latitude"].round(6)
    dim_geo["longitude"] = dim_geo["longitude"].round(6)

    cols = [
        "geography_key",
        "zip_code_prefix",
        "city",
        "state",
        "state_name",
        "region",
        "latitude",
        "longitude",
        "has_geo_coords",
    ]
    return dim_geo[cols].sort_values("geography_key").reset_index(drop=True)


def build_dim_order_status() -> pd.DataFrame:
    """Create the Order Status lookup dimension."""
    return pd.DataFrame(
        ORDER_STATUS_CATALOG,
        columns=[
            "order_status_key",
            "order_status",
            "status_group",
            "is_revenue_eligible",
            "status_description",
        ],
    )


def build_dim_date(orders_df: pd.DataFrame, reviews_df: pd.DataFrame) -> pd.DataFrame:
    """Build a contiguous daily calendar dimension covering all order and review dates."""
    order_dates = pd.to_datetime(orders_df["order_purchase_timestamp"]).dt.normalize()
    review_dates = pd.to_datetime(reviews_df["review_creation_date"]).dt.normalize()
    min_date = min(order_dates.min(), review_dates.min()).replace(day=1)
    max_date = max(order_dates.max(), review_dates.max()) + pd.offsets.MonthEnd(0)

    dates = pd.date_range(start=min_date, end=max_date, freq="D")
    dim_date = pd.DataFrame({"full_date": dates})
    dim_date["date_key"] = dim_date["full_date"].dt.strftime("%Y%m%d").astype(int)
    dim_date["year"] = dim_date["full_date"].dt.year
    dim_date["quarter"] = dim_date["full_date"].dt.quarter
    dim_date["year_quarter"] = (
        dim_date["year"].astype(str) + "-Q" + dim_date["quarter"].astype(str)
    )
    dim_date["month_number"] = dim_date["full_date"].dt.month
    dim_date["month_name"] = dim_date["full_date"].dt.strftime("%B")
    dim_date["month_short"] = dim_date["full_date"].dt.strftime("%b")
    dim_date["year_month"] = dim_date["full_date"].dt.strftime("%Y-%m")
    dim_date["week_of_year"] = dim_date["full_date"].dt.isocalendar().week.astype(int)
    dim_date["day_of_month"] = dim_date["full_date"].dt.day
    dim_date["day_of_week"] = dim_date["full_date"].dt.day_of_week + 1  # Mon=1..Sun=7
    dim_date["day_name"] = dim_date["full_date"].dt.strftime("%A")
    dim_date["is_weekend"] = dim_date["day_of_week"].isin([6, 7])
    dim_date["full_date"] = dim_date["full_date"].dt.strftime("%Y-%m-%d")

    cols = [
        "date_key",
        "full_date",
        "year",
        "quarter",
        "year_quarter",
        "month_number",
        "month_name",
        "month_short",
        "year_month",
        "week_of_year",
        "day_of_month",
        "day_of_week",
        "day_name",
        "is_weekend",
    ]
    return dim_date[cols]


def build_dim_product(raw: dict[str, pd.DataFrame]) -> pd.DataFrame:
    """Clean products, fix typo columns, translate all categories, and impute missing specs."""
    prod = raw["products"].copy()
    trans = raw["category_translation"].copy()

    # Combine base translation table with documented missing translations
    extra_df = pd.DataFrame(
        list(EXTRA_CATEGORY_TRANSLATIONS.items()),
        columns=["product_category_name", "product_category_name_english"],
    )
    trans_full = pd.concat([trans, extra_df], ignore_index=True).drop_duplicates(
        subset=["product_category_name"]
    )

    prod = prod.rename(
        columns={
            "product_name_lenght": "product_name_length",
            "product_description_lenght": "product_description_length",
        }
    )

    prod["is_category_missing"] = prod["product_category_name"].isna()
    prod["product_category_name_pt"] = prod["product_category_name"].fillna("uncategorized")
    prod = prod.merge(
        trans_full,
        left_on="product_category_name_pt",
        right_on="product_category_name",
        how="left",
    )
    prod["product_category_name_en"] = np.where(
        prod["product_category_name_pt"] == "uncategorized",
        "uncategorized",
        prod["product_category_name_english"].fillna(prod["product_category_name_pt"]),
    )
    prod["product_category_label"] = (
        prod["product_category_name_en"].str.replace("_", " ").str.title()
    )

    # Metadata imputation flags (610 products have null name/desc/photos)
    meta_cols = ["product_name_length", "product_description_length", "product_photos_qty"]
    prod["is_metadata_imputed"] = prod[meta_cols].isna().any(axis=1)
    for c in meta_cols:
        prod[c] = prod[c].fillna(0).astype(int)

    # Physical dimension imputation (2 products missing weight/dimensions -> median)
    dim_cols = [
        "product_weight_g",
        "product_length_cm",
        "product_height_cm",
        "product_width_cm",
    ]
    prod["is_dimensions_imputed"] = prod[dim_cols].isna().any(axis=1)
    for c in dim_cols:
        prod[c] = prod[c].fillna(prod[c].median())

    cols = [
        "product_id",
        "product_category_name_pt",
        "product_category_name_en",
        "product_category_label",
        "product_name_length",
        "product_description_length",
        "product_photos_qty",
        "product_weight_g",
        "product_length_cm",
        "product_height_cm",
        "product_width_cm",
        "is_category_missing",
        "is_metadata_imputed",
        "is_dimensions_imputed",
    ]
    return prod[cols].sort_values("product_id").reset_index(drop=True)


def build_dim_seller(raw: dict[str, pd.DataFrame]) -> pd.DataFrame:
    """Clean sellers and attach geography_key + region."""
    sell = raw["sellers"].copy()
    sell["seller_zip_code_prefix"] = _normalize_zip(sell["seller_zip_code_prefix"])
    sell["geography_key"] = sell["seller_zip_code_prefix"]
    sell["seller_city"] = _normalize_city(sell["seller_city"])
    sell["seller_state"] = sell["seller_state"].astype(str).str.strip().str.upper()
    sell["seller_region"] = sell["seller_state"].map(
        lambda st: BRAZIL_STATE_REGIONS.get(st, (st, "Unknown"))[1]
    )
    cols = [
        "seller_id",
        "geography_key",
        "seller_zip_code_prefix",
        "seller_city",
        "seller_state",
        "seller_region",
    ]
    return sell[cols].sort_values("seller_id").reset_index(drop=True)


def clean_orders_base(
    raw: dict[str, pd.DataFrame], dim_order_status: pd.DataFrame
) -> pd.DataFrame:
    """Parse order timestamps, flag chronological anomalies, and derive delivery SLAs."""
    orders = raw["orders"].copy()
    ts_cols = [
        "order_purchase_timestamp",
        "order_approved_at",
        "order_delivered_carrier_date",
        "order_delivered_customer_date",
        "order_estimated_delivery_date",
    ]
    for col in ts_cols:
        orders[col] = pd.to_datetime(orders[col], errors="coerce")

    orders = orders.merge(
        dim_order_status[["order_status", "order_status_key"]],
        on="order_status",
        how="left",
    )

    orders["date_key"] = (
        orders["order_purchase_timestamp"].dt.strftime("%Y%m%d").astype(int)
    )
    orders["is_date_sequence_anomaly"] = (
        (orders["order_delivered_customer_date"] < orders["order_delivered_carrier_date"])
        | (orders["order_delivered_carrier_date"] < orders["order_approved_at"])
    ).fillna(False)

    # Delivery metrics in fractional days (calendar difference for SLA evaluation)
    delivered_mask = (
        (orders["order_status"] == "delivered")
        & orders["order_delivered_customer_date"].notna()
    )
    orders["delivery_days"] = np.where(
        delivered_mask,
        (
            orders["order_delivered_customer_date"] - orders["order_purchase_timestamp"]
        ).dt.total_seconds()
        / 86400.0,
        np.nan,
    )
    orders["estimated_delivery_days"] = (
        orders["order_estimated_delivery_date"] - orders["order_purchase_timestamp"]
    ).dt.total_seconds() / 86400.0

    # Delay in days (positive = delivered after estimated date; <=0 = on-time or early)
    orders["delivery_delay_days"] = np.where(
        delivered_mask,
        (
            orders["order_delivered_customer_date"].dt.normalize()
            - orders["order_estimated_delivery_date"].dt.normalize()
        ).dt.days,
        np.nan,
    )
    orders["is_late_delivery"] = np.where(
        delivered_mask,
        orders["order_delivered_customer_date"] > orders["order_estimated_delivery_date"],
        np.nan,
    )
    return orders


def build_dim_customer(
    raw: dict[str, pd.DataFrame], orders_clean: pd.DataFrame
) -> pd.DataFrame:
    """Clean customers, compute true person-level order count & repeat customer flag."""
    cust = raw["customers"].copy()
    cust["customer_zip_code_prefix"] = _normalize_zip(cust["customer_zip_code_prefix"])
    cust["geography_key"] = cust["customer_zip_code_prefix"]
    cust["customer_city"] = _normalize_city(cust["customer_city"])
    cust["customer_state"] = cust["customer_state"].astype(str).str.strip().str.upper()
    cust["customer_region"] = cust["customer_state"].map(
        lambda st: BRAZIL_STATE_REGIONS.get(st, (st, "Unknown"))[1]
    )

    cust_orders = orders_clean[["order_id", "customer_id"]].merge(
        cust[["customer_id", "customer_unique_id"]], on="customer_id", how="left"
    )
    order_counts = (
        cust_orders.groupby("customer_unique_id")["order_id"]
        .nunique()
        .rename("customer_total_orders")
        .reset_index()
    )
    cust = cust.merge(order_counts, on="customer_unique_id", how="left")
    cust["customer_total_orders"] = cust["customer_total_orders"].fillna(1).astype(int)
    cust["is_repeat_customer"] = cust["customer_total_orders"] >= 2

    cols = [
        "customer_id",
        "customer_unique_id",
        "geography_key",
        "customer_zip_code_prefix",
        "customer_city",
        "customer_state",
        "customer_region",
        "customer_total_orders",
        "is_repeat_customer",
    ]
    return cust[cols].sort_values("customer_id").reset_index(drop=True)


def build_fact_sales(
    raw: dict[str, pd.DataFrame],
    orders_clean: pd.DataFrame,
    dim_customer: pd.DataFrame,
) -> pd.DataFrame:
    """Build FactSales at order-item grain (order_id, order_item_id)."""
    items = raw["order_items"].copy()
    items["shipping_limit_date"] = pd.to_datetime(items["shipping_limit_date"], errors="coerce")
    items["price"] = items["price"].round(2)
    items["freight_value"] = items["freight_value"].round(2)
    items["total_item_value"] = (items["price"] + items["freight_value"]).round(2)
    items["quantity"] = 1

    ord_cols = [
        "order_id",
        "customer_id",
        "order_status_key",
        "date_key",
        "order_purchase_timestamp",
        "delivery_days",
        "estimated_delivery_days",
        "delivery_delay_days",
        "is_late_delivery",
        "is_date_sequence_anomaly",
    ]
    fact = items.merge(orders_clean[ord_cols], on="order_id", how="left")
    fact = fact.merge(
        dim_customer[["customer_id", "geography_key"]], on="customer_id", how="left"
    )
    fact["sales_key"] = fact["order_id"] + "-" + fact["order_item_id"].astype(str)

    # Format timestamps cleanly as ISO strings for CSV/SQL portability
    fact["order_purchase_timestamp"] = fact["order_purchase_timestamp"].dt.strftime(
        "%Y-%m-%d %H:%M:%S"
    )
    fact["shipping_limit_date"] = fact["shipping_limit_date"].dt.strftime("%Y-%m-%d %H:%M:%S")
    fact["delivery_days"] = fact["delivery_days"].round(2)
    fact["estimated_delivery_days"] = fact["estimated_delivery_days"].round(2)

    cols = [
        "sales_key",
        "order_id",
        "order_item_id",
        "customer_id",
        "product_id",
        "seller_id",
        "date_key",
        "geography_key",
        "order_status_key",
        "order_purchase_timestamp",
        "shipping_limit_date",
        "quantity",
        "price",
        "freight_value",
        "total_item_value",
        "delivery_days",
        "estimated_delivery_days",
        "delivery_delay_days",
        "is_late_delivery",
        "is_date_sequence_anomaly",
    ]
    return fact[cols].sort_values(["order_id", "order_item_id"]).reset_index(drop=True)


def build_fact_payments(
    raw: dict[str, pd.DataFrame],
    orders_clean: pd.DataFrame,
    dim_customer: pd.DataFrame,
) -> pd.DataFrame:
    """Build FactPayments at (order_id, payment_sequential) grain."""
    pay = raw["payments"].copy()
    pay["payment_key"] = pay["order_id"] + "-" + pay["payment_sequential"].astype(str)
    pay["payment_type"] = pay["payment_type"].astype(str).str.strip().str.lower()
    pay["payment_value"] = pay["payment_value"].round(2)
    pay["is_zero_payment"] = pay["payment_value"] <= 0

    fact = pay.merge(
        orders_clean[["order_id", "customer_id", "date_key", "order_status_key"]],
        on="order_id",
        how="left",
    ).merge(dim_customer[["customer_id", "geography_key"]], on="customer_id", how="left")

    cols = [
        "payment_key",
        "order_id",
        "payment_sequential",
        "customer_id",
        "date_key",
        "geography_key",
        "order_status_key",
        "payment_type",
        "payment_installments",
        "payment_value",
        "is_zero_payment",
    ]
    return fact[cols].sort_values(["order_id", "payment_sequential"]).reset_index(drop=True)


def build_fact_reviews(
    raw: dict[str, pd.DataFrame],
    orders_clean: pd.DataFrame,
    dim_customer: pd.DataFrame,
) -> pd.DataFrame:
    """Build FactReviews at composite (review_id, order_id) grain."""
    rev = raw["reviews"].copy()
    rev["review_creation_date"] = pd.to_datetime(rev["review_creation_date"], errors="coerce")
    rev["review_answer_timestamp"] = pd.to_datetime(
        rev["review_answer_timestamp"], errors="coerce"
    )
    rev["review_creation_date_key"] = (
        rev["review_creation_date"].dt.strftime("%Y%m%d").astype(int)
    )
    rev["review_response_hours"] = (
        (rev["review_answer_timestamp"] - rev["review_creation_date"]).dt.total_seconds()
        / 3600.0
    ).round(2)

    rev["review_comment_title"] = rev["review_comment_title"].fillna("").str.strip()
    rev["review_comment_message"] = rev["review_comment_message"].fillna("").str.strip()
    rev["has_comment"] = (rev["review_comment_title"] != "") | (
        rev["review_comment_message"] != ""
    )
    rev["is_negative_review"] = rev["review_score"].isin([1, 2])
    rev["review_key"] = rev["review_id"] + "-" + rev["order_id"]

    fact = rev.merge(
        orders_clean[
            [
                "order_id",
                "customer_id",
                "date_key",
                "order_status_key",
                "delivery_delay_days",
                "is_late_delivery",
            ]
        ],
        on="order_id",
        how="left",
    ).merge(dim_customer[["customer_id", "geography_key"]], on="customer_id", how="left")

    fact["review_creation_date"] = fact["review_creation_date"].dt.strftime("%Y-%m-%d %H:%M:%S")
    fact["review_answer_timestamp"] = fact["review_answer_timestamp"].dt.strftime(
        "%Y-%m-%d %H:%M:%S"
    )

    cols = [
        "review_key",
        "review_id",
        "order_id",
        "customer_id",
        "date_key",
        "review_creation_date_key",
        "geography_key",
        "order_status_key",
        "review_score",
        "is_negative_review",
        "has_comment",
        "review_comment_title",
        "review_comment_message",
        "review_creation_date",
        "review_answer_timestamp",
        "review_response_hours",
        "delivery_delay_days",
        "is_late_delivery",
    ]
    return fact[cols].sort_values(["order_id", "review_id"]).reset_index(drop=True)


def build_fact_orders(
    orders_clean: pd.DataFrame, dim_customer: pd.DataFrame, raw: dict[str, pd.DataFrame]
) -> pd.DataFrame:
    """Auxiliary order-header table preserving all 99,441 placed orders (including 775 without items)."""
    item_order_ids = set(raw["order_items"]["order_id"])
    fo = orders_clean.merge(
        dim_customer[["customer_id", "geography_key"]], on="customer_id", how="left"
    ).copy()
    fo["has_line_items"] = fo["order_id"].isin(item_order_ids)
    for col in [
        "order_purchase_timestamp",
        "order_approved_at",
        "order_delivered_carrier_date",
        "order_delivered_customer_date",
        "order_estimated_delivery_date",
    ]:
        fo[col] = fo[col].dt.strftime("%Y-%m-%d %H:%M:%S").fillna("")
    fo["delivery_days"] = fo["delivery_days"].round(2)
    fo["estimated_delivery_days"] = fo["estimated_delivery_days"].round(2)

    cols = [
        "order_id",
        "customer_id",
        "date_key",
        "geography_key",
        "order_status_key",
        "order_status",
        "has_line_items",
        "order_purchase_timestamp",
        "order_approved_at",
        "order_delivered_carrier_date",
        "order_delivered_customer_date",
        "order_estimated_delivery_date",
        "delivery_days",
        "estimated_delivery_days",
        "delivery_delay_days",
        "is_late_delivery",
        "is_date_sequence_anomaly",
    ]
    return fo[cols].sort_values("order_id").reset_index(drop=True)


def validate_star_schema(tables: dict[str, pd.DataFrame]) -> dict[str, Any]:
    """Verify PK uniqueness and 100% FK referential integrity across all star schema tables."""
    pk_checks = {
        "DimCustomer": ("customer_id", tables["DimCustomer"]["customer_id"].is_unique),
        "DimProduct": ("product_id", tables["DimProduct"]["product_id"].is_unique),
        "DimSeller": ("seller_id", tables["DimSeller"]["seller_id"].is_unique),
        "DimDate": ("date_key", tables["DimDate"]["date_key"].is_unique),
        "DimGeography": ("geography_key", tables["DimGeography"]["geography_key"].is_unique),
        "DimOrderStatus": ("order_status_key", tables["DimOrderStatus"]["order_status_key"].is_unique),
        "FactSales": ("sales_key", tables["FactSales"]["sales_key"].is_unique),
        "FactPayments": ("payment_key", tables["FactPayments"]["payment_key"].is_unique),
        "FactReviews": ("review_key", tables["FactReviews"]["review_key"].is_unique),
        "FactOrders": ("order_id", tables["FactOrders"]["order_id"].is_unique),
    }

    fk_checks = {
        "FactSales.customer_id -> DimCustomer": int(
            (~tables["FactSales"]["customer_id"].isin(tables["DimCustomer"]["customer_id"])).sum()
        ),
        "FactSales.product_id -> DimProduct": int(
            (~tables["FactSales"]["product_id"].isin(tables["DimProduct"]["product_id"])).sum()
        ),
        "FactSales.seller_id -> DimSeller": int(
            (~tables["FactSales"]["seller_id"].isin(tables["DimSeller"]["seller_id"])).sum()
        ),
        "FactSales.date_key -> DimDate": int(
            (~tables["FactSales"]["date_key"].isin(tables["DimDate"]["date_key"])).sum()
        ),
        "FactSales.geography_key -> DimGeography": int(
            (~tables["FactSales"]["geography_key"].isin(tables["DimGeography"]["geography_key"])).sum()
        ),
        "FactSales.order_status_key -> DimOrderStatus": int(
            (~tables["FactSales"]["order_status_key"].isin(tables["DimOrderStatus"]["order_status_key"])).sum()
        ),
        "FactPayments.customer_id -> DimCustomer": int(
            (~tables["FactPayments"]["customer_id"].isin(tables["DimCustomer"]["customer_id"])).sum()
        ),
        "FactPayments.date_key -> DimDate": int(
            (~tables["FactPayments"]["date_key"].isin(tables["DimDate"]["date_key"])).sum()
        ),
        "FactReviews.customer_id -> DimCustomer": int(
            (~tables["FactReviews"]["customer_id"].isin(tables["DimCustomer"]["customer_id"])).sum()
        ),
        "FactReviews.date_key -> DimDate": int(
            (~tables["FactReviews"]["date_key"].isin(tables["DimDate"]["date_key"])).sum()
        ),
        "FactReviews.review_creation_date_key -> DimDate": int(
            (~tables["FactReviews"]["review_creation_date_key"].isin(tables["DimDate"]["date_key"])).sum()
        ),
        "DimCustomer.geography_key -> DimGeography": int(
            (~tables["DimCustomer"]["geography_key"].isin(tables["DimGeography"]["geography_key"])).sum()
        ),
        "DimSeller.geography_key -> DimGeography": int(
            (~tables["DimSeller"]["geography_key"].isin(tables["DimGeography"]["geography_key"])).sum()
        ),
    }

    all_pk_valid = all(ok for _, ok in pk_checks.values())
    all_fk_valid = all(orphans == 0 for orphans in fk_checks.values())

    return {
        "all_pk_valid": all_pk_valid,
        "all_fk_valid": all_fk_valid,
        "primary_keys": {k: {"column": col, "is_unique": bool(ok)} for k, (col, ok) in pk_checks.items()},
        "foreign_key_orphans": fk_checks,
        "table_row_counts": {name: int(len(df)) for name, df in tables.items()},
    }


def write_data_quality_reports(
    raw_profiles: list[dict[str, Any]],
    validation: dict[str, Any],
    output_dir: Path = PROCESSED_DIR,
    docs_dir: Path = DOCS_DIR,
) -> None:
    """Export JSON, CSV, and Markdown Data Quality Reports."""
    output_dir.mkdir(parents=True, exist_ok=True)
    docs_dir.mkdir(parents=True, exist_ok=True)

    full_report = {
        "dataset_timeframe": DATASET_TIMEFRAME,
        "raw_dataset_profiles": raw_profiles,
        "star_schema_validation": validation,
    }
    with open(output_dir / "data_quality_report.json", "w", encoding="utf-8") as f:
        json.dump(full_report, f, indent=2)

    flat_rows = []
    for p in raw_profiles:
        flat_rows.append(
            {
                "dataset": p["dataset"],
                "total_rows": p["total_rows"],
                "total_columns": p["total_columns"],
                "primary_key": p["primary_key"],
                "pk_duplicate_count": p["pk_duplicate_count"],
                "exact_duplicate_rows": p["exact_duplicate_rows"],
                "total_missing_cells": p["total_missing_cells"],
                "invalid_record_count": p["invalid_record_count"],
                "invalid_record_note": p["invalid_record_note"],
                "cleaning_action": p["cleaning_action"],
            }
        )
    pd.DataFrame(flat_rows).to_csv(output_dir / "data_quality_report.csv", index=False)

    # Markdown report
    lines = [
        "# Data Quality & Validation Report",
        "",
        f"**Source Dataset:** Brazilian E-Commerce Public Dataset by Olist (`{DATASET_TIMEFRAME}`)",
        "**Core Principle:** No business transactions are silently deleted. All edge-case records are flagged and documented.",
        "",
        "## 1. Raw Dataset Audit Summary",
        "",
        "| Dataset | Rows | Cols | Missing Cells | Exact Dups | Invalid / Flagged | Cleaning Action |",
        "|---|---:|---:|---:|---:|---:|---|",
    ]
    for p in raw_profiles:
        lines.append(
            f"| `{p['dataset']}` | {p['total_rows']:,} | {p['total_columns']} | "
            f"{p['total_missing_cells']:,} | {p['exact_duplicate_rows']:,} | "
            f"{p['invalid_record_count']:,} | {p['cleaning_action']} |"
        )

    lines.extend(
        [
            "",
            "## 2. Detailed Anomaly & Missing Value Findings",
            "",
        ]
    )
    for p in raw_profiles:
        lines.append(f"### `{p['dataset']}`")
        lines.append(f"- **Primary Key:** `{p['primary_key'] or 'None (coordinate sample log)'}` (PK duplicates: {p['pk_duplicate_count']})")
        lines.append(f"- **Missing Values by Column:** `{p['missing_by_column'] or 'None'}`")
        lines.append(f"- **Invalid / Edge-Case Records:** {p['invalid_record_note']}")
        lines.append(f"- **Data Types:** `{p['data_types']}`")
        lines.append("")

    lines.extend(
        [
            "## 3. Post-Cleaning Star Schema Validation",
            "",
            f"- **All Primary Keys Unique:** `{validation['all_pk_valid']}`",
            f"- **All Foreign Keys Zero-Orphan:** `{validation['all_fk_valid']}`",
            "",
            "| Star Schema Table | Cleaned Rows | PK Column | PK Unique |",
            "|---|---:|---|---|",
        ]
    )
    for tname, rcount in validation["table_row_counts"].items():
        pk_info = validation["primary_keys"][tname]
        lines.append(f"| `{tname}` | {rcount:,} | `{pk_info['column']}` | {pk_info['is_unique']} |")

    lines.extend(["", "### Foreign Key Referential Integrity Checks", ""])
    for fk_name, orphans in validation["foreign_key_orphans"].items():
        lines.append(f"- `{fk_name}`: **{orphans}** orphan records")

    (docs_dir / "DATA_QUALITY_REPORT.md").write_text("\n".join(lines), encoding="utf-8")


def export_excel_workbook(
    tables: dict[str, pd.DataFrame],
    raw_profiles: list[dict[str, Any]],
    output_path: Path,
) -> None:
    """Export all cleaned star schema tables and quality summary to a multi-sheet Excel file."""
    dq_df = pd.DataFrame(
        [
            {
                "Dataset": p["dataset"],
                "Total Rows": p["total_rows"],
                "Total Cols": p["total_columns"],
                "Missing Cells": p["total_missing_cells"],
                "Exact Duplicates": p["exact_duplicate_rows"],
                "Invalid/Flagged": p["invalid_record_count"],
                "Notes": p["invalid_record_note"],
                "Cleaning Action": p["cleaning_action"],
            }
            for p in raw_profiles
        ]
    )
    with pd.ExcelWriter(
        output_path,
        engine="xlsxwriter",
        engine_kwargs={"options": {"constant_memory": True}},
    ) as writer:
        dq_df.to_excel(writer, sheet_name="DataQualitySummary", index=False)
        for name, df in tables.items():
            # Excel worksheet names max 31 chars
            sheet = name[:31]
            df.to_excel(writer, sheet_name=sheet, index=False)


def run_pipeline(export_excel: bool = True) -> dict[str, Any]:
    """Execute the full ETL pipeline and return validation metadata."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    print("Loading raw Olist CSV files...")
    raw = load_raw_datasets()

    print("Profiling raw data quality and anomalies...")
    raw_profiles = detect_raw_anomalies(raw)

    print("Building cleaned Star Schema tables...")
    dim_geography = build_dim_geography(raw)
    dim_order_status = build_dim_order_status()
    orders_clean = clean_orders_base(raw, dim_order_status)
    dim_date = build_dim_date(orders_clean, raw["reviews"])
    dim_product = build_dim_product(raw)
    dim_seller = build_dim_seller(raw)
    dim_customer = build_dim_customer(raw, orders_clean)

    fact_sales = build_fact_sales(raw, orders_clean, dim_customer)
    fact_payments = build_fact_payments(raw, orders_clean, dim_customer)
    fact_reviews = build_fact_reviews(raw, orders_clean, dim_customer)
    fact_orders = build_fact_orders(orders_clean, dim_customer, raw)

    tables = {
        "DimCustomer": dim_customer,
        "DimProduct": dim_product,
        "DimSeller": dim_seller,
        "DimDate": dim_date,
        "DimGeography": dim_geography,
        "DimOrderStatus": dim_order_status,
        "FactSales": fact_sales,
        "FactPayments": fact_payments,
        "FactReviews": fact_reviews,
        "FactOrders": fact_orders,
    }

    print("Validating primary and foreign keys...")
    validation = validate_star_schema(tables)
    if not validation["all_pk_valid"] or not validation["all_fk_valid"]:
        raise RuntimeError(f"Star schema validation failed: {validation}")

    print("Exporting cleaned CSV files...")
    for name, df in tables.items():
        df.to_csv(PROCESSED_DIR / f"{name}.csv", index=False)

    print("Writing Data Quality Reports...")
    write_data_quality_reports(raw_profiles, validation)

    if export_excel:
        print("Exporting multi-sheet Excel workbook (olist_bi_clean.xlsx)...")
        export_excel_workbook(tables, raw_profiles, PROCESSED_DIR / "olist_bi_clean.xlsx")

    print("ETL pipeline completed successfully.")
    return {"raw_profiles": raw_profiles, "validation": validation}


if __name__ == "__main__":
    run_pipeline(export_excel=True)

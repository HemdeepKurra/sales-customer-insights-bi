"""Tests verifying ETL cleaning rules, missing-value handling, duplicates, and Excel/CSV exports."""

import json
import openpyxl
import pandas as pd

from src.etl.config import (
    BRAZIL_LAT_MAX,
    BRAZIL_LAT_MIN,
    BRAZIL_LNG_MAX,
    BRAZIL_LNG_MIN,
    PROCESSED_DIR,
    RAW_DIR,
)
from src.etl.pipeline import validate_star_schema


def test_raw_csv_files_exist():
    expected = [
        "olist_customers_dataset.csv",
        "olist_geolocation_dataset.csv",
        "olist_order_items_dataset.csv",
        "olist_order_payments_dataset.csv",
        "olist_order_reviews_dataset.csv",
        "olist_orders_dataset.csv",
        "olist_products_dataset.csv",
        "olist_sellers_dataset.csv",
        "product_category_name_translation.csv",
    ]
    for fname in expected:
        assert (RAW_DIR / fname).exists(), f"Missing raw file: {fname}"


def test_processed_star_schema_integrity():
    table_names = [
        "DimCustomer",
        "DimProduct",
        "DimSeller",
        "DimDate",
        "DimGeography",
        "DimOrderStatus",
        "FactSales",
        "FactPayments",
        "FactReviews",
        "FactOrders",
    ]
    tables = {
        name: pd.read_csv(
            PROCESSED_DIR / f"{name}.csv",
            dtype={
                "geography_key": str,
                "zip_code_prefix": str,
                "customer_zip_code_prefix": str,
                "seller_zip_code_prefix": str,
            },
        )
        for name in table_names
    }
    validation = validate_star_schema(tables)
    assert validation["all_pk_valid"] is True
    assert validation["all_fk_valid"] is True
    assert all(v == 0 for v in validation["foreign_key_orphans"].values())


def test_cleaning_rules_applied_without_silent_deletions():
    dim_prod = pd.read_csv(PROCESSED_DIR / "DimProduct.csv")
    assert len(dim_prod) == 32951
    assert dim_prod["product_category_name_en"].isna().sum() == 0
    assert (dim_prod["product_category_name_en"] == "uncategorized").sum() == 610
    assert "pc_gamer" in set(dim_prod["product_category_name_en"])
    assert "kitchen_appliances_and_food_preparers" in set(dim_prod["product_category_name_en"])
    assert "product_name_length" in dim_prod.columns
    assert "product_description_length" in dim_prod.columns
    assert dim_prod[["product_weight_g", "product_length_cm", "product_height_cm", "product_width_cm"]].isna().sum().sum() == 0

    dim_geo = pd.read_csv(PROCESSED_DIR / "DimGeography.csv", dtype={"geography_key": str})
    assert dim_geo["geography_key"].is_unique
    geo_with_coords = dim_geo[dim_geo["has_geo_coords"] == True]
    assert (geo_with_coords["latitude"] >= BRAZIL_LAT_MIN).all()
    assert (geo_with_coords["latitude"] <= BRAZIL_LAT_MAX).all()
    assert (geo_with_coords["longitude"] >= BRAZIL_LNG_MIN).all()
    assert (geo_with_coords["longitude"] <= BRAZIL_LNG_MAX).all()

    fact_sales = pd.read_csv(PROCESSED_DIR / "FactSales.csv")
    assert len(fact_sales) == 112650
    assert fact_sales.duplicated(subset=["order_id", "order_item_id"]).sum() == 0

    fact_reviews = pd.read_csv(PROCESSED_DIR / "FactReviews.csv")
    assert len(fact_reviews) == 99224
    assert fact_reviews.duplicated(subset=["review_id", "order_id"]).sum() == 0


def test_exports_and_quality_reports():
    dq_json = json.loads((PROCESSED_DIR / "data_quality_report.json").read_text(encoding="utf-8"))
    assert len(dq_json["raw_dataset_profiles"]) == 9
    assert dq_json["star_schema_validation"]["all_fk_valid"] is True

    xlsx_path = PROCESSED_DIR / "olist_bi_clean.xlsx"
    assert xlsx_path.exists()
    wb = openpyxl.load_workbook(xlsx_path, read_only=True)
    for sheet in ["DataQualitySummary", "DimCustomer", "DimProduct", "DimDate", "FactSales"]:
        assert sheet in wb.sheetnames
    wb.close()

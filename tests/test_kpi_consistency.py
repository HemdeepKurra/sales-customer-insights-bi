"""Tests verifying KPI accuracy, RFM segmentation, and Web Companion JSON parity."""

import json
import pandas as pd
import pytest

from src.analytics.business_metrics import compute_canonical_kpis
from src.etl.config import PROCESSED_DIR, WEB_DATA_DIR


def test_canonical_kpis_and_web_json_parity():
    fact_sales = pd.read_csv(PROCESSED_DIR / "FactSales.csv")
    fact_orders = pd.read_csv(PROCESSED_DIR / "FactOrders.csv")
    fact_payments = pd.read_csv(PROCESSED_DIR / "FactPayments.csv")
    fact_reviews = pd.read_csv(PROCESSED_DIR / "FactReviews.csv")
    dim_customer = pd.read_csv(PROCESSED_DIR / "DimCustomer.csv")

    kpis = compute_canonical_kpis(
        fact_sales, fact_orders, fact_payments, fact_reviews, dim_customer
    )
    web_payload = json.loads((WEB_DATA_DIR / "dashboard_data.json").read_text(encoding="utf-8"))
    web_kpis = web_payload["kpis"]

    assert kpis["total_revenue"] == pytest.approx(15843553.24, abs=0.01)
    assert kpis["orders_with_items"] == 98666
    assert kpis["total_placed_orders"] == 99441
    assert kpis["total_customers"] == 96096
    assert kpis["total_quantity_sold"] == 112650
    assert kpis["avg_order_value"] == pytest.approx(160.58, abs=0.01)
    assert kpis["repeat_customer_rate"] == pytest.approx(3.12, abs=0.01)
    assert kpis["avg_review_score"] == pytest.approx(4.0864, abs=0.001)

    for key, val in kpis.items():
        assert web_kpis[key] == pytest.approx(val, abs=1e-4)

    # Verify packed sales cube totals match overall canonical revenue & quantity without fan-out
    sales_packed = web_payload["sales_packed"]
    assert sum(row[7] for row in sales_packed) == pytest.approx(kpis["total_revenue"], abs=0.5)
    assert sum(row[10] for row in sales_packed) == kpis["total_quantity_sold"]


def test_rfm_segmentation_completeness():
    rfm = pd.read_csv(PROCESSED_DIR / "CustomerRFM.csv")
    assert len(rfm) == 96096
    assert rfm["customer_unique_id"].is_unique
    expected_segments = {
        "Champions",
        "Loyal Customers",
        "Potential Loyalists",
        "New Customers",
        "At Risk",
        "Lost Customers",
    }
    assert set(rfm["rfm_segment"].unique()) == expected_segments
    assert rfm["monetary_value"].sum() == pytest.approx(15843553.24, abs=1.0)

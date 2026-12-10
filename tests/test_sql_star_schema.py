"""Tests verifying SQL Star Schema queries & fan-out safety against Python calculations."""

import json
import pandas as pd
import pytest

from src.db.load_mysql import load_into_sqlite
from src.etl.config import PROCESSED_DIR, WEB_DATA_DIR


def test_sql_and_python_kpi_parity(tmp_path):
    db_file = tmp_path / "olist_test.db"
    conn = load_into_sqlite(db_file, PROCESSED_DIR)

    try:
        # Q1: Core executive metrics via SQL
        row = conn.execute(
            """
            SELECT
                ROUND(SUM(total_item_value), 2) AS total_revenue,
                COUNT(*) AS qty,
                COUNT(DISTINCT order_id) AS orders_with_items,
                (SELECT COUNT(*) FROM FactOrders) AS placed_orders,
                (SELECT COUNT(DISTINCT customer_unique_id) FROM DimCustomer) AS unique_customers,
                (SELECT ROUND(AVG(review_score), 4) FROM FactReviews) AS avg_review
            FROM FactSales
            """
        ).fetchone()

        web_kpis = json.loads((WEB_DATA_DIR / "dashboard_data.json").read_text(encoding="utf-8"))["kpis"]
        assert row[0] == pytest.approx(web_kpis["total_revenue"], abs=0.05)
        assert row[1] == web_kpis["total_quantity_sold"]
        assert row[2] == web_kpis["orders_with_items"]
        assert row[3] == web_kpis["total_placed_orders"]
        assert row[4] == web_kpis["total_customers"]
        assert row[5] == pytest.approx(web_kpis["avg_review_score"], abs=0.001)

        # Q2: Repeat customer rate via SQL CTE
        repeat_pct = conn.execute(
            """
            WITH cust_orders AS (
                SELECT dc.customer_unique_id, COUNT(DISTINCT fo.order_id) AS cnt
                FROM FactOrders fo
                JOIN DimCustomer dc ON fo.customer_id = dc.customer_id
                GROUP BY dc.customer_unique_id
            )
            SELECT ROUND(SUM(CASE WHEN cnt >= 2 THEN 1.0 ELSE 0.0 END) / COUNT(*) * 100, 2)
            FROM cust_orders
            """
        ).fetchone()[0]
        assert repeat_pct == pytest.approx(web_kpis["repeat_customer_rate"], abs=0.02)

        # Q3: Fan-out-safe order summary view logic (FactSales + FactPayments + FactReviews)
        fanout_check = conn.execute(
            """
            WITH s AS (SELECT order_id, SUM(total_item_value) AS gmv FROM FactSales GROUP BY order_id),
                 p AS (SELECT order_id, SUM(payment_value) AS pay FROM FactPayments GROUP BY order_id),
                 r AS (SELECT order_id, AVG(review_score) AS rev FROM FactReviews GROUP BY order_id)
            SELECT ROUND(SUM(COALESCE(s.gmv, 0)), 2), ROUND(SUM(COALESCE(p.pay, 0)), 2)
            FROM FactOrders o
            LEFT JOIN s ON o.order_id = s.order_id
            LEFT JOIN p ON o.order_id = p.order_id
            LEFT JOIN r ON o.order_id = r.order_id
            """
        ).fetchone()
        assert fanout_check[0] == pytest.approx(web_kpis["total_revenue"], abs=0.05)
        assert fanout_check[1] == pytest.approx(web_kpis["total_payment_value"], abs=0.05)

        # Q4: RFM SQL totals match Python RFM CSV
        rfm_sql = conn.execute(
            "SELECT COUNT(*), ROUND(SUM(monetary_value), 2) FROM CustomerRFM"
        ).fetchone()
        assert rfm_sql[0] == 96096
        assert rfm_sql[1] == pytest.approx(web_kpis["total_revenue"], abs=1.0)
    finally:
        conn.close()

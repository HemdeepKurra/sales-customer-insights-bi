"""
Canonical Business KPI & Pre-Aggregated Web Companion Data Generator.

Computes exact metrics from processed Star Schema tables so Python, SQL, Power BI DAX,
and the React Web Companion share identical definitions.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
import pandas as pd

from src.etl.config import PROCESSED_DIR, WEB_DATA_DIR


def compute_canonical_kpis(
    fact_sales: pd.DataFrame,
    fact_orders: pd.DataFrame,
    fact_payments: pd.DataFrame,
    fact_reviews: pd.DataFrame,
    dim_customer: pd.DataFrame,
) -> dict[str, Any]:
    """Compute canonical executive KPIs using unified business definitions."""
    total_revenue = round(float(fact_sales["total_item_value"].sum()), 2)
    product_revenue = round(float(fact_sales["price"].sum()), 2)
    freight_revenue = round(float(fact_sales["freight_value"].sum()), 2)
    total_quantity_sold = int(len(fact_sales))
    orders_with_items = int(fact_sales["order_id"].nunique())
    total_placed_orders = int(len(fact_orders))
    total_customers = int(dim_customer["customer_unique_id"].nunique())
    avg_order_value = round(total_revenue / orders_with_items, 2) if orders_with_items else 0.0
    avg_review_score = round(float(fact_reviews["review_score"].mean()), 4)
    negative_review_pct = round(
        float(fact_reviews["is_negative_review"].mean() * 100.0), 2
    )

    cust_order_counts = (
        fact_orders.merge(
            dim_customer[["customer_id", "customer_unique_id"]], on="customer_id", how="left"
        )
        .groupby("customer_unique_id")["order_id"]
        .nunique()
    )
    repeat_customers = int((cust_order_counts >= 2).sum())
    repeat_customer_rate = round(repeat_customers / total_customers * 100.0, 2)

    delivered_orders = fact_orders[
        (fact_orders["order_status"] == "delivered") & fact_orders["delivery_days"].notna()
    ]
    avg_delivery_days = round(float(delivered_orders["delivery_days"].mean()), 2)
    avg_delay_days = round(float(delivered_orders["delivery_delay_days"].mean()), 2)
    late_delivery_rate = round(
        float((delivered_orders["is_late_delivery"] == True).mean() * 100.0), 2
    )
    on_time_delivery_rate = round(100.0 - late_delivery_rate, 2)

    total_payment_value = round(float(fact_payments["payment_value"].sum()), 2)
    canceled_orders = int((fact_orders["order_status"] == "canceled").sum())
    cancellation_rate = round(canceled_orders / total_placed_orders * 100.0, 2)

    return {
        "total_revenue": total_revenue,
        "product_revenue": product_revenue,
        "freight_revenue": freight_revenue,
        "total_payment_value": total_payment_value,
        "total_quantity_sold": total_quantity_sold,
        "orders_with_items": orders_with_items,
        "total_placed_orders": total_placed_orders,
        "total_customers": total_customers,
        "repeat_customers": repeat_customers,
        "repeat_customer_rate": repeat_customer_rate,
        "avg_order_value": avg_order_value,
        "avg_review_score": avg_review_score,
        "negative_review_pct": negative_review_pct,
        "avg_delivery_days": avg_delivery_days,
        "avg_delay_days": avg_delay_days,
        "late_delivery_rate": late_delivery_rate,
        "on_time_delivery_rate": on_time_delivery_rate,
        "canceled_orders": canceled_orders,
        "cancellation_rate": cancellation_rate,
    }


def export_web_companion_datasets(
    processed_dir: Path = PROCESSED_DIR,
    web_data_dir: Path = WEB_DATA_DIR,
) -> dict[str, Any]:
    """
    Generate compact, filterable JSON datasets for the React Web Companion
    derived 100% from real cleaned Olist tables (order-level + product/category/state/RFM).
    """
    web_data_dir.mkdir(parents=True, exist_ok=True)

    fact_sales = pd.read_csv(processed_dir / "FactSales.csv")
    fact_orders = pd.read_csv(processed_dir / "FactOrders.csv")
    fact_payments = pd.read_csv(processed_dir / "FactPayments.csv")
    fact_reviews = pd.read_csv(processed_dir / "FactReviews.csv")
    dim_customer = pd.read_csv(processed_dir / "DimCustomer.csv")
    dim_product = pd.read_csv(processed_dir / "DimProduct.csv")
    dim_seller = pd.read_csv(processed_dir / "DimSeller.csv")
    dim_date = pd.read_csv(processed_dir / "DimDate.csv")
    dim_status = pd.read_csv(processed_dir / "DimOrderStatus.csv")
    rfm = pd.read_csv(processed_dir / "CustomerRFM.csv")
    cohort = pd.read_csv(processed_dir / "CohortRetention.csv")
    with open(processed_dir / "data_quality_report.json", "r", encoding="utf-8") as f:
        dq_report = json.load(f)

    kpis = compute_canonical_kpis(
        fact_sales, fact_orders, fact_payments, fact_reviews, dim_customer
    )

    # Order-item enriched slim records for real dynamic client-side slicing
    # Aggregate to (year_month, customer_state, order_status, category_label, primary_payment_type)
    # so the web app can instantaneously slice 112k items by Date/Year/Month/State/Category/Status/PaymentType!
    primary_pay = (
        fact_payments.sort_values(["order_id", "payment_value"], ascending=[True, False])
        .drop_duplicates("order_id")[["order_id", "payment_type"]]
    )
    order_rev = (
        fact_reviews.groupby("order_id", as_index=False)
        .agg(review_score=("review_score", "mean"), rev_cnt=("review_id", "count"))
    )

    sales_enriched = (
        fact_sales.merge(dim_date[["date_key", "year", "month_number", "year_month"]], on="date_key", how="left")
        .merge(dim_customer[["customer_id", "customer_unique_id", "customer_state", "customer_region"]], on="customer_id", how="left")
        .merge(dim_product[["product_id", "product_category_label"]], on="product_id", how="left")
        .merge(dim_status[["order_status_key", "order_status"]], on="order_status_key", how="left")
        .merge(primary_pay, on="order_id", how="left")
    )
    sales_enriched["payment_type"] = sales_enriched["payment_type"].fillna("not_defined")

    # Hypercube aggregation by (year_month, year, customer_state, customer_region, order_status, product_category_label, payment_type)
    cube = (
        sales_enriched.groupby(
            [
                "year_month",
                "year",
                "customer_state",
                "customer_region",
                "order_status",
                "product_category_label",
                "payment_type",
            ],
            as_index=False,
        )
        .agg(
            revenue=("total_item_value", "sum"),
            price_sum=("price", "sum"),
            freight_sum=("freight_value", "sum"),
            quantity=("quantity", "sum"),
            orders=("order_id", "nunique"),
            customers=("customer_unique_id", "nunique"),
            delivery_days_sum=("delivery_days", "sum"),
            delivery_days_cnt=("delivery_days", "count"),
            late_items=("is_late_delivery", lambda s: int((s == True).sum())),
        )
    )
    cube["revenue"] = cube["revenue"].round(2)
    cube["price_sum"] = cube["price_sum"].round(2)
    cube["freight_sum"] = cube["freight_sum"].round(2)
    cube["delivery_days_sum"] = cube["delivery_days_sum"].round(2)

    # Order-level monthly/status/state/review summary (includes orders without items + exact reviews)
    orders_enriched = (
        fact_orders.merge(dim_date[["date_key", "year", "year_month"]], on="date_key", how="left")
        .merge(dim_customer[["customer_id", "customer_unique_id", "customer_state", "customer_region", "is_repeat_customer"]], on="customer_id", how="left")
        .merge(primary_pay, on="order_id", how="left")
        .merge(order_rev, on="order_id", how="left")
    )
    orders_enriched["payment_type"] = orders_enriched["payment_type"].fillna("not_defined")

    order_cube = (
        orders_enriched.groupby(
            ["year_month", "year", "customer_state", "customer_region", "order_status", "payment_type"],
            as_index=False,
        )
        .agg(
            placed_orders=("order_id", "nunique"),
            unique_customers=("customer_unique_id", "nunique"),
            repeat_orders=("is_repeat_customer", lambda s: int((s == True).sum())),
            delivered_orders=("delivery_days", "count"),
            delivery_days_sum=("delivery_days", "sum"),
            est_days_sum=("estimated_delivery_days", "sum"),
            delay_days_sum=("delivery_delay_days", "sum"),
            late_orders=("is_late_delivery", lambda s: int((s == True).sum())),
            review_score_sum=("review_score", "sum"),
            reviewed_orders=("review_score", "count"),
            negative_reviews=("review_score", lambda s: int((s <= 2).sum())),
        )
    )

    # Top 50 Products table
    top_products = (
        fact_sales.merge(dim_product[["product_id", "product_category_label"]], on="product_id", how="left")
        .groupby(["product_id", "product_category_label"], as_index=False)
        .agg(
            units_sold=("quantity", "sum"),
            orders=("order_id", "nunique"),
            revenue=("total_item_value", "sum"),
            avg_price=("price", "mean"),
        )
        .sort_values("revenue", ascending=False)
        .head(50)
    )
    top_products["revenue"] = top_products["revenue"].round(2)
    top_products["avg_price"] = top_products["avg_price"].round(2)

    # Category summary (all 74 categories with review score)
    cat_sales = (
        fact_sales.merge(dim_product[["product_id", "product_category_label"]], on="product_id", how="left")
        .groupby("product_category_label", as_index=False)
        .agg(
            units_sold=("quantity", "sum"),
            orders=("order_id", "nunique"),
            revenue=("total_item_value", "sum"),
            product_revenue=("price", "sum"),
            avg_price=("price", "mean"),
        )
    )
    cat_rev = (
        fact_sales.merge(dim_product[["product_id", "product_category_label"]], on="product_id", how="left")[
            ["order_id", "product_category_label"]
        ]
        .drop_duplicates()
        .merge(fact_reviews[["order_id", "review_score", "is_negative_review"]], on="order_id", how="inner")
        .groupby("product_category_label", as_index=False)
        .agg(
            avg_review_score=("review_score", "mean"),
            review_count=("review_score", "count"),
            negative_review_pct=("is_negative_review", lambda s: round(float(s.mean() * 100), 2)),
        )
    )
    categories = cat_sales.merge(cat_rev, on="product_category_label", how="left")
    categories["revenue"] = categories["revenue"].round(2)
    categories["product_revenue"] = categories["product_revenue"].round(2)
    categories["avg_price"] = categories["avg_price"].round(2)
    categories["avg_review_score"] = categories["avg_review_score"].round(2)
    categories["revenue_share_pct"] = (categories["revenue"] / categories["revenue"].sum() * 100).round(2)
    categories = categories.sort_values("revenue", ascending=False)

    # Top 50 Customers
    top_customers = rfm.head(50).copy()

    # RFM Segment Summary
    rfm_summary = (
        rfm.groupby("rfm_segment", as_index=False)
        .agg(
            customer_count=("customer_unique_id", "count"),
            avg_recency_days=("recency_days", "mean"),
            avg_frequency=("frequency_orders", "mean"),
            avg_monetary=("monetary_value", "mean"),
            total_revenue=("monetary_value", "sum"),
        )
        .sort_values("total_revenue", ascending=False)
    )
    rfm_summary["customer_share_pct"] = (rfm_summary["customer_count"] / rfm_summary["customer_count"].sum() * 100).round(2)
    rfm_summary["revenue_share_pct"] = (rfm_summary["total_revenue"] / rfm_summary["total_revenue"].sum() * 100).round(2)
    rfm_summary["avg_recency_days"] = rfm_summary["avg_recency_days"].round(1)
    rfm_summary["avg_frequency"] = rfm_summary["avg_frequency"].round(2)
    rfm_summary["avg_monetary"] = rfm_summary["avg_monetary"].round(2)
    rfm_summary["total_revenue"] = rfm_summary["total_revenue"].round(2)

    # Customer Frequency Distribution
    freq_dist = (
        rfm["frequency_orders"]
        .apply(lambda x: "4+ Orders" if x >= 4 else f"{x} Order" if x == 1 else f"{x} Orders")
        .value_counts()
        .reset_index()
    )
    freq_dist.columns = ["order_bucket", "customer_count"]

    # Seller State Density & Top 30 Sellers
    seller_states = dim_seller.groupby("seller_state", as_index=False).agg(seller_count=("seller_id", "count"))
    top_sellers = (
        fact_sales.merge(dim_seller[["seller_id", "seller_city", "seller_state"]], on="seller_id", how="left")
        .groupby(["seller_id", "seller_city", "seller_state"], as_index=False)
        .agg(
            items_sold=("quantity", "sum"),
            orders=("order_id", "nunique"),
            revenue=("total_item_value", "sum"),
            avg_delivery_days=("delivery_days", "mean"),
            late_rate_pct=("is_late_delivery", lambda s: round(float((s == True).mean() * 100), 2) if s.notna().any() else 0.0),
        )
        .sort_values("revenue", ascending=False)
        .head(30)
    )
    top_sellers["revenue"] = top_sellers["revenue"].round(2)
    top_sellers["avg_delivery_days"] = top_sellers["avg_delivery_days"].round(2)

    # Delivery Delay Bucket vs Review Score
    deliv_rev = fact_orders.merge(
        fact_reviews[["order_id", "review_score", "is_negative_review"]], on="order_id", how="inner"
    )
    deliv_rev = deliv_rev[(deliv_rev["order_status"] == "delivered") & deliv_rev["delivery_delay_days"].notna()].copy()

    def _delay_bucket(d: float) -> str:
        if d <= -7:
            return "Early (>7d early)"
        if d <= 0:
            return "On-Time (0-7d early)"
        if d <= 7:
            return "Slightly Late (1-7d)"
        return "Severely Late (>7d)"

    deliv_rev["delay_bucket"] = deliv_rev["delivery_delay_days"].apply(_delay_bucket)
    delay_vs_review = (
        deliv_rev.groupby("delay_bucket", as_index=False)
        .agg(
            review_count=("review_score", "count"),
            avg_review_score=("review_score", "mean"),
            negative_review_pct=("is_negative_review", lambda s: round(float(s.mean() * 100), 2)),
        )
    )
    delay_vs_review["avg_review_score"] = delay_vs_review["avg_review_score"].round(3)

    # Review score distribution
    review_dist = (
        fact_reviews["review_score"]
        .value_counts()
        .sort_index()
        .reset_index()
    )
    review_dist.columns = ["review_score", "count"]
    review_dist["share_pct"] = (review_dist["count"] / review_dist["count"].sum() * 100).round(2)

    # Payment distribution (from FactPayments)
    payment_dist = (
        fact_payments.groupby("payment_type", as_index=False)
        .agg(
            transactions=("payment_key", "count"),
            orders=("order_id", "nunique"),
            total_value=("payment_value", "sum"),
            avg_installments=("payment_installments", "mean"),
        )
        .sort_values("total_value", ascending=False)
    )
    payment_dist["total_value"] = payment_dist["total_value"].round(2)
    payment_dist["avg_installments"] = payment_dist["avg_installments"].round(2)
    payment_dist["share_pct"] = (payment_dist["total_value"] / payment_dist["total_value"].sum() * 100).round(2)

    # Monthly review trend
    rev_monthly = (
        fact_reviews.merge(dim_date[["date_key", "year_month"]], on="date_key", how="left")
        .groupby("year_month", as_index=False)
        .agg(
            review_count=("review_score", "count"),
            avg_review_score=("review_score", "mean"),
            negative_review_pct=("is_negative_review", lambda s: round(float(s.mean() * 100), 2)),
        )
        .sort_values("year_month")
    )
    rev_monthly["avg_review_score"] = rev_monthly["avg_review_score"].round(3)

    # Filter options metadata
    filter_options = {
        "years": sorted([int(y) for y in sales_enriched["year"].dropna().unique()]),
        "year_months": sorted(sales_enriched["year_month"].dropna().unique().tolist()),
        "states": sorted(sales_enriched["customer_state"].dropna().unique().tolist()),
        "categories": sorted(sales_enriched["product_category_label"].dropna().unique().tolist()),
        "statuses": sorted(fact_orders["order_status"].dropna().unique().tolist()),
        "payment_types": sorted(payment_dist["payment_type"].dropna().unique().tolist()),
    }

    # Pack sales_cube and order_cube using dictionary-indexed integer codes
    # Shrinks JSON payload from ~8.8 MB to ~1.1 MB (~200 KB gzipped) for fast live web loading
    dicts = {
        "year_months": sorted(
            set(sales_enriched["year_month"].dropna().unique().tolist())
            | set(orders_enriched["year_month"].dropna().unique().tolist())
        ),
        "states": sorted(
            set(sales_enriched["customer_state"].dropna().unique().tolist())
            | set(orders_enriched["customer_state"].dropna().unique().tolist())
        ),
        "regions": sorted(
            set(sales_enriched["customer_region"].dropna().unique().tolist())
            | set(orders_enriched["customer_region"].dropna().unique().tolist())
        ),
        "statuses": sorted(fact_orders["order_status"].dropna().unique().tolist()),
        "categories": sorted(sales_enriched["product_category_label"].dropna().unique().tolist()),
        "payment_types": sorted(
            set(sales_enriched["payment_type"].dropna().unique().tolist())
            | set(orders_enriched["payment_type"].dropna().unique().tolist())
        ),
    }
    ym_idx = {v: i for i, v in enumerate(dicts["year_months"])}
    st_idx = {v: i for i, v in enumerate(dicts["states"])}
    rg_idx = {v: i for i, v in enumerate(dicts["regions"])}
    os_idx = {v: i for i, v in enumerate(dicts["statuses"])}
    ct_idx = {v: i for i, v in enumerate(dicts["categories"])}
    pt_idx = {v: i for i, v in enumerate(dicts["payment_types"])}

    sales_packed = [
        [
            ym_idx[r.year_month],
            int(r.year),
            st_idx[r.customer_state],
            rg_idx[r.customer_region],
            os_idx[r.order_status],
            ct_idx[r.product_category_label],
            pt_idx[r.payment_type],
            float(r.revenue),
            float(r.price_sum),
            float(r.freight_sum),
            int(r.quantity),
            int(r.orders),
            int(r.customers),
        ]
        for r in cube.itertuples(index=False)
    ]

    order_packed = [
        [
            ym_idx[r.year_month],
            int(r.year),
            st_idx[r.customer_state],
            rg_idx[r.customer_region],
            os_idx[r.order_status],
            pt_idx[r.payment_type],
            int(r.placed_orders),
            int(r.unique_customers),
            int(r.repeat_orders),
            int(r.delivered_orders),
            round(float(r.delivery_days_sum), 2),
            round(float(r.delay_days_sum), 2),
            int(r.late_orders),
            round(float(r.review_score_sum), 2),
            int(r.reviewed_orders),
            int(r.negative_reviews),
        ]
        for r in order_cube.itertuples(index=False)
    ]

    payload = {
        "metadata": {
            "dataset": "Brazilian E-Commerce Public Dataset by Olist",
            "timeframe": "2016-09-04 to 2018-10-17",
            "currency": "BRL (R$)",
            "limitation_note": "Historical dataset covering Sept 2016 – Oct 2018. Boundary months (2016-09..2016-12 and 2018-09..2018-10) are partial periods.",
        },
        "kpis": kpis,
        "filter_options": filter_options,
        "dicts": dicts,
        "sales_packed": sales_packed,
        "order_packed": order_packed,
        "categories": categories.to_dict(orient="records"),
        "top_products": top_products.to_dict(orient="records"),
        "top_customers": top_customers.to_dict(orient="records"),
        "rfm_summary": rfm_summary.to_dict(orient="records"),
        "frequency_distribution": freq_dist.to_dict(orient="records"),
        "cohort_retention": cohort.to_dict(orient="records"),
        "seller_states": seller_states.to_dict(orient="records"),
        "top_sellers": top_sellers.to_dict(orient="records"),
        "delay_vs_review": delay_vs_review.to_dict(orient="records"),
        "review_distribution": review_dist.to_dict(orient="records"),
        "review_monthly": rev_monthly.to_dict(orient="records"),
        "payment_distribution": payment_dist.to_dict(orient="records"),
        "data_quality": dq_report,
    }

    out_file = web_data_dir / "dashboard_data.json"
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(payload, f)

    print(f"Exported Web Companion JSON ({out_file.stat().st_size / 1024:.1f} KB) with {len(cube):,} sales cube slices.")
    return payload


if __name__ == "__main__":
    export_web_companion_datasets()

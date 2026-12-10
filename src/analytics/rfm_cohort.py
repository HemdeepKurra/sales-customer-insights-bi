"""
Customer RFM Segmentation and Monthly Cohort Retention Analysis.

Outputs:
- data/processed/CustomerRFM.csv
- data/processed/CohortRetention.csv
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from src.etl.config import PROCESSED_DIR


def compute_rfm(
    fact_orders: pd.DataFrame,
    fact_sales: pd.DataFrame,
    dim_customer: pd.DataFrame,
) -> pd.DataFrame:
    """
    Compute RFM metrics per customer_unique_id using all orders with line-item revenue.
    Reference date = max(order_purchase_timestamp) + 1 day.
    """
    sales_order = (
        fact_sales.groupby("order_id", as_index=False)["total_item_value"]
        .sum()
        .rename(columns={"total_item_value": "order_revenue"})
    )

    orders_cust = (
        fact_orders[["order_id", "customer_id", "order_purchase_timestamp"]]
        .merge(
            dim_customer[["customer_id", "customer_unique_id", "customer_state", "customer_region"]],
            on="customer_id",
            how="left",
        )
        .merge(sales_order, on="order_id", how="left")
    )
    orders_cust["order_revenue"] = orders_cust["order_revenue"].fillna(0.0)
    orders_cust["purchase_dt"] = pd.to_datetime(orders_cust["order_purchase_timestamp"])

    ref_date = orders_cust["purchase_dt"].max().normalize() + pd.Timedelta(days=1)

    rfm = (
        orders_cust.groupby("customer_unique_id", as_index=False)
        .agg(
            customer_state=("customer_state", "first"),
            customer_region=("customer_region", "first"),
            first_purchase_date=("purchase_dt", "min"),
            last_purchase_date=("purchase_dt", "max"),
            frequency_orders=("order_id", "nunique"),
            monetary_value=("order_revenue", "sum"),
        )
    )
    rfm["recency_days"] = (ref_date - rfm["last_purchase_date"].dt.normalize()).dt.days
    rfm["monetary_value"] = rfm["monetary_value"].round(2)

    # Recency quintile: lower recency_days -> higher score (5 = most recent)
    rfm["r_score"] = pd.qcut(
        rfm["recency_days"].rank(method="first", ascending=True),
        q=5,
        labels=[5, 4, 3, 2, 1],
    ).astype(int)

    # Frequency rule-based score (handles ~96.9% single-order skew in 2016-2018 window)
    rfm["f_score"] = np.select(
        [
            rfm["frequency_orders"] >= 4,
            rfm["frequency_orders"] == 3,
            rfm["frequency_orders"] == 2,
        ],
        [5, 4, 3],
        default=1,
    ).astype(int)

    # Monetary quintile: higher spend -> higher score (5 = highest)
    rfm["m_score"] = pd.qcut(
        rfm["monetary_value"].rank(method="first", ascending=True),
        q=5,
        labels=[1, 2, 3, 4, 5],
    ).astype(int)

    rfm["rfm_score"] = rfm["r_score"] * 100 + rfm["f_score"] * 10 + rfm["m_score"]

    # Deterministic 6-segment classification
    conditions = [
        (rfm["f_score"] >= 3) & ((rfm["r_score"] >= 4) & (rfm["m_score"] >= 4) | (rfm["r_score"] == 5)),
        (rfm["f_score"] >= 3),
        (rfm["r_score"] >= 4) & (rfm["f_score"] == 1) & (rfm["m_score"] >= 4),
        (rfm["r_score"] >= 4) & (rfm["f_score"] == 1),
        (rfm["r_score"].isin([2, 3])),
    ]
    choices = [
        "Champions",
        "Loyal Customers",
        "Potential Loyalists",
        "New Customers",
        "At Risk",
    ]
    rfm["rfm_segment"] = np.select(conditions, choices, default="Lost Customers")

    rfm["first_purchase_date"] = rfm["first_purchase_date"].dt.strftime("%Y-%m-%d")
    rfm["last_purchase_date"] = rfm["last_purchase_date"].dt.strftime("%Y-%m-%d")

    cols = [
        "customer_unique_id",
        "customer_state",
        "customer_region",
        "first_purchase_date",
        "last_purchase_date",
        "recency_days",
        "frequency_orders",
        "monetary_value",
        "r_score",
        "f_score",
        "m_score",
        "rfm_score",
        "rfm_segment",
    ]
    return rfm[cols].sort_values("monetary_value", ascending=False).reset_index(drop=True)


def compute_cohort_retention(
    fact_orders: pd.DataFrame, dim_customer: pd.DataFrame
) -> pd.DataFrame:
    """Compute monthly acquisition cohort sizes and repeat retention percentages."""
    df = fact_orders[["order_id", "customer_id", "order_purchase_timestamp"]].merge(
        dim_customer[["customer_id", "customer_unique_id"]], on="customer_id", how="left"
    )
    df["order_month"] = pd.to_datetime(df["order_purchase_timestamp"]).dt.to_period("M")
    df["cohort_month"] = df.groupby("customer_unique_id")["order_month"].transform("min")
    df["cohort_index"] = (df["order_month"] - df["cohort_month"]).apply(lambda p: p.n)

    cohort_counts = (
        df.groupby(["cohort_month", "cohort_index"])["customer_unique_id"]
        .nunique()
        .reset_index(name="active_customers")
    )
    cohort_sizes = (
        cohort_counts[cohort_counts["cohort_index"] == 0][["cohort_month", "active_customers"]]
        .rename(columns={"active_customers": "cohort_size"})
    )
    merged = cohort_counts.merge(cohort_sizes, on="cohort_month", how="left")
    merged["retention_rate_pct"] = (
        merged["active_customers"] / merged["cohort_size"] * 100.0
    ).round(2)
    merged["cohort_month"] = merged["cohort_month"].astype(str)
    return merged.sort_values(["cohort_month", "cohort_index"]).reset_index(drop=True)


def run_rfm_and_cohort() -> tuple[pd.DataFrame, pd.DataFrame]:
    """Load processed tables, compute RFM and Cohort datasets, and save to data/processed/."""
    fact_orders = pd.read_csv(PROCESSED_DIR / "FactOrders.csv")
    fact_sales = pd.read_csv(PROCESSED_DIR / "FactSales.csv")
    dim_customer = pd.read_csv(PROCESSED_DIR / "DimCustomer.csv")

    rfm = compute_rfm(fact_orders, fact_sales, dim_customer)
    cohort = compute_cohort_retention(fact_orders, dim_customer)

    rfm.to_csv(PROCESSED_DIR / "CustomerRFM.csv", index=False)
    cohort.to_csv(PROCESSED_DIR / "CohortRetention.csv", index=False)
    print(f"Saved CustomerRFM ({len(rfm):,} rows) and CohortRetention ({len(cohort):,} rows).")
    return rfm, cohort


if __name__ == "__main__":
    run_rfm_and_cohort()

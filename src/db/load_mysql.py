"""
MySQL 8.0 Data Warehouse Loader & SQLite Mirror Engine.

Loads the cleaned Star Schema CSVs into MySQL 8.0 (configured via .env)
and supports building an embedded SQLite validation database for automated SQL parity tests.
"""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path
import pandas as pd
from dotenv import load_dotenv
from sqlalchemy import create_engine, text

from src.etl.config import PROCESSED_DIR, PROJECT_ROOT

TABLE_LOAD_ORDER = [
    "DimGeography",
    "DimOrderStatus",
    "DimDate",
    "DimProduct",
    "DimSeller",
    "DimCustomer",
    "FactOrders",
    "FactSales",
    "FactPayments",
    "FactReviews",
    "CustomerRFM",
]


def load_into_mysql(processed_dir: Path = PROCESSED_DIR) -> None:
    """Create schema and bulk-load all cleaned Star Schema tables into MySQL 8.0."""
    load_dotenv(PROJECT_ROOT / ".env")
    host = os.getenv("MYSQL_HOST", "localhost")
    port = os.getenv("MYSQL_PORT", "3306")
    user = os.getenv("MYSQL_USER", "root")
    password = os.getenv("MYSQL_PASSWORD", "")
    db_name = os.getenv("MYSQL_DB", "olist_bi_dw")

    # Connect at server level first to ensure database exists
    server_url = f"mysql+pymysql://{user}:{password}@{host}:{port}/?charset=utf8mb4"
    server_engine = create_engine(server_url)
    schema_sql = (PROJECT_ROOT / "sql" / "01_schema_mysql.sql").read_text(encoding="utf-8")

    with server_engine.begin() as conn:
        for stmt in schema_sql.split(";"):
            cleaned = stmt.strip()
            if cleaned:
                conn.execute(text(cleaned))

    db_url = f"mysql+pymysql://{user}:{password}@{host}:{port}/{db_name}?charset=utf8mb4"
    engine = create_engine(db_url)

    with engine.begin() as conn:
        conn.execute(text("SET FOREIGN_KEY_CHECKS = 0"))
        for table in TABLE_LOAD_ORDER:
            csv_path = processed_dir / f"{table}.csv"
            if not csv_path.exists():
                continue
            df = pd.read_csv(csv_path, dtype={"geography_key": str, "zip_code_prefix": str,
                                              "customer_zip_code_prefix": str,
                                              "seller_zip_code_prefix": str})
            conn.execute(text(f"TRUNCATE TABLE {table}"))
            df.to_sql(table, con=conn, if_exists="append", index=False, chunksize=5000)
            print(f"Loaded {len(df):,} rows into MySQL table `{table}`.")
        conn.execute(text("SET FOREIGN_KEY_CHECKS = 1"))

    views_sql = (PROJECT_ROOT / "sql" / "02_views_mysql.sql").read_text(encoding="utf-8")
    with engine.begin() as conn:
        for stmt in views_sql.split(";"):
            cleaned = stmt.strip()
            if cleaned and not cleaned.upper().startswith("USE "):
                conn.execute(text(cleaned))
    print("MySQL Star Schema & Views successfully loaded.")


def load_into_sqlite(db_path: Path, processed_dir: Path = PROCESSED_DIR) -> sqlite3.Connection:
    """Load all Star Schema tables into an embedded SQLite DB for offline SQL verification."""
    conn = sqlite3.connect(str(db_path))
    for table in TABLE_LOAD_ORDER:
        csv_path = processed_dir / f"{table}.csv"
        if csv_path.exists():
            df = pd.read_csv(
                csv_path,
                dtype={
                    "geography_key": str,
                    "zip_code_prefix": str,
                    "customer_zip_code_prefix": str,
                    "seller_zip_code_prefix": str,
                },
            )
            df.to_sql(table, conn, if_exists="replace", index=False)
    return conn


if __name__ == "__main__":
    load_into_mysql()

"""
Dataset Acquisition Script for Brazilian E-Commerce Public Dataset by Olist.

Checks if all 9 required CSV files exist in data/raw/.
If missing, attempts download via Kaggle API or direct public dataset archive URL,
and provides clear manual instructions if network/credentials are unavailable.
"""

from __future__ import annotations

import os
import sys
import urllib.request
import zipfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = PROJECT_ROOT / "data" / "raw"

EXPECTED_FILES = [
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

KAGGLE_DATASET_SLUG = "olistbr/brazilian-ecommerce"
KAGGLE_DOWNLOAD_URL = f"https://www.kaggle.com/api/v1/datasets/download/{KAGGLE_DATASET_SLUG}"


def check_local_dataset() -> tuple[bool, list[str]]:
    """Return (all_present, missing_files)."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    missing = [f for f in EXPECTED_FILES if not (RAW_DIR / f).exists()]
    return len(missing) == 0, missing


def download_dataset() -> bool:
    """Download and extract the Olist dataset into data/raw/."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = RAW_DIR / "olist.zip"

    print(f"Downloading Olist dataset from {KAGGLE_DOWNLOAD_URL} ...")
    try:
        req = urllib.request.Request(
            KAGGLE_DOWNLOAD_URL,
            headers={"User-Agent": "Mozilla/5.0 (Olist-BI-Pipeline)"},
        )
        with urllib.request.urlopen(req, timeout=120) as resp, open(zip_path, "wb") as out:
            out.write(resp.read())
    except Exception as exc:
        print(f"Direct download failed: {exc}", file=sys.stderr)
        print_manual_instructions()
        return False

    print(f"Extracting {zip_path} ...")
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(RAW_DIR)

    all_ok, missing = check_local_dataset()
    if all_ok:
        print("All 9 Olist CSV files verified in data/raw/.")
        return True

    print(f"Missing files after extraction: {missing}", file=sys.stderr)
    return False


def print_manual_instructions() -> None:
    print(
        "\nManual Download Instructions:\n"
        "1. Visit: https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce\n"
        "2. Click 'Download' (or run: kaggle datasets download -d olistbr/brazilian-ecommerce)\n"
        f"3. Extract all 9 CSV files into: {RAW_DIR}\n"
    )


if __name__ == "__main__":
    present, missing_files = check_local_dataset()
    if present:
        print(f"Dataset already present locally in {RAW_DIR} (all 9 CSV files found).")
        sys.exit(0)
    print(f"Missing raw files: {missing_files}")
    success = download_dataset()
    sys.exit(0 if success else 1)

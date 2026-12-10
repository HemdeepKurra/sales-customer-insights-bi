"""
Central configuration and documented data-cleaning rules for the Olist BI pipeline.
"""

from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
RAW_DIR = PROJECT_ROOT / "data" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "data" / "processed"
DOCS_DIR = PROJECT_ROOT / "docs"
WEB_DATA_DIR = PROJECT_ROOT / "web" / "public" / "data"

# Historical observation window of the public Olist dataset
DATASET_TIMEFRAME = "2016-09-04 to 2018-10-17"

# Explicit Portuguese -> English overrides for categories absent from Kaggle's translation CSV
EXTRA_CATEGORY_TRANSLATIONS: dict[str, str] = {
    "portateis_cozinha_e_preparadores_de_alimentos": "kitchen_appliances_and_food_preparers",
    "pc_gamer": "pc_gamer",
}

# Brazilian macro-regions mapped by 2-letter UF state code
BRAZIL_STATE_REGIONS: dict[str, tuple[str, str]] = {
    "AC": ("Acre", "North"),
    "AL": ("Alagoas", "Northeast"),
    "AP": ("Amapa", "North"),
    "AM": ("Amazonas", "North"),
    "BA": ("Bahia", "Northeast"),
    "CE": ("Ceara", "Northeast"),
    "DF": ("Distrito Federal", "Central-West"),
    "ES": ("Espirito Santo", "Southeast"),
    "GO": ("Goias", "Central-West"),
    "MA": ("Maranhao", "Northeast"),
    "MT": ("Mato Grosso", "Central-West"),
    "MS": ("Mato Grosso do Sul", "Central-West"),
    "MG": ("Minas Gerais", "Southeast"),
    "PA": ("Para", "North"),
    "PB": ("Paraiba", "Northeast"),
    "PR": ("Parana", "South"),
    "PE": ("Pernambuco", "Northeast"),
    "PI": ("Piaui", "Northeast"),
    "RJ": ("Rio de Janeiro", "Southeast"),
    "RN": ("Rio Grande do Norte", "Northeast"),
    "RS": ("Rio Grande do Sul", "South"),
    "RO": ("Rondonia", "North"),
    "RR": ("Roraima", "North"),
    "SC": ("Santa Catarina", "South"),
    "SP": ("Sao Paulo", "Southeast"),
    "SE": ("Sergipe", "Northeast"),
    "TO": ("Tocantins", "North"),
}

# Brazil geographic bounding box (with conservative coastal margin) for outlier detection
BRAZIL_LAT_MIN = -35.0
BRAZIL_LAT_MAX = 6.0
BRAZIL_LNG_MIN = -75.0
BRAZIL_LNG_MAX = -30.0

ORDER_STATUS_CATALOG = [
    (1, "delivered", "Fulfilled", True, "Order delivered to customer"),
    (2, "shipped", "In Transit", True, "Order handed to carrier, in transit"),
    (3, "invoiced", "Processing", True, "Invoice issued prior to shipping"),
    (4, "processing", "Processing", True, "Order currently being prepared"),
    (5, "approved", "Processing", True, "Payment approved, awaiting fulfillment"),
    (6, "created", "Processing", False, "Order created in checkout"),
    (7, "canceled", "Cancelled / Unavailable", False, "Order canceled"),
    (8, "unavailable", "Cancelled / Unavailable", False, "Product stock unavailable"),
]

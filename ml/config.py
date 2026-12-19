"""Central configuration shared by the training scripts and the Flask backend."""
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DATA_PATH = ROOT / "dataset" / "car data.csv"
MODEL_DIR = ROOT / "models"
VIS_DIR = ROOT / "visualizations"

MODEL_PATH = MODEL_DIR / "best_model.joblib"
METRICS_PATH = MODEL_DIR / "metrics.json"
EDA_PATH = MODEL_DIR / "eda.json"

TARGET = "Selling_Price"

# Columns a user supplies (the model input contract).
RAW_FEATURES = [
    "Car_Name", "Year", "Present_Price", "Driven_kms",
    "Fuel_Type", "Selling_type", "Transmission", "Owner",
]

# After feature engineering (Year -> Car_Age):
CATEGORICAL = ["Car_Name", "Fuel_Type", "Selling_type", "Transmission"]
NUMERIC = ["Present_Price", "Driven_kms", "Owner", "Car_Age"]

# Car age = REFERENCE_YEAR - Year. It is fixed when the model is trained and
# stored inside the saved pipeline, so predictions never drift as years pass.
REFERENCE_YEAR = date.today().year

RANDOM_STATE = 42
TEST_SIZE = 0.20
CV_FOLDS = 5

FUEL_TYPES = ["Petrol", "Diesel", "CNG"]
SELLING_TYPES = ["Dealer", "Individual"]
TRANSMISSIONS = ["Manual", "Automatic"]

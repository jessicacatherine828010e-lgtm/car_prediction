"""Loads the saved model and turns raw user input into a validated prediction."""
import json
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import joblib
import numpy as np
import pandas as pd

from ml.config import (EDA_PATH, FUEL_TYPES, METRICS_PATH, MODEL_PATH, RAW_FEATURES, SELLING_TYPES,
                       TRANSMISSIONS)
from ml.data import clean, load_raw

LIMITS = {"year_min": 1990, "present_price": (0.1, 500.0), "driven_kms": (0, 1_000_000), "owner": (0, 5)}
_lock = threading.Lock()


class ValidationError(Exception):
    def __init__(self, errors):
        super().__init__("Invalid input")
        self.errors = errors


class Predictor:
    def __init__(self):
        self.bundle = self.metrics = self.eda = self.df = None
        self.load()

    # ------------------------------------------------------------------ loading
    def load(self):
        with _lock:
            try:
                self.bundle = joblib.load(MODEL_PATH)
                self.metrics = json.loads(METRICS_PATH.read_text())
                self.eda = json.loads(EDA_PATH.read_text())
            except Exception as exc:  # missing file, or saved with another scikit-learn version
                print(f"[model] could not load saved model ({exc.__class__.__name__}); retraining...", flush=True)
                from ml.train import train
                train(verbose=False)
                self.bundle = joblib.load(MODEL_PATH)
                self.metrics = json.loads(METRICS_PATH.read_text())
                self.eda = json.loads(EDA_PATH.read_text())
            self.df, _ = clean(load_raw())
            self.model = self.bundle["pipeline"]
            self.reference_year = int(self.bundle["reference_year"])
            self.car_names = sorted(self.df["Car_Name"].unique())
            self.known = set(self.car_names)

    # --------------------------------------------------------------- public info
    def options(self):
        r = self.metrics["ranges"]
        cars = (self.df.groupby("Car_Name").agg(count=("Year", "size"), avg_price=("Selling_Price", "mean"),
                                                 present=("Present_Price", "median")).round(2))
        return {
            "cars": [{"name": n, "count": int(c["count"]), "typical_present_price": float(c["present"])}
                     for n, c in cars.iterrows()],
            "fuel_types": FUEL_TYPES, "selling_types": SELLING_TYPES, "transmissions": TRANSMISSIONS,
            "owners": [0, 1, 2, 3], "reference_year": self.reference_year,
            "ranges": r,
            "limits": {"year": [LIMITS["year_min"], self.reference_year],
                       "present_price": list(LIMITS["present_price"]),
                       "driven_kms": list(LIMITS["driven_kms"]), "owner": list(LIMITS["owner"])},
            "model": self.bundle["model_name"],
        }

    def summary(self):
        best = next(m for m in self.metrics["models"] if m["is_best"])
        d = self.metrics["dataset"]
        return {"records": d["rows_raw"], "records_used": d["rows_clean"], "columns": d["columns"],
                "input_features": d["input_features"], "encoded_features": d["encoded_features"],
                "best_model": best["name"], "r2": best["r2"], "mae": best["mae"], "rmse": best["rmse"],
                "models_compared": len(self.metrics["models"]), "reference_year": self.reference_year}

    # ---------------------------------------------------------------- validation
    def validate(self, p):
        if not isinstance(p, dict):
            raise ValidationError({"_": "Send a JSON object with the car details."})
        errors, out = {}, {}

        name = " ".join(str(p.get("car_name", "")).split()).lower()
        if not name:
            errors["car_name"] = "Enter or choose a car name."
        elif len(name) > 60:
            errors["car_name"] = "Car name is too long."
        out["Car_Name"] = name

        def number(key, label, lo, hi, integer=False):
            raw = p.get(key)
            if raw is None or (isinstance(raw, str) and not raw.strip()) or isinstance(raw, bool):
                errors[key] = f"{label} is required."
                return None
            try:
                v = float(raw)
            except (TypeError, ValueError):
                errors[key] = f"{label} must be a number."
                return None
            if not np.isfinite(v):
                errors[key] = f"{label} must be a finite number."
                return None
            if integer and v != int(v):
                errors[key] = f"{label} must be a whole number."
                return None
            if not lo <= v <= hi:
                errors[key] = f"{label} must be between {lo:g} and {hi:g}."
                return None
            return int(v) if integer else v

        out["Year"] = number("year", "Manufacturing year", LIMITS["year_min"], self.reference_year, True)
        out["Present_Price"] = number("present_price", "Showroom price (lakh)", *LIMITS["present_price"])
        out["Driven_kms"] = number("driven_kms", "Kilometres driven", *LIMITS["driven_kms"], integer=True)
        out["Owner"] = number("owner", "Previous owners", *LIMITS["owner"], integer=True)

        for key, col, allowed, label in [("fuel_type", "Fuel_Type", FUEL_TYPES, "Fuel type"),
                                         ("selling_type", "Selling_type", SELLING_TYPES, "Selling type"),
                                         ("transmission", "Transmission", TRANSMISSIONS, "Transmission")]:
            lookup = {a.lower(): a for a in allowed}
            val = lookup.get(str(p.get(key, "")).strip().lower())
            if val is None:
                errors[key] = f"{label} must be one of: {', '.join(allowed)}."
            out[col] = val
        if errors:
            raise ValidationError(errors)
        return out

    # ----------------------------------------------------------------- prediction
    def predict(self, payload):
        row = self.validate(payload)
        X = pd.DataFrame([row])[RAW_FEATURES]
        price = float(self.model.predict(X)[0])

        # Range: spread of the individual trees for a forest, otherwise +/- test RMSE.
        trees = self.model.tree_predictions(X)
        if trees is not None:
            low, high = np.percentile(trees[0], [10, 90])
            range_basis = "10th-90th percentile of the forest's individual trees"
        else:
            rmse = self.bundle["metrics"]["rmse"]
            low, high = max(price - rmse, 0), price + rmse
            range_basis = "estimate plus or minus the model's test RMSE"
        low, high = float(min(low, price)), float(max(high, price))

        warnings = self._warnings(row, price)
        return {
            "predicted_price": round(price, 2),
            "price_range": {"low": round(low, 2), "high": round(high, 2), "basis": range_basis},
            "currency": "INR lakh",
            "model": self.bundle["model_name"],
            "target_transform": self.bundle["metrics"].get("target_transform_label"),
            "car": {"name": row["Car_Name"], "year": row["Year"], "age": self.reference_year - row["Year"],
                    "present_price": row["Present_Price"], "driven_kms": row["Driven_kms"],
                    "fuel_type": row["Fuel_Type"], "selling_type": row["Selling_type"],
                    "transmission": row["Transmission"], "owner": row["Owner"]},
            "explanation": self._explain(row, price),
            "warnings": warnings,
            "model_metrics": {k: self.bundle["metrics"][k] for k in ("r2", "mae", "mse", "rmse")},
            "disclaimer": "This is a machine-learning estimate based on a small historical dataset, "
                          "not a guaranteed market price.",
        }

    def _warnings(self, row, price):
        r, w = self.metrics["ranges"], []
        if row["Car_Name"] not in self.known:
            w.append(f"'{row['Car_Name']}' is not in the training data, so the model ignores the car name and "
                     "relies on the other details.")
        if not r["year"][0] <= row["Year"] <= r["year"][1]:
            w.append(f"The training data covers years {r['year'][0]}-{r['year'][1]}; this year is outside it.")
        if row["Present_Price"] > r["present_price"][1] or row["Present_Price"] < r["present_price"][0]:
            w.append(f"Showroom price is outside the training range (₹{r['present_price'][0]:g}-"
                     f"{r['present_price'][1]:g} lakh).")
        if row["Driven_kms"] > r["driven_kms"][1]:
            w.append(f"Kilometres driven exceeds anything seen in training ({r['driven_kms'][1]:,} km).")
        if price > row["Present_Price"]:
            w.append("The estimate is above the showroom price, which is unusual for a used car. Double-check the inputs.")
        return w

    def _explain(self, row, price):
        age, present = self.reference_year - row["Year"], row["Present_Price"]
        retained = price / present if present else 0
        parts = [f"The {self.bundle['model_name']} estimates this {age}-year-old car with "
                 f"{row['Driven_kms']:,} km driven will sell for about ₹{price:.2f} lakh, which is "
                 f"{retained:.0%} of its ₹{present:.2f} lakh showroom price."]
        d = self.df.assign(age=self.reference_year - self.df["Year"])
        similar = d[(d["age"] - age).abs() <= 1]
        if len(similar) >= 5:
            med = (similar["Selling_Price"] / similar["Present_Price"]).median()
            parts.append(f"In the dataset, {len(similar)} cars within a year of this age kept a median of "
                         f"{med:.0%} of their showroom price.")
        fuel = d[d["Fuel_Type"] == row["Fuel_Type"]]
        if len(fuel) >= 5:
            parts.append(f"{row['Fuel_Type']} cars in the data sell for ₹{fuel['Selling_Price'].median():.2f} lakh at the median.")
        top = [f["label"].lower() for f in self.metrics["feature_importance"][:2]]
        parts.append(f"Across the test set, {top[0]} and {top[1]} influenced the model's predictions the most.")
        return " ".join(parts)


_predictor = None


def get_predictor():
    global _predictor
    if _predictor is None:
        _predictor = Predictor()
    return _predictor

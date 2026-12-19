"""API + model tests. Run from the project root:  python -m pytest backend/tests -q"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT)); sys.path.insert(0, str(ROOT / "backend"))

import pandas as pd
import pytest

from app import create_app

GOOD = {"car_name": "ritz", "year": 2014, "present_price": 5.59, "driven_kms": 27000,
        "fuel_type": "Petrol", "selling_type": "Dealer", "transmission": "Manual", "owner": 0}


@pytest.fixture(scope="module")
def client():
    return create_app().test_client()


def test_health_and_summary(client):
    assert client.get("/api/health").json["status"] == "ok"
    s = client.get("/api/summary").json
    assert s["records"] == 301 and s["columns"] == 9 and 0 < s["r2"] <= 1


def test_prediction_is_reasonable(client):
    r = client.post("/api/predict", json=GOOD)
    assert r.status_code == 200
    body = r.json
    assert 1.5 < body["predicted_price"] < 6          # dataset says 3.35
    assert body["price_range"]["low"] <= body["predicted_price"] <= body["price_range"]["high"]
    assert "not a guaranteed" in body["disclaimer"]


def test_prediction_responds_to_inputs(client):
    base = client.post("/api/predict", json=GOOD).json["predicted_price"]
    older = client.post("/api/predict", json={**GOOD, "year": 2005}).json["predicted_price"]
    pricier = client.post("/api/predict", json={**GOOD, "present_price": 12}).json["predicted_price"]
    assert older < base < pricier


def test_prediction_matches_model_directly(client):
    from predictor import get_predictor
    p = get_predictor()
    X = pd.DataFrame([{"Car_Name": "ritz", "Year": 2014, "Present_Price": 5.59, "Driven_kms": 27000,
                       "Fuel_Type": "Petrol", "Selling_type": "Dealer", "Transmission": "Manual", "Owner": 0}])
    assert round(float(p.model.predict(X)[0]), 2) == client.post("/api/predict", json=GOOD).json["predicted_price"]


def test_unknown_car_is_handled_with_warning(client):
    r = client.post("/api/predict", json={**GOOD, "car_name": "totally new car"})
    assert r.status_code == 200 and any("not in the training data" in w for w in r.json["warnings"])


@pytest.mark.parametrize("bad", [
    {"year": 1850}, {"year": 2999}, {"year": "abc"}, {"present_price": -3}, {"present_price": ""},
    {"driven_kms": -1}, {"driven_kms": 1.5e9}, {"owner": 9}, {"fuel_type": "Steam"},
    {"transmission": None}, {"car_name": "  "}, {"year": 2014.5}, {"owner": True},
])
def test_invalid_inputs_rejected(client, bad):
    r = client.post("/api/predict", json={**GOOD, **bad})
    assert r.status_code == 422 and r.json["fields"]


def test_bad_bodies(client):
    assert client.post("/api/predict", data="not json", content_type="application/json").status_code == 400
    assert client.post("/api/predict", json=[1, 2]).status_code == 422
    assert client.get("/api/predict").status_code == 405
    assert client.get("/api/nope").status_code == 404


def test_metrics_are_real(client):
    m = client.get("/api/metrics").json
    assert {x["name"] for x in m["models"]} == {"Linear Regression", "Decision Tree", "Random Forest"}
    best = max(m["models"], key=lambda x: x["r2"])
    assert best["name"] == m["best_model"]
    assert len(m["test_predictions"]) == m["dataset"]["test_size"]
    eda = client.get("/api/eda").json
    assert sum(b["count"] for b in eda["price_distribution"]) == m["dataset"]["rows_clean"]


def test_options_endpoint(client):
    o = client.get("/api/options").json
    assert o["fuel_types"] == ["Petrol", "Diesel", "CNG"] and o["transmissions"] == ["Manual", "Automatic"]
    names = {c["name"] for c in o["cars"]}
    assert "ritz" in names and all(c["count"] >= 1 and c["typical_present_price"] > 0 for c in o["cars"])
    assert o["limits"]["year"][1] == o["reference_year"]

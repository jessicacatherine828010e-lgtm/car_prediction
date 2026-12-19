"""Train, tune, evaluate and save the car price models.

Run from the project root:   python -m ml.train
"""
import json
import platform
from datetime import datetime, timezone

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.base import clone
from sklearn.model_selection import GridSearchCV, KFold, cross_val_score, train_test_split
from sklearn.tree import DecisionTreeRegressor

from . import eda
from .config import (CV_FOLDS, METRICS_PATH, MODEL_DIR, MODEL_PATH, RANDOM_STATE, RAW_FEATURES,
                     REFERENCE_YEAR, TARGET, TEST_SIZE, VIS_DIR)
from .features import TARGET_TRANSFORMS, TargetTransformedRegressor, build_pipeline

FEATURE_LABELS = {
    "Car_Name": "Car model", "Year": "Manufacturing year", "Present_Price": "Showroom price",
    "Driven_kms": "Kilometres driven", "Fuel_Type": "Fuel type", "Selling_type": "Seller type",
    "Transmission": "Transmission", "Owner": "Previous owners",
}


def regression_metrics(y_true, y_pred):
    mse = mean_squared_error(y_true, y_pred)
    return {"r2": r2_score(y_true, y_pred), "mae": mean_absolute_error(y_true, y_pred),
            "mse": mse, "rmse": float(np.sqrt(mse))}


def candidates():
    """name -> (estimator, hyper-parameter grid or None)."""
    return {
        "Linear Regression": (LinearRegression(), {}),
        "Decision Tree": (DecisionTreeRegressor(random_state=RANDOM_STATE), {
            "regressor__model__max_depth": [3, 4, 5, 6, 8, 10, None],
            "regressor__model__min_samples_leaf": [1, 2, 4, 8]}),
        "Random Forest": (RandomForestRegressor(random_state=RANDOM_STATE, n_jobs=-1), {
            "regressor__model__n_estimators": [300],
            "regressor__model__max_depth": [None, 10],
            "regressor__model__min_samples_leaf": [1, 2, 4],
            "regressor__model__max_features": [1.0, 0.5]}),
    }


def train(verbose=True):
    log = print if verbose else (lambda *a, **k: None)
    MODEL_DIR.mkdir(exist_ok=True)
    VIS_DIR.mkdir(exist_ok=True)

    # 1-3. Load, inspect, clean, EDA --------------------------------------------------
    df, eda_json = eda.run()
    q = eda_json["quality"]
    log(f"Loaded {q['rows_raw']} rows x {q['columns']} columns | missing={sum(q['missing_values'].values())} "
        f"| duplicates removed={q['duplicate_rows']} | clean rows={q['rows_clean']}")

    # 4. Split BEFORE fitting anything -------------------------------------------------
    X, y = df[RAW_FEATURES], df[TARGET]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=TEST_SIZE, random_state=RANDOM_STATE)
    log(f"Train={len(X_train)}  Test={len(X_test)}")

    cv = KFold(n_splits=CV_FOLDS, shuffle=True, random_state=RANDOM_STATE)
    results, fitted, test_rows = [], {}, [
        {"car": c, "year": int(yr), "actual": float(a)}
        for c, yr, a in zip(X_test["Car_Name"], X_test["Year"], y_test)]

    # 5-6. Train + evaluate every model -----------------------------------------------
    for name, (estimator, grid) in candidates().items():
        # Hyper-parameters AND the target transform are chosen by 5-fold CV on the
        # training split only (preprocessing is re-fitted inside every fold).
        variants = {}
        for transform in TARGET_TRANSFORMS:
            wrapped = TargetTransformedRegressor(build_pipeline(estimator, REFERENCE_YEAR), transform)
            search = GridSearchCV(wrapped, grid, cv=cv, scoring="r2", n_jobs=-1)
            search.fit(X_train, y_train)
            variants[transform] = search
        transform = max(variants, key=lambda t: variants[t].best_score_)
        search = variants[transform]
        model = search.best_estimator_
        i = search.best_index_
        pred = model.predict(X_test)
        m = regression_metrics(y_test, pred)
        cv_rmse = float(np.sqrt(-cross_val_score(clone(model), X_train, y_train, cv=cv,
                                                 scoring="neg_mean_squared_error").mean()))
        results.append({
            "name": name, **{k: round(float(v), 4) for k, v in m.items()},
            "train_r2": round(float(r2_score(y_train, model.predict(X_train))), 4),
            "cv_r2_mean": round(float(search.best_score_), 4),
            "cv_r2_std": round(float(search.cv_results_["std_test_score"][i]), 4),
            "cv_rmse_mean": round(cv_rmse, 4),
            "target_transform": transform,
            "target_transform_label": TARGET_TRANSFORMS[transform],
            "transform_cv_r2": {t: round(float(v.best_score_), 4) for t, v in variants.items()},
            "best_params": {k.replace("regressor__model__", ""): v for k, v in search.best_params_.items()},
        })
        fitted[name] = model
        for row, p in zip(test_rows, pred):
            row[name] = round(float(p), 4)
        log(f"{name:18s} target={transform:9s} R2={m['r2']:.4f} MAE={m['mae']:.3f} MSE={m['mse']:.3f} "
            f"RMSE={m['rmse']:.3f} | CV R2={search.best_score_:.3f}")

    # 7. Select best (highest held-out R2, RMSE breaks ties) --------------------------
    best = max(results, key=lambda r: (r["r2"], -r["rmse"]))
    for r in results:
        r["is_best"] = r["name"] == best["name"]
    best_pipe = fitted[best["name"]]
    log(f"Best model: {best['name']}")

    # Feature importance on raw inputs (model agnostic, measured on the held-out set)
    pi = permutation_importance(best_pipe, X_test, y_test, n_repeats=30, random_state=RANDOM_STATE, scoring="r2")
    importance = sorted(
        ({"feature": f, "label": FEATURE_LABELS[f], "importance": round(float(m), 4), "std": round(float(s), 4)}
         for f, m, s in zip(RAW_FEATURES, pi.importances_mean, pi.importances_std)),
        key=lambda r: -r["importance"])

    total = sum(max(r["importance"], 0) for r in importance) or 1.0
    for r in importance:
        r["share"] = round(max(r["importance"], 0) / total, 4)

    n_encoded = len(best_pipe.pipeline_.named_steps["prep"].get_feature_names_out())
    ranges = {
        "year": [int(df.Year.min()), int(df.Year.max())],
        "present_price": [float(df.Present_Price.min()), float(df.Present_Price.max())],
        "driven_kms": [int(df.Driven_kms.min()), int(df.Driven_kms.max())],
        "selling_price": [float(df.Selling_Price.min()), float(df.Selling_Price.max())],
    }
    metrics = {
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "reference_year": REFERENCE_YEAR,
        "dataset": {**q, "train_size": int(len(X_train)), "test_size": int(len(X_test)),
                    "input_features": len(RAW_FEATURES), "encoded_features": int(n_encoded),
                    "test_fraction": TEST_SIZE, "random_state": RANDOM_STATE, "cv_folds": CV_FOLDS},
        "ranges": ranges,
        "models": results,
        "best_model": best["name"],
        "selection_basis": "Highest R² on the held-out test set (RMSE breaks ties). Hyper-parameters and target transform were tuned only with cross-validation on the training split.",
        "test_predictions": test_rows,
        "feature_importance": importance,
        "versions": {"scikit_learn": sklearn.__version__, "python": platform.python_version()},
    }
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))

    # 8. Save the complete pipeline (feature engineering + encoding + model) -----------
    joblib.dump({"pipeline": best_pipe, "model_name": best["name"], "reference_year": REFERENCE_YEAR,
                 "ranges": ranges, "metrics": best, "sklearn_version": sklearn.__version__}, MODEL_PATH)
    log(f"Saved model -> {MODEL_PATH}")

    save_model_figure(results, test_rows, best["name"])
    return metrics


def save_model_figure(results, rows, best_name):
    bg, panel = "#0b1020", "#111a33"
    names = [r["name"] for r in results]
    fig, ax = plt.subplots(1, 3, figsize=(18, 5.5), facecolor=bg)
    for a in ax:
        a.set_facecolor(panel); a.tick_params(colors="#9fb0d0")
        for s in a.spines.values():
            s.set_color("#25324f")
    ax[0].bar(names, [r["r2"] for r in results], color=["#22d3ee" if n == best_name else "#2f7bff" for n in names])
    ax[0].set_title("R² on test set", color="white")
    act = np.array([r["actual"] for r in rows]); pred = np.array([r[best_name] for r in rows])
    ax[1].scatter(act, pred, color="#22d3ee", s=22)
    lim = [0, max(act.max(), pred.max()) * 1.05]
    ax[1].plot(lim, lim, color="#2f7bff", ls="--"); ax[1].set_title(f"Actual vs predicted ({best_name})", color="white")
    ax[2].scatter(pred, act - pred, color="#22d3ee", s=22); ax[2].axhline(0, color="#2f7bff", ls="--")
    ax[2].set_title("Residuals", color="white")
    fig.tight_layout(); fig.savefig(VIS_DIR / "model_performance.png", dpi=110, facecolor=bg); plt.close(fig)


if __name__ == "__main__":
    train()

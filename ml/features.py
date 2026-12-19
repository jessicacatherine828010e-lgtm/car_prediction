"""Feature engineering + sklearn pipeline construction.

Everything that touches the data lives *inside* the sklearn Pipeline, so the
exact same preprocessing is fitted on the training split only (no leakage)
and replayed unchanged at prediction time.
"""
from datetime import date

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin, clone
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.metrics import r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from .config import CATEGORICAL, NUMERIC


class CarFeatureEngineer(BaseEstimator, TransformerMixin):
    """Normalises car names and turns manufacturing Year into Car_Age."""

    def __init__(self, reference_year=None):
        self.reference_year = reference_year

    def fit(self, X, y=None):
        self.reference_year_ = int(self.reference_year or date.today().year)
        return self

    def transform(self, X):
        X = pd.DataFrame(X).copy()
        X["Car_Name"] = X["Car_Name"].astype(str).str.strip().str.lower().str.replace(r"\s+", " ", regex=True)
        X["Car_Age"] = self.reference_year_ - pd.to_numeric(X["Year"], errors="coerce")
        return X.drop(columns=["Year"])


def build_pipeline(estimator, reference_year=None):
    """engineer -> (impute + encode / impute + scale) -> estimator."""
    categorical = Pipeline([
        ("impute", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ])
    numeric = Pipeline([
        ("impute", SimpleImputer(strategy="median")),
        ("scale", StandardScaler()),
    ])
    prep = ColumnTransformer(
        [("cat", categorical, CATEGORICAL), ("num", numeric, NUMERIC)],
        remainder="drop",
    )
    return Pipeline([
        ("engineer", CarFeatureEngineer(reference_year=reference_year)),
        ("prep", prep),
        ("model", estimator),
    ])


TARGET_TRANSFORMS = {
    "raw": "Selling price (lakh)",
    "log": "log(1 + selling price)",
    "retention": "Retention ratio (selling price / showroom price)",
}


class TargetTransformedRegressor(BaseEstimator):
    """Wraps a full pipeline and learns the target on a transformed scale.

    raw        -> predict selling price directly
    log        -> predict log(1 + price); tames right-skewed prices
    retention  -> predict selling_price / present_price (how much value a car
                  keeps) and multiply by the showroom price at prediction time

    The transform is picked per model by cross-validation on the training split.
    """

    def __init__(self, regressor=None, transform="raw"):
        self.regressor = regressor
        self.transform = transform

    def fit(self, X, y):
        y = np.asarray(y, dtype=float)
        if self.transform == "log":
            z = np.log1p(y)
        elif self.transform == "retention":
            z = y / X["Present_Price"].to_numpy(dtype=float)
        else:
            z = y
        self.regressor_ = clone(self.regressor).fit(X, z)
        return self

    def _inverse(self, z, X):
        z = np.asarray(z, dtype=float)
        if self.transform == "log":
            out = np.expm1(z)
        elif self.transform == "retention":
            out = z * X["Present_Price"].to_numpy(dtype=float)
        else:
            out = z
        return np.clip(out, 0, None)

    def predict(self, X):
        return self._inverse(self.regressor_.predict(X), X)

    def score(self, X, y):
        return r2_score(y, self.predict(X))

    # -- helpers used by the API ---------------------------------------------------
    @property
    def pipeline_(self):
        return self.regressor_

    def tree_predictions(self, X):
        """Per-tree predictions (original price scale) for forests, else None."""
        est = self.regressor_.named_steps["model"]
        if not hasattr(est, "estimators_"):
            return None
        Z = self.regressor_[:-1].transform(X)
        per_tree = np.column_stack([t.predict(Z) for t in est.estimators_])
        return np.column_stack([self._inverse(per_tree[:, i], X) for i in range(per_tree.shape[1])])

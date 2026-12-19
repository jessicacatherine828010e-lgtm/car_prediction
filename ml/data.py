"""Dataset loading, inspection and cleaning."""
import pandas as pd

from .config import DATA_PATH, FUEL_TYPES, REFERENCE_YEAR, SELLING_TYPES, TARGET, TRANSMISSIONS


def load_raw() -> pd.DataFrame:
    return pd.read_csv(DATA_PATH)


def _canonical(series: pd.Series, allowed: list[str]) -> pd.Series:
    lookup = {a.lower(): a for a in allowed}
    return series.astype(str).str.strip().str.lower().map(lookup)


def clean(raw: pd.DataFrame):
    """Return (clean_df, quality_report). The report is shown on the website."""
    df = raw.copy()
    df.columns = df.columns.str.strip()
    report = {
        "rows_raw": int(len(df)),
        "columns": int(df.shape[1]),
        "column_names": list(df.columns),
        "dtypes": {c: str(t) for c, t in df.dtypes.items()},
        "missing_values": {c: int(v) for c, v in df.isna().sum().items()},
    }

    # Types and category spelling
    df["Car_Name"] = df["Car_Name"].astype(str).str.strip().str.lower().str.replace(r"\s+", " ", regex=True)
    for col, allowed in [("Fuel_Type", FUEL_TYPES), ("Selling_type", SELLING_TYPES),
                         ("Transmission", TRANSMISSIONS)]:
        df[col] = _canonical(df[col], allowed)
    for col in ["Year", "Selling_Price", "Present_Price", "Driven_kms", "Owner"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    # Missing values: unusable rows (no target / unknown category) are dropped,
    # remaining gaps are imputed inside the model pipeline.
    before = len(df)
    df = df.dropna(subset=[TARGET, "Fuel_Type", "Selling_type", "Transmission"])
    report["rows_dropped_missing"] = int(before - len(df))

    # Exact duplicates would leak between train and test splits.
    report["duplicate_rows"] = int(df.duplicated().sum())
    df = df.drop_duplicates()

    # Physically impossible values
    before = len(df)
    df = df[(df[TARGET] > 0) & (df["Present_Price"] > 0) & (df["Driven_kms"] >= 0)
            & (df["Year"] <= REFERENCE_YEAR) & (df["Owner"] >= 0)]
    report["rows_dropped_invalid"] = int(before - len(df))

    for col in ["Year", "Driven_kms", "Owner"]:
        df[col] = df[col].astype(int)
    df = df.reset_index(drop=True)
    report["rows_clean"] = int(len(df))
    return df, report

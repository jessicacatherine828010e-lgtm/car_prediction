"""Exploratory data analysis: JSON for the website + Matplotlib figures."""
import json

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from .config import EDA_PATH, REFERENCE_YEAR, TARGET, VIS_DIR
from .data import clean, load_raw

NAVY, BLUE, CYAN = "#0b1020", "#2f7bff", "#22d3ee"


def _group(df, col, order=None):
    g = df.groupby(col).agg(count=(TARGET, "size"), avg_price=(TARGET, "mean"),
                            median_price=(TARGET, "median"),
                            avg_present=("Present_Price", "mean"),
                            avg_kms=("Driven_kms", "mean")).round(2)
    if order:
        g = g.reindex([o for o in order if o in g.index])
    return [{"label": str(i), **{k: float(v) for k, v in r.items()}} for i, r in g.iterrows()]


def build_eda(df: pd.DataFrame, quality: dict) -> dict:
    d = df.copy()
    d["Car_Age"] = REFERENCE_YEAR - d["Year"]

    edges = np.arange(0, 37.5, 2.5)
    counts, _ = np.histogram(d[TARGET], bins=edges)
    price_hist = [{"range": f"{lo:g}-{hi:g}", "from": float(lo), "to": float(hi), "count": int(c)}
                  for lo, hi, c in zip(edges[:-1], edges[1:], counts)]

    by_age = d.groupby("Car_Age").agg(avg_price=(TARGET, "mean"), count=(TARGET, "size")).round(2)
    corr = d[[TARGET, "Present_Price", "Driven_kms", "Car_Age", "Owner"]].corr()[TARGET].drop(TARGET)
    top = (d.groupby("Car_Name").agg(count=(TARGET, "size"), avg_price=(TARGET, "mean"))
           .sort_values(["count", "avg_price"], ascending=False).head(10).round(2))
    desc = d[["Year", TARGET, "Present_Price", "Driven_kms", "Owner", "Car_Age"]].describe().T.round(2)

    return {
        "quality": quality,
        "reference_year": REFERENCE_YEAR,
        "summary_stats": [{"column": c, **{k: float(v) for k, v in r.items()}} for c, r in desc.iterrows()],
        "price_distribution": price_hist,
        "price_vs_present": [{"present": float(r.Present_Price), "selling": float(r.Selling_Price), "fuel": r.Fuel_Type}
                             for r in d.itertuples()],
        "age_vs_price": {
            "points": [{"age": int(r.Car_Age), "selling": float(r.Selling_Price), "fuel": r.Fuel_Type} for r in d.itertuples()],
            "average": [{"age": int(a), **r.to_dict()} for a, r in by_age.iterrows()],
        },
        "kms_vs_price": [{"kms": int(r.Driven_kms), "selling": float(r.Selling_Price), "fuel": r.Fuel_Type}
                         for r in d.itertuples()],
        "fuel": _group(d, "Fuel_Type", ["Petrol", "Diesel", "CNG"]),
        "transmission": _group(d, "Transmission", ["Manual", "Automatic"]),
        "selling_type": _group(d, "Selling_type", ["Dealer", "Individual"]),
        "owner": _group(d, "Owner"),
        "correlation": [{"feature": k, "value": round(float(v), 3)} for k, v in corr.items()],
        "top_cars": [{"car": c, **r.to_dict()} for c, r in top.iterrows()],
        "targets": {"mean": round(float(d[TARGET].mean()), 3), "median": round(float(d[TARGET].median()), 3),
                    "min": float(d[TARGET].min()), "max": float(d[TARGET].max())},
    }


def _style(ax, title):
    ax.set_title(title, color="white", fontsize=10, pad=8)
    ax.set_facecolor("#111a33")
    ax.tick_params(colors="#9fb0d0", labelsize=8)
    for s in ax.spines.values():
        s.set_color("#25324f")


def save_eda_figure(df: pd.DataFrame):
    d = df.copy()
    d["Car_Age"] = REFERENCE_YEAR - d["Year"]
    fig, axes = plt.subplots(2, 4, figsize=(20, 9), facecolor=NAVY)
    a = axes.ravel()
    a[0].hist(d[TARGET], bins=np.arange(0, 37.5, 2.5), color=BLUE); _style(a[0], "Selling price distribution (lakh)")
    a[1].scatter(d.Present_Price, d[TARGET], s=10, color=CYAN, alpha=.7); _style(a[1], "Selling vs present price")
    a[2].scatter(d.Car_Age, d[TARGET], s=10, color=CYAN, alpha=.7); _style(a[2], "Car age vs selling price")
    a[3].scatter(d.Driven_kms, d[TARGET], s=10, color=CYAN, alpha=.7); _style(a[3], "Driven km vs selling price")
    for ax, col, title in [(a[4], "Fuel_Type", "Fuel type"), (a[5], "Transmission", "Transmission"),
                           (a[6], "Selling_type", "Selling type"), (a[7], "Owner", "Previous owners")]:
        vc = d[col].value_counts()
        ax.bar(vc.index.astype(str), vc.values, color=BLUE); _style(ax, title)
    fig.tight_layout()
    VIS_DIR.mkdir(exist_ok=True)
    fig.savefig(VIS_DIR / "eda_overview.png", dpi=110, facecolor=NAVY)
    plt.close(fig)


def run():
    raw = load_raw()
    df, quality = clean(raw)
    eda = build_eda(df, quality)
    EDA_PATH.parent.mkdir(exist_ok=True)
    EDA_PATH.write_text(json.dumps(eda, indent=2))
    save_eda_figure(df)
    return df, eda


if __name__ == "__main__":
    run()
    print("EDA written to", EDA_PATH)

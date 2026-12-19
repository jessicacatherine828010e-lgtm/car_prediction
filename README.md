# Marque: AI-Powered Car Price Prediction

A full-stack machine-learning web app that estimates a used car's selling price.
It is built on **your uploaded `car data.csv`**: a Python/scikit-learn backend trains and serves the model, and a
React interface (analytics dashboard, prediction form, model performance, PDF reports) talks to it through a Flask API.

Nothing on the site is hard-coded. Every statistic, chart and prediction comes from the dataset or the saved model.

## Results (from the last training run)

| Model | Test R² | MAE (₹ lakh) | MSE | RMSE | 5-fold CV R² |
|---|---|---|---|---|---|
| Linear Regression | 0.851 | 1.066 | 3.830 | 1.957 | 0.930 |
| Decision Tree | 0.955 | 0.579 | 1.171 | 1.082 | 0.964 |
| **Random Forest (saved)** | **0.956** | 0.658 | 1.141 | 1.068 | 0.974 |

60 cars were held out for testing. Re-running `python -m ml.train` regenerates `models/metrics.json`, which is what
the website displays, so these figures always match the app. The Random Forest and Decision Tree are close; a different
random split could swap them, which the Performance page says openly.

## Project structure

```
car-price-prediction/
├── dataset/car data.csv         your data (read-only source of truth)
├── ml/                          machine-learning code
│   ├── config.py                paths, seeds, reference year
│   ├── data.py                  load, inspect, clean
│   ├── features.py              car-age feature, encoders, pipeline, target transforms
│   ├── eda.py                   exploratory analysis -> models/eda.json + PNG
│   └── train.py                 train, tune, evaluate, select, save
├── models/                      best_model.joblib, metrics.json, eda.json
├── visualizations/              Matplotlib PNGs (eda_overview.png, model_performance.png)
├── backend/                     Flask API
│   ├── app.py                   routes and error handling
│   ├── predictor.py             validation, prediction, explanation
│   ├── requirements.txt
│   └── tests/test_api.py        21 API tests
└── frontend/                    React + Vite + Tailwind + Framer Motion + Recharts
    └── src/ pages, components, hooks, lib, test
```

## Requirements

- Python 3.10 or newer
- Node.js 18 or newer (with npm)

## Install and run

Open **two terminals** in the project folder.

### 1. Backend (Python)

macOS / Linux:
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
python -m ml.train            # optional: a trained model is already included
python backend/app.py         # API on http://127.0.0.1:5000
```

Windows (PowerShell):
```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
python -m ml.train
python backend/app.py
```

Training takes about a minute. If the saved model is missing or was made with a different scikit-learn version,
the backend retrains automatically on start-up.

### 2. Frontend (React)

```bash
cd frontend
npm install
npm run dev                   # open http://localhost:5173
```

The dev server proxies `/api` to Flask, so no extra configuration is needed.

### Single-server mode (optional)

```bash
cd frontend && npm install && npm run build && cd ..
python backend/app.py         # now serves the site AND the API at http://127.0.0.1:5000
```

## Tests

```bash
python -m pytest backend/tests -q            # API, validation, model sanity (21 tests)

# End-to-end: renders every React page against the live API and submits the prediction form.
python backend/app.py &                       # start the API first
cd frontend && VITE_API_URL=http://127.0.0.1:5000 npm test
```

## How the machine learning works

1. **Read and inspect**: 301 rows, 9 columns, no missing values, 2 exact duplicate rows.
2. **Clean**: types and category spellings normalised, duplicates removed *before* splitting so no car appears in both train and test.
3. **Feature engineering**: `Car_Age = reference_year - Year`. The reference year (the year of training) is stored inside the saved pipeline, so predictions do not drift as calendar years pass.
4. **Preprocessing (inside the sklearn Pipeline)**: median imputation and scaling for numbers; most-frequent imputation and one-hot encoding for categories. Unseen car names are ignored safely.
5. **Split first, fit second**: 80/20 train/test split with a fixed seed; every transformer is fitted on training data only and re-fitted inside each cross-validation fold, so there is no data leakage.
6. **Models**: Linear Regression, Decision Tree and Random Forest, each tuned with 5-fold cross-validation on the training split.
7. **Target transform chosen by cross-validation**: each model may learn the raw price, the log price, or the *retention ratio* (selling price ÷ showroom price, multiplied back at prediction time). The trees do much better on the retention ratio (resale value is naturally a fraction of showroom price). The choice is made on training data only.
8. **Evaluate once on the held-out cars**: R², MAE, MSE, RMSE. The best R² wins and is saved with Joblib as one pipeline (feature engineering, encoding and model).
9. **Serve**: `/api/predict` validates the input, runs the *same* saved pipeline, clips at zero, and returns the price, a likely range (spread of the forest's trees), an explanation computed from the data, and warnings (unknown car, out-of-range inputs).

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Server and model status |
| GET | `/api/summary` | Headline figures for the home page |
| GET | `/api/options` | Dropdown values, input limits, known car names |
| GET | `/api/eda` | Dataset analysis for the charts |
| GET | `/api/metrics` | Model comparison, test predictions, feature importance |
| POST | `/api/predict` | Predict a price |
| GET | `/api/visualizations/<file>` | Matplotlib PNGs |

Example:

```bash
curl -X POST http://127.0.0.1:5000/api/predict -H "Content-Type: application/json" -d '{
  "car_name": "fortuner", "year": 2015, "present_price": 35, "driven_kms": 60000,
  "fuel_type": "Diesel", "selling_type": "Dealer", "transmission": "Automatic", "owner": 0 }'
```

Invalid input returns HTTP 422 with per-field messages; malformed JSON returns 400.

## Customising

- **Contact form**: set your address in `frontend/src/config.js` (`CONTACT_EMAIL`). The form opens a pre-filled email.
- **Hero photo**: put `hero-car.jpg` in `frontend/public/images/` to replace the illustrated car.
- **Different data**: replace `dataset/car data.csv` (same columns) and run `python -m ml.train`.
- **API on another host**: set `VITE_API_URL` when building the frontend.

## Things worth knowing about the data

- Prices are in **₹ lakh** (1 lakh = ₹100,000).
- The file contains motorcycles and scooters (Bajaj, Hero, Honda Activa...) as well as cars, so cheap vehicles are part of what the model learns. For a cars-only model, filter those rows in `ml/data.py`.
- Only 2 CNG cars and 11 cars with previous owners exist, so estimates for those are less reliable (the app warns about CNG).
- A 299-row dataset gives noisy test scores; treat the figures as a guide, not a guarantee. Predictions are estimates, not market prices.

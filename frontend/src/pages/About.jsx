import { Link } from "react-router-dom";
import { Async } from "../components/States.jsx";
import { Card, PageHeader } from "../components/Ui.jsx";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";

const STACK = [
  ["Frontend", "React 18, Vite, Tailwind CSS, Framer Motion, Recharts, jsPDF"],
  ["Backend", "Python, Flask, Flask-CORS"],
  ["Machine learning", "scikit-learn, Pandas, NumPy, Matplotlib, Joblib"],
  ["Models", "Linear Regression, Decision Tree Regressor, Random Forest Regressor"],
];
const ENDPOINTS = [
  ["GET", "/api/health", "Server and model status"],
  ["GET", "/api/summary", "Headline figures for the home page"],
  ["GET", "/api/options", "Dropdown values, input limits and known car names"],
  ["GET", "/api/eda", "Exploratory analysis computed from the dataset"],
  ["GET", "/api/metrics", "Model comparison, test predictions, feature importance"],
  ["POST", "/api/predict", "Validate the inputs and return a price from the saved model"],
];

function Method({ m }) {
  const d = m.dataset;
  const missing = Object.values(d.missing_values).reduce((a, b) => a + b, 0);
  const steps = [
    ["Dataset collection", `car data.csv holds ${d.rows_raw} records and ${d.columns} columns: car name, year, selling price, present price, kilometres, fuel, seller type, transmission and owners. Prices are in ₹ lakh.`],
    ["Preprocessing", `Types were checked, ${missing} missing values found and ${d.duplicate_rows} exact duplicate rows removed. Duplicates are dropped before splitting, otherwise a car could appear in both training and test sets and inflate the score.`],
    ["Exploratory analysis", "Price, age, mileage, fuel type, transmission, seller type and owner count were charted against selling price. See the Analytics page."],
    ["Feature engineering", `Car age is calculated as ${m.reference_year} minus the manufacturing year. The reference year is fixed inside the saved model, so predictions stay consistent as calendar years pass. Categories are one-hot encoded (${d.encoded_features} model columns in total) and numbers are scaled.`],
    ["Train/test split", `${d.train_size} cars for training and ${d.test_size} for testing (random split, seed ${d.random_state}). The split happens before any fitting.`],
    ["Training and tuning", `Each model is tuned with ${d.cv_folds}-fold cross-validation on the training cars only. Preprocessing is part of the pipeline, so it is refitted inside every fold and never sees validation data.`],
    ["Evaluation", "R², MAE, MSE and RMSE are measured once on the held-out test cars. The model with the highest test R² is kept."],
    ["Saving", "The winning pipeline (feature engineering, encoding and model) is saved with Joblib. The API loads that one file, so predictions use the exact preprocessing used in training."],
  ];
  return (
    <ol className="space-y-6">
      {steps.map(([t, body], i) => (
        <li key={t} className="flex gap-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-cyan2/50 bg-cyan2/10 text-sm font-semibold text-cyan2">{i + 1}</span>
          <div><h3 className="text-base font-semibold">{t}</h3><p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-400">{body}</p></div>
        </li>))}
    </ol>
  );
}

export default function About() {
  const state = useApi(api.metrics);
  return (
    <>
      <PageHeader title="About this project">
        A used-car price estimator built end to end: data cleaning, model comparison, a saved scikit-learn pipeline, a Flask API and this React interface.
      </PageHeader>
      <div className="section grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Methodology">
          <Async state={state}>{(m) => <Method m={m} />}</Async>
        </Card>
        <div className="space-y-6">
          <Card title="Technology">
            <dl className="space-y-4 text-sm">{STACK.map(([k, v]) => <div key={k}><dt className="font-semibold text-white">{k}</dt><dd className="mt-0.5 text-slate-400">{v}</dd></div>)}</dl>
          </Card>
          <Card title="Honest limitations">
            <ul className="space-y-2.5 text-sm leading-relaxed text-slate-400">
              <li>Estimates come from a few hundred historical listings, not a live market.</li>
              <li>The dataset also contains motorcycles and scooters (for example Bajaj Pulsar and Honda Activa) next to cars, so very cheap vehicles are part of what the model learned.</li>
              <li>Condition, accidents, location and service history are not in the data.</li>
              <li>The model is trained on the cars in the dataset. Car names it has not seen are handled, but with less accuracy.</li>
            </ul>
          </Card>
        </div>
      </div>
      <section className="section mt-6">
        <Card title="API endpoints" note="The React app talks to the Python backend only through these routes.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px]">
              <thead><tr><th className="th">Method</th><th className="th">Path</th><th className="th">Purpose</th></tr></thead>
              <tbody>{ENDPOINTS.map(([mth, p, d]) => (
                <tr key={p} className="border-t border-white/5">
                  <td className="td"><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${mth === "POST" ? "bg-amber2/20 text-amber2" : "bg-electric/20 text-electric"}`}>{mth}</span></td>
                  <td className="td font-mono text-cyan2">{p}</td><td className="td text-slate-400">{d}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </Card>
      </section>
      <section className="section mt-10 text-center">
        <Link to="/predict" className="btn-primary text-base">Try the predictor</Link>
      </section>
    </>
  );
}

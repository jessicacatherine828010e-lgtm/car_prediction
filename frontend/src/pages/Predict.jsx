import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Async } from "../components/States.jsx";
import { Card, PageHeader, Segmented } from "../components/Ui.jsx";
import AnimatedNumber from "../components/AnimatedNumber.jsx";
import CarArt from "../components/CarArt.jsx";
import { api, ApiError } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { useHistory } from "../hooks/useHistory.js";
// jsPDF is large, so it is only loaded when someone asks for a report.
const downloadReport = (...a) => import("../lib/pdf.js").then((m) => m.downloadReport(...a));
import { lakh, num, rupees } from "../lib/format.js";

const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

function Field({ id, label, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm text-rose-300" role="alert">{error}</p>}
    </div>
  );
}

function SliderField({ id, label, value, onChange, min, max, step, error, hint, unit, display }) {
  const n = Number(value);
  const fill = Number.isFinite(n) ? Math.min(100, Math.max(0, ((n - min) / (max - min)) * 100)) : 0;
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="flex items-center gap-4">
        <input type="range" aria-label={`${label} slider`} min={min} max={max} step={step} value={Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min}
          style={{ "--fill": `${fill}%` }} onChange={(e) => onChange(e.target.value)} />
        <div className="relative w-36 shrink-0">
          <input id={id} type="number" inputMode="decimal" min={min} step={step} value={value} onChange={(e) => onChange(e.target.value)}
            aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
            className={`field !py-2.5 ${unit ? "pr-14" : ""} ${error ? "field-error" : ""}`} />
          {unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">{unit}</span>}
        </div>
      </div>
      {display && <p className="mt-1.5 text-xs text-slate-500">{display}</p>}
    </Field>
  );
}

const defaults = (o) => ({
  car_name: "", year: String(Math.min(o.reference_year - 8, o.ranges.year[1])), present_price: "8", driven_kms: "40000",
  fuel_type: "Petrol", selling_type: "Dealer", transmission: "Manual", owner: 0,
});

function validate(f, o) {
  const e = {};
  if (!f.car_name.trim()) e.car_name = "Enter or choose a car name.";
  const y = Number(f.year);
  if (f.year === "" || !Number.isInteger(y)) e.year = "Enter a whole year, like 2015.";
  else if (y < o.limits.year[0] || y > o.limits.year[1]) e.year = `Year must be between ${o.limits.year[0]} and ${o.limits.year[1]}.`;
  const p = Number(f.present_price);
  if (f.present_price === "" || !Number.isFinite(p)) e.present_price = "Enter the showroom price in lakh.";
  else if (p < o.limits.present_price[0] || p > o.limits.present_price[1]) e.present_price = `Price must be between ${o.limits.present_price[0]} and ${o.limits.present_price[1]} lakh.`;
  const k = Number(f.driven_kms);
  if (f.driven_kms === "" || !Number.isInteger(k)) e.driven_kms = "Enter whole kilometres, like 40000.";
  else if (k < 0 || k > o.limits.driven_kms[1]) e.driven_kms = `Kilometres must be between 0 and ${num(o.limits.driven_kms[1])}.`;
  return e;
}

function RangeBar({ low, high, price }) {
  const span = Math.max(high - low, 0.0001);
  const at = ((price - low) / span) * 100;
  return (
    <div className="mt-5">
      <div className="relative h-2 rounded-full bg-white/10">
        <div className="absolute inset-y-0 left-0 right-0 rounded-full bg-gradient-to-r from-electric/60 to-cyan2/60" />
        <motion.span initial={{ left: "50%" }} animate={{ left: `${at}%` }} transition={{ type: "spring", stiffness: 120, damping: 16 }}
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-ink bg-white shadow-cyan" />
      </div>
      <div className="mt-2 flex justify-between text-xs text-slate-400"><span>{lakh(low)}</span><span>{lakh(high)}</span></div>
    </div>
  );
}

function ResultCard({ result, onPdf }) {
  const c = result.car;
  const rows = [
    ["Car", titleCase(c.name)], ["Year", `${c.year} (${c.age} years old)`], ["Showroom price", lakh(c.present_price)],
    ["Kilometres", num(c.driven_kms)], ["Fuel", c.fuel_type], ["Seller", c.selling_type], ["Transmission", c.transmission], ["Previous owners", c.owner],
  ];
  return (
    <motion.div initial={{ opacity: 0, y: 24, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ type: "spring", stiffness: 140, damping: 18 }}
      className="glass-strong relative overflow-hidden p-6 sm:p-7" aria-live="polite">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cyan2/20 blur-3xl" aria-hidden />
      <p className="text-sm font-medium text-slate-300">Estimated selling price</p>
      <div className="mt-1 font-display text-5xl font-extrabold text-white sm:text-6xl">
        <AnimatedNumber value={result.predicted_price} decimals={2} prefix="₹" immediate duration={1.1} />
        <span className="ml-2 text-xl font-semibold text-slate-400">lakh</span>
      </div>
      <p className="mt-1 text-slate-400">About {rupees(result.predicted_price)}</p>
      <RangeBar low={result.price_range.low} high={result.price_range.high} price={result.predicted_price} />
      <p className="mt-2 text-xs text-slate-500">Likely range: {result.price_range.basis}.</p>

      {result.warnings.length > 0 && (
        <ul className="mt-5 space-y-2" aria-label="Warnings">
          {result.warnings.map((w) => <li key={w} className="rounded-xl border border-amber2/30 bg-amber2/10 px-4 py-2.5 text-sm text-amber-100">{w}</li>)}
        </ul>
      )}

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-white/10 pt-5 text-sm">
        {rows.map(([k, v]) => <div key={k}><dt className="text-slate-500">{k}</dt><dd className="font-medium text-white">{v}</dd></div>)}
      </dl>

      <div className="mt-6 rounded-xl border border-white/10 bg-ink/50 p-4">
        <p className="text-sm font-semibold text-white">Model used: {result.model}</p>
        <p className="mt-1 text-xs text-slate-400">
          Test results: R² {result.model_metrics.r2.toFixed(3)}, MAE ₹{result.model_metrics.mae.toFixed(2)} lakh, RMSE ₹{result.model_metrics.rmse.toFixed(2)} lakh.
          Learns the target as {result.target_transform?.toLowerCase()}.
        </p>
      </div>
      <h3 className="mt-6 text-base font-semibold">Why this estimate</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">{result.explanation}</p>
      <p className="mt-4 rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-slate-400">{result.disclaimer}</p>
      <button onClick={onPdf} className="btn-ghost mt-5 w-full">Download report (PDF)</button>
    </motion.div>
  );
}

function PredictForm({ options }) {
  const [form, setForm] = useState(() => defaults(options));
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const history = useHistory();
  const resultRef = useRef(null);

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const known = useMemo(() => Object.fromEntries(options.cars.map((c) => [c.name, c])), [options]);
  const match = known[form.car_name.trim().toLowerCase()];
  const r = options.limits;

  const submit = async (e) => {
    e.preventDefault();
    setBanner(null);
    const local = validate(form, options);
    setErrors(local);
    if (Object.keys(local).length) return;
    setLoading(true);
    try {
      const res = await api.predict({ ...form, year: Number(form.year), present_price: Number(form.present_price), driven_kms: Number(form.driven_kms) });
      setResult(res);
      history.add(res);
      requestAnimationFrame(() => window.innerWidth < 1024 && resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      setResult(null);
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      setBanner(err.message);
    } finally { setLoading(false); }
  };

  const reset = () => { setForm(defaults(options)); setErrors({}); setBanner(null); setResult(null); };
  const load = (res) => {
    const c = res.car;
    setForm({ car_name: c.name, year: String(c.year), present_price: String(c.present_price), driven_kms: String(c.driven_kms), fuel_type: c.fuel_type, selling_type: c.selling_type, transmission: c.transmission, owner: c.owner });
    setErrors({}); setBanner(null); setResult(res);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <div className="section grid items-start gap-8 lg:grid-cols-[1.05fr_.95fr]">
        <form onSubmit={submit} noValidate className="glass space-y-6 p-6 sm:p-8" aria-label="Car details">
          <Field id="car_name" label="Car name" error={errors.car_name}
            hint={match ? `Seen ${match.count} times in the data. Typical showroom price: ₹${match.typical_present_price} lakh.` : form.car_name.trim() ? "Not in the dataset. You can still predict, but the model will ignore the name." : "Start typing to see models from the dataset."}>
            <input id="car_name" list="car-names" autoComplete="off" placeholder="e.g. swift, city, fortuner" value={form.car_name} onChange={(e) => set("car_name")(e.target.value)}
              aria-invalid={!!errors.car_name} aria-describedby={errors.car_name ? "car_name-error" : undefined}
              className={`field ${errors.car_name ? "field-error" : ""}`} />
            <datalist id="car-names">{options.cars.map((c) => <option key={c.name} value={c.name} />)}</datalist>
            {match && (
              <button type="button" onClick={() => set("present_price")(String(match.typical_present_price))} className="mt-2 text-sm text-cyan2 underline-offset-4 hover:underline">
                Use ₹{match.typical_present_price} lakh as the showroom price
              </button>
            )}
          </Field>

          <SliderField id="year" label="Manufacturing year" value={form.year} onChange={set("year")} min={options.ranges.year[0]} max={r.year[1]} step={1} error={errors.year}
            hint={`The training data covers ${options.ranges.year[0]} to ${options.ranges.year[1]}.`} />
          <SliderField id="present_price" label="Present showroom price" unit="lakh" value={form.present_price} onChange={set("present_price")} min={0.5} max={50} step={0.1} error={errors.present_price}
            hint="What the same car costs new today, in ₹ lakh (1 lakh = ₹100,000)." />
          <SliderField id="driven_kms" label="Kilometres driven" unit="km" value={form.driven_kms} onChange={set("driven_kms")} min={0} max={200000} step={1000} error={errors.driven_kms}
            display={Number.isFinite(Number(form.driven_kms)) && form.driven_kms !== "" ? `${num(Number(form.driven_kms))} km on the odometer` : null} />

          <div className="grid gap-6 sm:grid-cols-2">
            <Field id="fuel" label="Fuel type" error={errors.fuel_type}><Segmented label="Fuel type" options={options.fuel_types} value={form.fuel_type} onChange={set("fuel_type")} /></Field>
            <Field id="transmission" label="Transmission" error={errors.transmission}><Segmented label="Transmission" options={options.transmissions} value={form.transmission} onChange={set("transmission")} /></Field>
            <Field id="selling" label="Selling type" error={errors.selling_type}><Segmented label="Selling type" options={options.selling_types} value={form.selling_type} onChange={set("selling_type")} /></Field>
            <Field id="owner" label="Previous owners" error={errors.owner}><Segmented label="Previous owners" options={options.owners.map((o) => ({ value: o, label: o === 3 ? "3+" : String(o) }))} value={form.owner} onChange={set("owner")} /></Field>
          </div>
          {form.fuel_type === "CNG" && <p className="rounded-xl border border-amber2/30 bg-amber2/10 px-4 py-2.5 text-sm text-amber-100">Only 2 CNG cars were in the training data, so a CNG estimate is less reliable.</p>}

          {banner && <p className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200" role="alert">{banner}</p>}

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" disabled={loading} className="btn-primary flex-1 text-base sm:flex-none">
              {loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/30 border-t-ink" aria-hidden />Estimating</> : "Predict My Car Price"}
            </button>
            <button type="button" onClick={reset} className="btn-ghost">Reset form</button>
          </div>
        </form>

        <div ref={resultRef} className="scroll-mt-24 lg:sticky lg:top-24">
          <AnimatePresence mode="wait">
            {result ? <ResultCard key={result.predicted_price + result.car.name + result.car.year} result={result} onPdf={() => downloadReport(result)} />
              : (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="glass p-8 text-center">
                  <CarArt className="mx-auto max-w-sm opacity-90" />
                  <h2 className="mt-4 text-xl font-semibold">Your estimate will appear here</h2>
                  <p className="mx-auto mt-2 max-w-xs text-sm text-slate-400">Fill in the car's details and choose Predict My Car Price.</p>
                </motion.div>
              )}
          </AnimatePresence>
        </div>
      </div>

      <section className="section mt-14" aria-labelledby="history-title">
        <Card title="Prediction history" note="Saved in this browser only. Newest first."
          action={history.items.length > 0 && <button onClick={history.clear} className="btn-ghost !px-4 !py-2 text-sm">Clear history</button>}>
          {history.items.length === 0 ? (
            <p className="py-6 text-center text-slate-400">No predictions yet. Your estimates will be listed here.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead><tr><th className="th">When</th><th className="th">Car</th><th className="th">Year</th><th className="th">Estimate</th><th className="th">Model</th><th className="th"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {history.items.map((h) => (
                    <tr key={h.id} className="border-t border-white/5">
                      <td className="td text-slate-400">{new Date(h.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</td>
                      <td className="td">{titleCase(h.result.car.name)}</td>
                      <td className="td">{h.result.car.year}</td>
                      <td className="td font-semibold text-white">{lakh(h.result.predicted_price)}</td>
                      <td className="td text-slate-400">{h.result.model}</td>
                      <td className="td"><div className="flex justify-end gap-2">
                        <button className="rounded-lg px-2.5 py-1 text-sm text-cyan2 hover:bg-white/5" onClick={() => load(h.result)}>View</button>
                        <button className="rounded-lg px-2.5 py-1 text-sm text-slate-300 hover:bg-white/5" onClick={() => downloadReport(h.result, new Date(h.at))}>PDF</button>
                        <button className="rounded-lg px-2.5 py-1 text-sm text-rose-300 hover:bg-white/5" onClick={() => history.remove(h.id)} aria-label={`Delete ${h.result.car.name} prediction`}>Delete</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>
    </>
  );
}

export default function Predict() {
  const state = useApi(api.options);
  return (
    <>
      <PageHeader title="Predict your car's price">
        Enter the details below. The estimate comes from the trained model on the server, using the same preprocessing it learned from.
      </PageHeader>
      <Async state={state}>{(options) => <PredictForm options={options} />}</Async>
    </>
  );
}

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { Async } from "../components/States.jsx";
import { Card, PageHeader, Segmented, Stat } from "../components/Ui.jsx";
import AnimatedNumber from "../components/AnimatedNumber.jsx";
import { COLORS, MODEL_COLORS, ChartTooltip, axis, grid } from "../components/chartKit.jsx";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";

function verdict(m) {
  const sorted = [...m.models].sort((a, b) => b.r2 - a.r2);
  const [best, second, third] = sorted;
  const cvBest = [...m.models].sort((a, b) => b.cv_r2_mean - a.cv_r2_mean)[0];
  const gap = best.r2 - second.r2;
  const parts = [
    `${best.name} performed best on the ${m.dataset.test_size} cars held back for testing: R² ${best.r2.toFixed(3)}, with a typical error (MAE) of ₹${best.mae.toFixed(2)} lakh and RMSE of ₹${best.rmse.toFixed(2)} lakh.`,
    `${second.name} followed at R² ${second.r2.toFixed(3)} and ${third.name} at ${third.r2.toFixed(3)}.`,
  ];
  if (gap < 0.01) parts.push(`The gap between the top two is only ${gap.toFixed(3)} R², small enough that a different random split could swap them.`);
  parts.push(cvBest.name === best.name
    ? `Five-fold cross-validation on the training data agrees: ${best.name} also ranks first there (R² ${best.cv_r2_mean.toFixed(3)}).`
    : `Cross-validation on the training data ranks ${cvBest.name} first, so the two views disagree and the choice is close.`);
  const lin = m.models.find((x) => x.name === "Linear Regression");
  if (lin && lin.name !== best.name) parts.push(`Linear Regression trails because depreciation is not a straight line: tree models capture how value drops faster in a car's early years.`);
  return parts.join(" ");
}

function Histogram({ rows, model }) {
  const bins = useMemo(() => {
    const res = rows.map((r) => r.actual - r[model]);
    const w = 0.5, lo = Math.floor(Math.min(...res) / w) * w, hi = Math.ceil(Math.max(...res) / w) * w;
    const out = [];
    for (let s = lo; s < hi; s += w) out.push({ label: `${s.toFixed(1)}`, from: s, count: res.filter((v) => v >= s && v < s + w).length });
    return out;
  }, [rows, model]);
  return (
    <ResponsiveContainer>
      <BarChart data={bins} margin={{ top: 8, right: 8, left: -12, bottom: 18 }}>
        <CartesianGrid {...grid} vertical={false} />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" label={{ value: "Error band start (lakh)", position: "insideBottom", offset: -12, fill: "#94a3b8", fontSize: 12 }} />
        <YAxis {...axis} allowDecimals={false} />
        <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} content={<ChartTooltip render={(p) => <div className="text-slate-300">Error from {p.label} lakh: <b className="text-white">{p.count} cars</b></div>} />} />
        <ReferenceLine x="0.0" stroke="#fff" strokeOpacity={0.4} />
        <Bar dataKey="count" fill={MODEL_COLORS[model]} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function Dashboard({ m }) {
  const best = m.models.find((x) => x.is_best);
  const [model, setModel] = useState(best.name);
  const names = m.models.map((x) => x.name);
  const rows = m.test_predictions;
  const pts = rows.map((r) => ({ actual: r.actual, predicted: r[model], residual: +(r.actual - r[model]).toFixed(3), car: r.car, year: r.year }));
  const max = Math.ceil(Math.max(...pts.map((p) => Math.max(p.actual, p.predicted))) / 5) * 5;
  const compare = m.models.map((x) => ({ name: x.name, "R²": x.r2, MAE: x.mae, RMSE: x.rmse }));
  const carTip = (p) => (
    <div className="space-y-0.5 text-slate-300">
      <div className="font-semibold capitalize text-white">{p.car} {p.year}</div>
      <div>Actual: <b className="text-white">₹{p.actual.toFixed(2)} lakh</b></div>
      <div>Predicted: <b className="text-white">₹{p.predicted.toFixed(2)} lakh</b></div>
      <div>Error: <b className="text-white">{p.residual > 0 ? "+" : ""}{p.residual.toFixed(2)}</b></div>
    </div>
  );

  return (
    <>
      <section className="section grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[["R² score", best.r2, 3, "1.0 is a perfect fit"], ["Mean absolute error", best.mae, 3, "lakh, average miss"], ["Mean squared error", best.mse, 3, "lakh², punishes big misses"], ["Root mean squared error", best.rmse, 3, "lakh, same units as price"]].map(([l, v, d, h]) => (
          <div key={l} className="glass p-5"><Stat label={`${l} (${best.name})`} hint={h}><AnimatedNumber value={v} decimals={d} /></Stat></div>
        ))}
      </section>

      <section className="section mt-6">
        <Card title="Which model wins?">
          <p className="max-w-4xl leading-relaxed text-slate-300">{verdict(m)}</p>
          <p className="mt-3 max-w-4xl text-sm leading-relaxed text-slate-400">{m.selection_basis}</p>
        </Card>
      </section>

      <section className="section mt-6">
        <Card title="Test-set results" note={`Scored on ${m.dataset.test_size} cars the models never saw during training or tuning.`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead><tr>{["Model", "R²", "MAE", "MSE", "RMSE", "CV R² (5-fold)", "Train R²", "Target learned as"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>
                {m.models.map((x) => (
                  <tr key={x.name} className={`border-t border-white/5 ${x.is_best ? "bg-cyan2/[0.07]" : ""}`}>
                    <td className="td font-semibold text-white"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: MODEL_COLORS[x.name] }} />{x.name}{x.is_best && <span className="ml-2 rounded-full bg-cyan2/20 px-2 py-0.5 text-xs text-cyan2">Best</span>}</td>
                    <td className="td">{x.r2.toFixed(4)}</td><td className="td">{x.mae.toFixed(4)}</td><td className="td">{x.mse.toFixed(4)}</td><td className="td">{x.rmse.toFixed(4)}</td>
                    <td className="td">{x.cv_r2_mean.toFixed(3)} ± {x.cv_r2_std.toFixed(3)}</td><td className="td">{x.train_r2.toFixed(3)}</td>
                    <td className="td text-slate-400">{x.target_transform_label}</td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="section mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="R² score comparison" note="Higher is better.">
          <div className="h-64"><ResponsiveContainer>
            <BarChart data={compare} margin={{ top: 16, right: 8, left: -8 }}>
              <CartesianGrid {...grid} vertical={false} /><XAxis dataKey="name" {...axis} /><YAxis domain={[0, 1]} {...axis} />
              <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} content={<ChartTooltip />} />
              <Bar dataKey="R²" radius={[8, 8, 0, 0]} maxBarSize={80}>{compare.map((c) => <Cell key={c.name} fill={MODEL_COLORS[c.name]} />)}</Bar>
            </BarChart></ResponsiveContainer></div>
        </Card>
        <Card title="MAE and RMSE comparison" note="Lower is better. Both are in ₹ lakh.">
          <div className="h-64"><ResponsiveContainer>
            <BarChart data={compare} margin={{ top: 16, right: 8, left: -8 }}>
              <CartesianGrid {...grid} vertical={false} /><XAxis dataKey="name" {...axis} /><YAxis {...axis} />
              <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} content={<ChartTooltip />} />
              <Legend wrapperStyle={{ color: "#cbd5e1", fontSize: 13 }} iconType="circle" />
              <Bar dataKey="MAE" fill={COLORS.blue} radius={[6, 6, 0, 0]} maxBarSize={44} />
              <Bar dataKey="RMSE" fill={COLORS.cyan} radius={[6, 6, 0, 0]} maxBarSize={44} />
            </BarChart></ResponsiveContainer></div>
        </Card>
      </section>

      <section className="section mt-10 flex flex-wrap items-center gap-3">
        <span className="text-sm text-slate-400">Inspect predictions from:</span>
        <Segmented label="Model" options={names} value={model} onChange={setModel} size="sm" />
      </section>

      <section className="section mt-4 grid gap-6 lg:grid-cols-2">
        <Card title="Actual vs predicted price" note="Each dot is one test car. The closer to the dashed line, the better the prediction.">
          <div className="h-80"><ResponsiveContainer>
            <ScatterChart margin={{ top: 8, right: 16, bottom: 22, left: 0 }}>
              <CartesianGrid {...grid} />
              <XAxis type="number" dataKey="actual" domain={[0, max]} {...axis} label={{ value: "Actual price (lakh)", position: "insideBottom", offset: -12, fill: "#94a3b8", fontSize: 12 }} />
              <YAxis type="number" dataKey="predicted" domain={[0, max]} {...axis} label={{ value: "Predicted (lakh)", angle: -90, position: "insideLeft", fill: "#94a3b8", fontSize: 12, dx: 4 }} />
              <ZAxis range={[44, 44]} />
              <ReferenceLine segment={[{ x: 0, y: 0 }, { x: max, y: max }]} stroke="#fff" strokeOpacity={0.5} strokeDasharray="6 5" />
              <Tooltip content={<ChartTooltip render={carTip} />} />
              <Scatter data={pts} fill={MODEL_COLORS[model]} fillOpacity={0.85} />
            </ScatterChart></ResponsiveContainer></div>
        </Card>
        <Card title="Residual errors" note="Actual minus predicted. Points scattered evenly around zero mean no systematic bias.">
          <div className="h-80"><ResponsiveContainer>
            <ScatterChart margin={{ top: 8, right: 16, bottom: 22, left: 0 }}>
              <CartesianGrid {...grid} />
              <XAxis type="number" dataKey="predicted" {...axis} label={{ value: "Predicted price (lakh)", position: "insideBottom", offset: -12, fill: "#94a3b8", fontSize: 12 }} />
              <YAxis type="number" dataKey="residual" {...axis} label={{ value: "Error (lakh)", angle: -90, position: "insideLeft", fill: "#94a3b8", fontSize: 12, dx: 4 }} />
              <ZAxis range={[44, 44]} />
              <ReferenceLine y={0} stroke="#fff" strokeOpacity={0.5} strokeDasharray="6 5" />
              <Tooltip content={<ChartTooltip render={carTip} />} />
              <Scatter data={pts} fill={MODEL_COLORS[model]} fillOpacity={0.85} />
            </ScatterChart></ResponsiveContainer></div>
        </Card>
        <Card title="Distribution of errors" note="How many test cars missed by each amount. A tall bar at zero is what you want.">
          <div className="h-72"><Histogram rows={rows} model={model} /></div>
        </Card>
        <Card title={`What the ${best.name} relies on`} note="Share of the model's accuracy lost when each input is shuffled on the test set (permutation importance).">
          <div className="h-72"><ResponsiveContainer>
            <BarChart data={m.feature_importance.map((f) => ({ ...f, pct: +(f.share * 100).toFixed(1) }))} layout="vertical" margin={{ left: 24, right: 24 }}>
              <CartesianGrid {...grid} horizontal={false} />
              <XAxis type="number" unit="%" {...axis} /><YAxis type="category" dataKey="label" width={130} {...axis} axisLine={false} />
              <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} content={<ChartTooltip render={(p) => <div className="text-slate-300">{p.label}: <b className="text-white">{p.pct}%</b> of total importance</div>} />} />
              <Bar dataKey="pct" fill={COLORS.cyan} radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart></ResponsiveContainer></div>
        </Card>
      </section>

      <section className="section mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="How each model was tuned" note="Hyper-parameters and the target transform were chosen by cross-validation on the training data only, never on the test set.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px]">
              <thead><tr><th className="th">Model</th><th className="th">Raw price</th><th className="th">Log price</th><th className="th">Retention ratio</th></tr></thead>
              <tbody>{m.models.map((x) => (
                <tr key={x.name} className="border-t border-white/5">
                  <td className="td">{x.name}</td>
                  {["raw", "log", "retention"].map((t) => (
                    <td key={t} className={`td ${x.target_transform === t ? "font-semibold text-cyan2" : "text-slate-400"}`}>{x.transform_cv_r2[t].toFixed(3)}</td>))}
                </tr>))}</tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">Cross-validated R² for each way of presenting the price to the model. The highlighted value was chosen. Retention ratio = selling price ÷ showroom price.</p>
          <ul className="mt-4 space-y-1 text-sm text-slate-400">
            {m.models.filter((x) => Object.keys(x.best_params).length).map((x) => (
              <li key={x.name}><b className="text-slate-200">{x.name}:</b> {Object.entries(x.best_params).map(([k, v]) => `${k.replace(/_/g, " ")} ${v === null ? "none" : v}`).join(", ")}</li>))}
          </ul>
        </Card>
        <Card title="Read these numbers with care">
          <ul className="space-y-3 text-sm leading-relaxed text-slate-300">
            <li>The dataset is small ({m.dataset.rows_clean} cars) and the test set is only {m.dataset.test_size} cars, so scores move a few points with a different random split.</li>
            <li>The trees score {(best.train_r2 * 100).toFixed(0)}% on training data versus {(best.r2 * 100).toFixed(1)}% on test data. That gap is normal for tree models, and the held-out score is the one to trust.</li>
            <li>Most cars are petrol, first-owner and under ₹10 lakh. Estimates for CNG cars, multi-owner cars or very expensive cars rest on very few examples.</li>
            <li>Prices come from a snapshot of listings. The model does not know about today's market, condition, accident history or location.</li>
          </ul>
          <p className="mt-4 text-sm text-slate-500">Static versions of these charts are saved at <a className="text-cyan2 underline-offset-4 hover:underline" href={api.visualization("model_performance.png")} target="_blank" rel="noreferrer">model_performance.png</a>.</p>
        </Card>
      </section>
    </>
  );
}

export default function Performance() {
  const state = useApi(api.metrics);
  return (
    <>
      <PageHeader title="Model performance">
        Three regression models, compared on cars they never saw. Every figure here was produced by the training script.
      </PageHeader>
      <Async state={state}>{(m) => <Dashboard m={m} />}</Async>
    </>
  );
}

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { Async } from "../components/States.jsx";
import { Card, PageHeader, Segmented, Stat } from "../components/Ui.jsx";
import { COLORS, ChartTooltip, axis, grid } from "../components/chartKit.jsx";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";
import { num } from "../lib/format.js";

const FUELS = ["Petrol", "Diesel", "CNG"];

function ScatterByFuel({ points, xKey, xLabel, xFmt = (v) => v, hidden, extra, height = 320 }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <ScatterChart margin={{ top: 8, right: 16, bottom: 22, left: 0 }}>
          <CartesianGrid {...grid} />
          <XAxis type="number" dataKey={xKey} name={xLabel} {...axis} tickFormatter={xFmt} label={{ value: xLabel, position: "insideBottom", offset: -12, fill: "#94a3b8", fontSize: 12 }} />
          <YAxis type="number" dataKey="selling" name="Selling price" {...axis} label={{ value: "Selling price (lakh)", angle: -90, position: "insideLeft", fill: "#94a3b8", fontSize: 12, dx: 4 }} />
          <ZAxis range={[36, 36]} />
          <Tooltip cursor={{ strokeDasharray: "3 3" }} content={<ChartTooltip render={(p) => (
            <div className="space-y-0.5 text-slate-300">
              <div className="font-semibold text-white">{p.fuel}</div>
              <div>{xLabel}: <b className="text-white">{xFmt(p[xKey])}</b></div>
              <div>Selling price: <b className="text-white">₹{p.selling} lakh</b></div>
            </div>)} />} />
          {FUELS.filter((f) => !hidden.has(f)).map((f) => (
            <Scatter key={f} name={f} data={points.filter((p) => p.fuel === f)} fill={COLORS[f]} fillOpacity={0.75} />
          ))}
          {extra}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

const METRICS = [
  { value: "count", label: "Listings" },
  { value: "avg_price", label: "Average price" },
  { value: "median_price", label: "Median price" },
];

function CategoryCard({ title, note, data, palette = [COLORS.blue, COLORS.cyan, COLORS.amber, COLORS.violet] }) {
  const [metric, setMetric] = useState("count");
  const unit = metric === "count" ? "cars" : "lakh";
  return (
    <Card title={title} note={note} action={<Segmented size="sm" label={`${title} metric`} options={METRICS} value={metric} onChange={setMetric} />}>
      <div className="h-64">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 16, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid {...grid} vertical={false} />
            <XAxis dataKey="label" {...axis} />
            <YAxis {...axis} />
            <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} content={<ChartTooltip render={(p) => (
              <div className="space-y-0.5 text-slate-300">
                <div className="font-semibold text-white">{p.label}</div>
                <div>{num(p.count)} cars</div>
                <div>Average price ₹{p.avg_price.toFixed(2)} lakh</div>
                <div>Median price ₹{p.median_price.toFixed(2)} lakh</div>
              </div>)} />} />
            <Bar dataKey={metric} name={unit} radius={[8, 8, 0, 0]} maxBarSize={72}>
              {data.map((d, i) => <Cell key={d.label} fill={palette[i % palette.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function Dashboard({ eda }) {
  const [hidden, setHidden] = useState(new Set());
  const [hideOutliers, setHideOutliers] = useState(true);
  const toggle = (f) => setHidden((h) => { const n = new Set(h); n.has(f) ? n.delete(f) : n.add(f); return n; });
  const q = eda.quality;
  const kmsCap = 250000;
  const kmsOutliers = eda.kms_vs_price.filter((p) => p.kms > kmsCap).length;
  const kms = useMemo(() => (hideOutliers ? eda.kms_vs_price.filter((p) => p.kms <= kmsCap) : eda.kms_vs_price), [eda, hideOutliers]);
  const missingTotal = Object.values(q.missing_values).reduce((a, b) => a + b, 0);
  const fuelPie = eda.fuel.map((f) => ({ name: f.label, value: f.count }));

  return (
    <>
      <section className="section grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          [q.rows_raw, "Records read", `${q.columns} columns`],
          [missingTotal, "Missing values", "no gaps to fill"],
          [q.duplicate_rows, "Duplicate rows", "removed before splitting"],
          [q.rows_clean, "Cars analysed", `price ₹${eda.targets.min}-${eda.targets.max} lakh`],
        ].map(([v, l, h]) => <div key={l} className="glass p-5"><Stat label={l} hint={h}>{num(v)}</Stat></div>)}
      </section>

      <section className="section mt-8 flex flex-wrap items-center gap-3" aria-label="Filter charts by fuel type">
        <span className="text-sm text-slate-400">Show fuel types in scatter charts:</span>
        {FUELS.map((f) => {
          const on = !hidden.has(f);
          return (
            <button key={f} onClick={() => toggle(f)} aria-pressed={on}
              className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition ${on ? "border-white/25 bg-white/10 text-white" : "border-white/10 text-slate-500 line-through"}`}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[f] }} />{f}
            </button>
          );
        })}
      </section>

      <section className="section mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Car price distribution" note="How many cars sold in each ₹2.5 lakh band. Most sell below ₹10 lakh.">
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={eda.price_distribution} margin={{ top: 8, right: 8, left: -8, bottom: 18 }}>
                <CartesianGrid {...grid} vertical={false} />
                <XAxis dataKey="range" {...axis} interval={0} angle={-35} textAnchor="end" height={50} />
                <YAxis {...axis} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} content={<ChartTooltip render={(p) => <div className="text-slate-300">₹{p.range} lakh: <b className="text-white">{p.count} cars</b></div>} />} />
                <Bar dataKey="count" fill={COLORS.blue} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Selling price vs present price" note="Showroom price is the strongest single signal: the points hug a rising line.">
          <ScatterByFuel points={eda.price_vs_present} xKey="present" xLabel="Present price (lakh)" hidden={hidden} />
        </Card>

        <Card title="Car age vs selling price" note="Older cars sell for less. The line connects the average price at each age.">
          <ScatterByFuel points={eda.age_vs_price.points} xKey="age" xLabel={`Car age in ${eda.reference_year} (years)`} hidden={hidden}
            extra={<Scatter name="Average" data={eda.age_vs_price.average.map((a) => ({ age: a.age, selling: a.avg_price, fuel: "Average" }))} fill="#ffffff" line={{ stroke: "#ffffff", strokeWidth: 2 }} lineType="joint" shape="circle" />} />
        </Card>

        <Card title="Driven kilometres vs selling price" note="Mileage matters less than age and showroom price."
          action={kmsOutliers > 0 && (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={hideOutliers} onChange={(e) => setHideOutliers(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
              Hide {kmsOutliers} car over {num(kmsCap)} km
            </label>)}>
          <ScatterByFuel points={kms} xKey="kms" xLabel="Kilometres driven" xFmt={(v) => `${Math.round(v / 1000)}k`} hidden={hidden} />
        </Card>

        <Card title="Fuel type distribution" note="Petrol dominates. Only two CNG cars exist, so treat CNG estimates with extra caution.">
          <div className="grid items-center gap-4 sm:grid-cols-2">
            <div className="h-64">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={fuelPie} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={3} stroke="none">
                    {fuelPie.map((f) => <Cell key={f.name} fill={COLORS[f.name]} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend iconType="circle" wrapperStyle={{ color: "#cbd5e1", fontSize: 13 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <table className="w-full text-sm">
              <thead><tr><th className="th">Fuel</th><th className="th">Cars</th><th className="th">Avg price</th></tr></thead>
              <tbody>{eda.fuel.map((f) => (
                <tr key={f.label} className="border-t border-white/5"><td className="td">{f.label}</td><td className="td">{f.count}</td><td className="td">₹{f.avg_price.toFixed(2)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Card>

        <CategoryCard title="Transmission comparison" note="Automatic cars are rarer and sell for more on average." data={eda.transmission} palette={[COLORS.blue, COLORS.cyan]} />
        <CategoryCard title="Selling type comparison" note="Dealer listings versus individual sellers." data={eda.selling_type} palette={[COLORS.cyan, COLORS.violet]} />
        <CategoryCard title="Owner count analysis" note="Almost every car is a first-owner car, so owner history is a thin signal." data={eda.owner.map((o) => ({ ...o, label: `${o.label} previous` }))} />

        <Card title="What moves the price?" note="Correlation of each numeric column with selling price (1 is a perfect rise together, -1 a perfect fall).">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={eda.correlation} layout="vertical" margin={{ left: 24, right: 24 }}>
                <CartesianGrid {...grid} horizontal={false} />
                <XAxis type="number" domain={[-1, 1]} {...axis} />
                <YAxis type="category" dataKey="feature" width={110} {...axis} axisLine={false} tickFormatter={(v) => v.replace("_", " ")} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} content={<ChartTooltip />} />
                <Bar dataKey="value" name="Correlation" radius={4} barSize={20}>
                  {eda.correlation.map((c) => <Cell key={c.feature} fill={c.value >= 0 ? COLORS.cyan : COLORS.rose} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </section>

      <section className="section mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Most common models" note="The ten models with the most listings.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[320px]">
              <thead><tr><th className="th">Model</th><th className="th">Listings</th><th className="th">Avg selling price</th></tr></thead>
              <tbody>{eda.top_cars.map((c) => (
                <tr key={c.car} className="border-t border-white/5"><td className="td capitalize">{c.car}</td><td className="td">{c.count}</td><td className="td">₹{c.avg_price.toFixed(2)} lakh</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
        <Card title="Data inspection" note="Column types, gaps and summary statistics of the cleaned data.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px]">
              <thead><tr><th className="th">Column</th><th className="th">Mean</th><th className="th">Min</th><th className="th">Max</th><th className="th">Missing</th></tr></thead>
              <tbody>{eda.summary_stats.map((s) => (
                <tr key={s.column} className="border-t border-white/5">
                  <td className="td">{s.column}</td><td className="td">{num(s.mean)}</td><td className="td">{num(s.min)}</td><td className="td">{num(s.max)}</td>
                  <td className="td">{q.missing_values[s.column] ?? 0}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </Card>
      </section>

      <p className="section mt-8 text-sm text-slate-500">
        Prefer static images? A Matplotlib version of these charts is saved at{" "}
        <a className="text-cyan2 underline-offset-4 hover:underline" href={api.visualization("eda_overview.png")} target="_blank" rel="noreferrer">eda_overview.png</a>.
      </p>
    </>
  );
}

export default function Analytics() {
  const state = useApi(api.eda);
  return (
    <>
      <PageHeader title="Dataset analytics">
        {state.data ? `Every chart is drawn from the ${state.data.quality.rows_clean} cleaned records in car data.csv. Click a fuel type to filter the scatter plots.` : "Exploring the dataset behind the model."}
      </PageHeader>
      <Async state={state}>{(eda) => <Dashboard eda={eda} />}</Async>
    </>
  );
}

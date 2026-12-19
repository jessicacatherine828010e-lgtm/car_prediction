import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import CarArt from "../components/CarArt.jsx";
import AnimatedNumber from "../components/AnimatedNumber.jsx";
import { Skeleton } from "../components/States.jsx";
import { Stat } from "../components/Ui.jsx";
import { MODEL_COLORS, axis } from "../components/chartKit.jsx";
import { api } from "../api.js";
import { useApi } from "../hooks/useApi.js";

function StatsStrip() {
  const { data, error, loading, reload } = useApi(api.summary);
  if (loading) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>;
  if (error) return (
    <div className="glass flex flex-wrap items-center justify-between gap-4 p-5" role="alert">
      <p className="text-slate-300">{error.message}</p>
      <button className="btn-ghost !py-2" onClick={reload}>Try again</button>
    </div>
  );
  return (
    <div className="glass grid gap-8 p-7 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Cars in the dataset" hint={`${data.records_used} used after removing duplicates`}>
        <AnimatedNumber value={data.records} />
      </Stat>
      <Stat label="Model accuracy (R²)" hint={`${data.best_model}, tested on unseen cars`}>
        <AnimatedNumber value={data.r2 * 100} decimals={1} suffix="%" />
      </Stat>
      <Stat label="Average error" hint={`Mean absolute error, RMSE ₹${data.rmse.toFixed(2)} lakh`}>
        <AnimatedNumber value={data.mae} decimals={2} prefix="₹" suffix=" lakh" />
      </Stat>
      <Stat label="Input features" hint={`${data.encoded_features} columns after encoding`}>
        <AnimatedNumber value={data.input_features} />
      </Stat>
    </div>
  );
}

const fade = { initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.5 } };

function Journey() {
  const { data: m, loading, error } = useApi(api.metrics);
  if (loading) return <Skeleton className="h-64" />;
  if (error) return null;
  const d = m.dataset;
  const best = m.models.find((x) => x.is_best);
  const missing = Object.values(d.missing_values).reduce((a, b) => a + b, 0);
  const steps = [
    ["Read the data", `${d.rows_raw} records and ${d.columns} columns loaded from car data.csv.`],
    ["Clean it", `${missing} missing values, ${d.duplicate_rows} duplicate rows removed, ${d.rows_clean} cars kept.`],
    ["Engineer features", `Car age calculated from the year; ${d.input_features} inputs become ${d.encoded_features} model columns.`],
    ["Train three models", `Linear Regression, Decision Tree and Random Forest, tuned with ${d.cv_folds}-fold cross-validation on ${d.train_size} cars.`],
    ["Test on unseen cars", `${best.name} scored R² ${best.r2.toFixed(3)} on ${d.test_size} cars it never saw.`],
    ["Predict", "Your inputs go through the same saved pipeline and come back as a price."],
  ];
  return (
    <ol className="relative grid gap-x-10 gap-y-7 md:grid-cols-2">
      {steps.map(([t, body], i) => (
        <motion.li key={t} {...fade} transition={{ duration: .45, delay: (i % 2) * 0.08 }} className="flex gap-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-cyan2/50 bg-cyan2/10 text-sm font-semibold text-cyan2">{i + 1}</span>
          <div>
            <h3 className="text-base font-semibold">{t}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">{body}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}

function ModelSnapshot() {
  const { data: m, loading, error } = useApi(api.metrics);
  if (loading) return <Skeleton className="h-56" />;
  if (error) return null;
  const rows = m.models.map((x) => ({ name: x.name, r2: x.r2 }));
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 48 }}>
          <XAxis type="number" domain={[0, 1]} hide />
          <YAxis type="category" dataKey="name" width={130} {...axis} axisLine={false} />
          <Bar dataKey="r2" radius={[0, 8, 8, 0]} barSize={26} isAnimationActive>
            {rows.map((r) => <Cell key={r.name} fill={MODEL_COLORS[r.name]} />)}
            <LabelList dataKey="r2" position="right" fill="#e2e8f0" fontSize={13} formatter={(v) => v.toFixed(3)} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <section className="section grid items-center gap-10 pb-14 pt-12 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6 }}
            className="text-4xl font-extrabold leading-[1.05] sm:text-6xl">
            AI-Powered Car Price Prediction
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .1 }}
            className="mt-6 max-w-xl text-lg leading-relaxed text-slate-400">
            Tell us about a used car and a machine-learning model trained on real listings estimates what it will sell for.
            It looks at age, mileage, showroom price, fuel, transmission and ownership, the same signals a dealer weighs.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .2 }}
            className="mt-9 flex flex-wrap gap-4">
            <Link to="/predict" className="btn-primary pulse-ring text-base">Predict Car Price</Link>
            <Link to="/analytics" className="btn-ghost text-base">Explore Analytics</Link>
          </motion.div>
        </div>
        <motion.div initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .8, delay: .15 }} className="relative">
          <div className="absolute -inset-6 -z-10 rounded-full bg-electric/20 blur-3xl" aria-hidden />
          <CarArt />
        </motion.div>
      </section>

      <section className="section" aria-label="Key figures"><StatsStrip /></section>

      <section className="section pt-24">
        <div className="mb-10 max-w-2xl">
          <h2 className="text-3xl font-bold sm:text-4xl">From a spreadsheet to a price in six steps</h2>
          <p className="mt-3 text-slate-400">Every number below was produced by the training run on your dataset.</p>
        </div>
        <Journey />
      </section>

      <section className="section pt-24">
        <div className="glass grid items-center gap-8 p-7 lg:grid-cols-[1fr_1.1fr] lg:p-10">
          <div>
            <h2 className="text-3xl font-bold">Three models, one winner</h2>
            <p className="mt-3 leading-relaxed text-slate-400">
              We trained and compared Linear Regression, a Decision Tree and a Random Forest, then kept the one that predicted unseen cars best.
              The chart shows R², where 1.0 is a perfect fit.
            </p>
            <Link to="/performance" className="btn-ghost mt-6">See the full comparison</Link>
          </div>
          <ModelSnapshot />
        </div>
      </section>

      <section className="section pt-24">
        <div className="glass-strong relative overflow-hidden p-8 text-center sm:p-12">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-electric/20 via-transparent to-cyan2/15" aria-hidden />
          <h2 className="text-3xl font-bold sm:text-4xl">What is your car worth today?</h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-400">It takes about a minute and nothing leaves your machine.</p>
          <Link to="/predict" className="btn-primary mt-7 text-base">Predict Car Price</Link>
        </div>
      </section>
    </>
  );
}

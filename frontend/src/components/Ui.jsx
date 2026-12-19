import { motion } from "framer-motion";

export function PageHeader({ title, children }) {
  return (
    <div className="section pb-8 pt-14">
      <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }}
        className="max-w-3xl text-4xl font-bold sm:text-5xl">{title}</motion.h1>
      {children && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-400">{children}</p>}
    </div>
  );
}

export function Card({ title, note, action, children, className = "" }) {
  return (
    <section className={`glass flex flex-col p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-base font-semibold">{title}</h3>}
            {note && <p className="mt-1 text-sm text-slate-400">{note}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

// Segmented control used for filters and small choices
export function Segmented({ options, value, onChange, label, size = "md" }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl border border-white/10 bg-ink/60 p-1">
      {options.map((o) => {
        const v = o.value ?? o; const l = o.label ?? o; const on = v === value;
        return (
          <button key={String(v)} type="button" role="radio" aria-checked={on} onClick={() => onChange(v)}
            className={`rounded-lg font-medium transition ${size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"} ${on ? "bg-electric text-white shadow-glow" : "text-slate-400 hover:text-white"}`}>
            {l}
          </button>
        );
      })}
    </div>
  );
}

export function Stat({ label, children, hint }) {
  return (
    <div>
      <div className="font-display text-3xl font-bold text-white sm:text-4xl">{children}</div>
      <div className="mt-1 text-sm font-medium text-slate-300">{label}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

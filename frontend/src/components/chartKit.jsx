// Shared Recharts styling for the dark theme.
export const COLORS = { Petrol: "#2f7bff", Diesel: "#22d3ee", CNG: "#f5b942", blue: "#2f7bff", cyan: "#22d3ee", amber: "#f5b942", rose: "#fb7185", violet: "#a78bfa" };
export const MODEL_COLORS = { "Linear Regression": "#a78bfa", "Decision Tree": "#f5b942", "Random Forest": "#22d3ee" };
export const axis = { stroke: "#64748b", tick: { fill: "#94a3b8", fontSize: 12 }, tickLine: false };
export const grid = { stroke: "rgba(255,255,255,.07)", strokeDasharray: "3 3" };

export function ChartTooltip({ active, payload, label, render }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-navy-900/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur">
      {render ? render(payload[0].payload, label, payload) : (
        <>
          {label != null && <div className="mb-1 font-semibold text-white">{label}</div>}
          {payload.map((p) => (
            <div key={p.dataKey || p.name} className="flex items-center gap-2 text-slate-300">
              <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
              {p.name}: <b className="text-white">{typeof p.value === "number" ? Number(p.value.toFixed(3)) : p.value}</b>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

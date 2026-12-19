export const lakh = (v, d = 2) => `₹${Number(v).toFixed(d)} lakh`;
// 23.76 lakh -> ₹23,76,000 (Indian digit grouping)
export const rupees = (v) => `₹${Math.round(Number(v) * 100000).toLocaleString("en-IN")}`;
export const num = (v) => Number(v).toLocaleString("en-IN");
export const pct = (v, d = 1) => `${(Number(v) * 100).toFixed(d)}%`;
export const fixed = (v, d = 2) => Number(v).toFixed(d);
